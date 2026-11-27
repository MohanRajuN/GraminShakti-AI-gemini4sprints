/**
 * ============================================================================
 * FEATURE: Unit Tests for Solar, Battery SOC, Tariff & Load-Shedding Engine
 * ============================================================================
 * Fast deterministic unit tests validating rural solar PV irradiance curves,
 * peak tariff classification, diesel reduction savings, and micro-grid
 * load-shedding power budgets.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  estimateHourlySolarKw,
  evaluateTariffAndSolarWindow,
  generateLoadSheddingSchedule,
  getTariffForHour,
} from './solarTariffModel';

test('solar irradiance is zero at night and peaks at noon', () => {
  assert.equal(estimateHourlySolarKw(2, 20, 1.0), 0);
  assert.equal(estimateHourlySolarKw(22, 20, 1.0), 0);
  const noon = estimateHourlySolarKw(12, 20, 1.0);
  const morning = estimateHourlySolarKw(8, 20, 1.0);
  assert.equal(noon, 20);
  assert.ok(noon > morning * 1.5);
});

test('tariff tiers classify peak evening and off-peak midday hours accurately', () => {
  assert.equal(getTariffForHour(19).tier, 'PEAK');
  assert.equal(getTariffForHour(12).tier, 'OFF_PEAK');
  assert.equal(getTariffForHour(16).tier, 'STANDARD');
  assert.ok(getTariffForHour(19).rateInrPerKwh > getTariffForHour(12).rateInrPerKwh);
});

test('evaluateTariffAndSolarWindow saves diesel and preserves higher min battery SOC', () => {
  const result = evaluateTariffAndSolarWindow({
    batterySocPct: 54,
    batteryCapacityKwh: 80,
    solarCapacityKw: 22,
    solarGenerationKw: 16.4,
    outageStartHour: 14,
    outageDurationHours: 4,
    irrigationPumpKw: 7.5,
    grainMillKw: 4.5,
    dieselCostPerLiterInr: 94,
    currentHour: 11,
  });

  assert.equal(result.hourlyProfile.length, 24);
  assert.equal(result.recommendedPreCoolStartHour, 12);
  assert.equal(result.recommendedPreCoolEndHour, 14);
  assert.ok(result.minBatterySocOptimizedPct >= result.minBatterySocBaselinePct);
  assert.ok(result.dieselLitersSaved > 0);
  assert.ok(result.dieselCostSavedInr > 0);
});

test('generateLoadSheddingSchedule cuts outage demand below baseline and prioritizes cold room', () => {
  const schedule = generateLoadSheddingSchedule({
    batterySocPct: 54,
    batteryCapacityKwh: 80,
    solarGenerationKw: 16.4,
    outageStartHour: 14,
    outageDurationHours: 4,
    irrigationPumpKw: 7.5,
    grainMillKw: 4.5,
    preCoolStartHour: 12,
    preCoolEndHour: 14,
  });

  assert.ok(schedule.optimizedDemandKw < schedule.baselineDemandKw);
  assert.equal(schedule.loadDecisions.length, 5);
  assert.equal(schedule.loadDecisions[0].action, 'RUN_BOOST');
  assert.ok(schedule.loadDecisions.some((d) => d.action === 'DEFER'));
});
