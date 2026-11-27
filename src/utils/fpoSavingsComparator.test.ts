/**
 * ============================================================================
 * FEATURE: Unit Tests for FPO Diesel vs. Solar-Grid Savings Comparator
 * ============================================================================
 * Deterministic `node:test` verification suite validating fuel savings,
 * generator wear maintenance deltas, peak tariff arbitrage, post-harvest
 * spoilage value protection, CO2 reduction math, horizon scaling (`daily`,
 * `monthly`, `annual`), and zero-outage boundary conditions.
 *
 * Use Cases:
 * 1. Catching calculation regressions in the comparative FPO savings table
 *    prior to UI builds and browser verification.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import {
  computeFpoDieselVsSolarSavings,
  computeReductionPct,
  formatInrAmount,
} from './fpoSavingsComparator';
import {
  evaluateTariffAndSolarWindow,
  generateLoadSheddingSchedule,
} from './solarTariffModel';
import { computeThermalDecayAndSpoilage } from './thermalSpoilageModel';

function buildScenarioInputs(presetIndex = 0, outageOverride?: number) {
  const telemetry = {
    ...APP_CONFIG.fpoPresets[presetIndex].telemetry,
    ...(outageOverride !== undefined ? { outageDurationHours: outageOverride } : {}),
  };

  const tariffSolar = evaluateTariffAndSolarWindow({
    batterySocPct: telemetry.batterySocPct,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
    solarCapacityKw: telemetry.solarCapacityKw,
    solarGenerationKw: telemetry.solarGenerationKw,
    outageStartHour: telemetry.outageStartHour,
    outageDurationHours: telemetry.outageDurationHours,
    irrigationPumpKw: telemetry.irrigationPumpKw,
    grainMillKw: telemetry.grainMillKw,
    dieselCostPerLiterInr: telemetry.dieselCostPerLiterInr,
    currentHour: telemetry.currentHour,
  });

  const thermal = computeThermalDecayAndSpoilage({
    cropType: telemetry.cropType,
    tonnageMt: telemetry.tonnageMt,
    coldRoomTempC: telemetry.coldRoomTempC,
    ambientTempC: telemetry.ambientTempC,
    outageStartHour: telemetry.outageStartHour,
    outageDurationHours: telemetry.outageDurationHours,
    batterySocPct: telemetry.batterySocPct,
    preCoolStartHour: tariffSolar.recommendedPreCoolStartHour,
    preCoolDurationHours: Math.max(
      1,
      (tariffSolar.recommendedPreCoolEndHour - tariffSolar.recommendedPreCoolStartHour + 24) % 24
    ),
  });

  const loadSchedule = generateLoadSheddingSchedule({
    batterySocPct: telemetry.batterySocPct,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
    solarGenerationKw: telemetry.solarGenerationKw,
    outageStartHour: telemetry.outageStartHour,
    outageDurationHours: telemetry.outageDurationHours,
    irrigationPumpKw: telemetry.irrigationPumpKw,
    grainMillKw: telemetry.grainMillKw,
    preCoolStartHour: tariffSolar.recommendedPreCoolStartHour,
    preCoolEndHour: tariffSolar.recommendedPreCoolEndHour,
  });

  return { telemetry, thermal, tariffSolar, loadSchedule };
}

test('formatInrAmount formats Indian Rupees with en-IN grouping and sign', () => {
  assert.equal(formatInrAmount(124500), '₹1,24,500');
  assert.equal(formatInrAmount(0), '₹0');
  assert.equal(formatInrAmount(-450), '-₹450');
});

test('computeReductionPct handles normal reductions and zero baselines safely', () => {
  assert.equal(computeReductionPct(100, 25), 75);
  assert.equal(computeReductionPct(0, 0), null);
  assert.equal(computeReductionPct(50, 80), 0);
});

test('computeFpoDieselVsSolarSavings produces positive savings and 5 structured rows for Nashik FPO', () => {
  const base = buildScenarioInputs(0);
  const daily = computeFpoDieselVsSolarSavings({ ...base, horizon: 'daily' });

  assert.equal(daily.rows.length, 5);
  assert.equal(daily.energyMultiplierDays, 1);
  assert.equal(daily.harvestEventMultiplier, 1);
  assert.ok(daily.dieselLitersSaved > 0);
  assert.ok(daily.co2AvoidedKg > 0);
  assert.ok(daily.energyOnlySavingsInr > 0);
  assert.ok(daily.totalNetSavingsInr >= daily.energyOnlySavingsInr);
  assert.ok(daily.totalBaselineCostInr > daily.totalOptimizedCostInr);
  assert.equal(
    daily.dieselLitersSaved,
    Number((daily.dieselLitersBaseline - daily.dieselLitersOptimized).toFixed(1))
  );
});

test('computeFpoDieselVsSolarSavings scales monotonically from daily to monthly to annual horizons', () => {
  const base = buildScenarioInputs(1);
  const daily = computeFpoDieselVsSolarSavings({ ...base, horizon: 'daily' });
  const monthly = computeFpoDieselVsSolarSavings({ ...base, horizon: 'monthly' });
  const annual = computeFpoDieselVsSolarSavings({ ...base, horizon: 'annual' });

  assert.equal(monthly.energyMultiplierDays, APP_CONFIG.fpoSavingsBenchmarks.monthlyOutageDays);
  assert.equal(annual.energyMultiplierDays, APP_CONFIG.fpoSavingsBenchmarks.annualOutageDays);
  assert.ok(monthly.dieselLitersSaved > daily.dieselLitersSaved * 20);
  assert.ok(annual.dieselLitersSaved > monthly.dieselLitersSaved * 10);
  assert.ok(annual.totalNetSavingsInr > monthly.totalNetSavingsInr);
  assert.ok(monthly.totalNetSavingsInr > daily.totalNetSavingsInr);
  assert.ok(annual.co2AvoidedKg > monthly.co2AvoidedKg);
});

test('computeFpoDieselVsSolarSavings handles zero-outage scenario cleanly without NaN or negative savings', () => {
  const base = buildScenarioInputs(2, 0);
  const result = computeFpoDieselVsSolarSavings({ ...base, horizon: 'daily' });

  assert.equal(result.dieselLitersBaseline, 0);
  assert.equal(result.dieselLitersOptimized, 0);
  assert.equal(result.dieselLitersSaved, 0);
  assert.equal(result.co2AvoidedKg, 0);
  assert.ok(result.totalNetSavingsInr >= 0);
  assert.ok(!Number.isNaN(result.totalCostReductionPct));
});
