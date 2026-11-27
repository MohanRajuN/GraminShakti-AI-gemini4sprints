/**
 * ============================================================================
 * FEATURE: Unit Tests for Predictive Battery Degradation & Maintenance Model
 * ============================================================================
 * Verifies deterministic LiFePO4 SOH % fade math, thermal stress scaling,
 * deep-discharge sensitivity, load-shifting life extension, maintenance date
 * prediction, and 30-day discharge threshold warning detection using `node:test`.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import {
  analyzeDailyDischargePattern,
  computeBatteryDegradationForecast,
  computeThermalStressMultiplier,
  formatMaintenanceTargetDate,
} from './batteryDegradationModel';
import { evaluateTariffAndSolarWindow } from './solarTariffModel';

test('computeThermalStressMultiplier increases with ambient heatwave temperature', () => {
  const mild = computeThermalStressMultiplier(25);
  const hot = computeThermalStressMultiplier(42);
  assert.equal(mild, 1);
  assert.ok(hot > 1.5, `Expected heatwave multiplier > 1.5, got ${hot}`);
});

test('analyzeDailyDischargePattern flags deep discharges below 25% reserve floor', () => {
  const shallow = [80, 78, 76, 74, 72, 70, 75, 80, 85, 88, 90, 88];
  const deep = [70, 60, 48, 34, 22, 16, 14, 18, 30, 45, 60, 70];

  const shallowStats = analyzeDailyDischargePattern(shallow);
  const deepStats = analyzeDailyDischargePattern(deep);

  assert.equal(shallowStats.deepDischargeHours, 0);
  assert.ok(deepStats.deepDischargeHours >= 4);
  assert.ok(deepStats.dailyDodPct > shallowStats.dailyDodPct);
  assert.ok(deepStats.dailyEfc > shallowStats.dailyEfc);
});

test('computeBatteryDegradationForecast extends maintenance horizon and flags 30-day discharge warnings on severe Mandya preset', () => {
  const preset = APP_CONFIG.fpoPresets[1]; // Mandya Banana: low 38% SOC, 5h outage -> drops to 8% baseline SOC
  const tariffSolar = evaluateTariffAndSolarWindow({
    batterySocPct: preset.telemetry.batterySocPct,
    batteryCapacityKwh: preset.telemetry.batteryCapacityKwh,
    solarCapacityKw: preset.telemetry.solarCapacityKw,
    solarGenerationKw: preset.telemetry.solarGenerationKw,
    outageStartHour: preset.telemetry.outageStartHour,
    outageDurationHours: preset.telemetry.outageDurationHours,
    irrigationPumpKw: preset.telemetry.irrigationPumpKw,
    grainMillKw: preset.telemetry.grainMillKw,
    dieselCostPerLiterInr: preset.telemetry.dieselCostPerLiterInr,
    currentHour: preset.telemetry.currentHour,
  });

  const forecast = computeBatteryDegradationForecast({
    hourlyProfile: tariffSolar.hourlyProfile,
    ambientTempC: preset.telemetry.ambientTempC,
    batteryCapacityKwh: preset.telemetry.batteryCapacityKwh,
    referenceDate: new Date('2026-11-26T00:00:00Z'),
  });

  assert.equal(forecast.monthlyCurve.length, 37); // Month 0..36
  assert.equal(forecast.hourlyWearIndexBaseline.length, 24);
  assert.equal(forecast.hourlyWearIndexOptimized.length, 24);
  assert.ok(
    forecast.optimizedMonthsToMaintenance >= forecast.baselineMonthsToMaintenance,
    'Optimized load shifting must preserve or extend battery maintenance interval'
  );
  assert.ok(
    forecast.monthlyCurve[36].optimizedSohPct >= forecast.monthlyCurve[36].baselineSohPct,
    'Optimized SOH% at month 36 must be >= baseline SOH%'
  );
  assert.match(forecast.baselineMaintenanceDateLabel, /^[A-Z][a-z]{2} \d{4}|>6 yrs$/);

  // Severe discharge breach (<20% SOC & >70% DoD) triggers <=30-day urgent maintenance warning
  assert.equal(forecast.maintenanceDueWithin30Days, true);
  assert.ok(forecast.baselineDaysToMaintenance <= 30);
  assert.ok(forecast.dischargeThresholdWarnings.length >= 2);
  assert.ok(
    forecast.dischargeThresholdWarnings.some((w) => w.code === 'RESERVE_FLOOR_BREACH'),
    'Expected RESERVE_FLOOR_BREACH warning when baseline SOC drops below 20%'
  );
  assert.ok(
    forecast.dischargeThresholdWarnings.some((w) => w.code === 'EXCESSIVE_DOD'),
    'Expected EXCESSIVE_DOD warning when daily DoD exceeds 70%'
  );
});

test('healthy Nashik preset stays clear of 30-day urgent maintenance alert while aging SOH triggers it', () => {
  const preset = APP_CONFIG.fpoPresets[0];
  const tariffSolar = evaluateTariffAndSolarWindow({
    batterySocPct: preset.telemetry.batterySocPct,
    batteryCapacityKwh: preset.telemetry.batteryCapacityKwh,
    solarCapacityKw: preset.telemetry.solarCapacityKw,
    solarGenerationKw: preset.telemetry.solarGenerationKw,
    outageStartHour: preset.telemetry.outageStartHour,
    outageDurationHours: preset.telemetry.outageDurationHours,
    irrigationPumpKw: preset.telemetry.irrigationPumpKw,
    grainMillKw: preset.telemetry.grainMillKw,
    dieselCostPerLiterInr: preset.telemetry.dieselCostPerLiterInr,
    currentHour: preset.telemetry.currentHour,
  });

  const healthyForecast = computeBatteryDegradationForecast({
    hourlyProfile: tariffSolar.hourlyProfile,
    ambientTempC: preset.telemetry.ambientTempC,
    batteryCapacityKwh: preset.telemetry.batteryCapacityKwh,
  });
  assert.equal(healthyForecast.maintenanceDueWithin30Days, false);
  assert.equal(healthyForecast.dischargeThresholdWarnings.length, 0);

  const agingPackForecast = computeBatteryDegradationForecast({
    hourlyProfile: tariffSolar.hourlyProfile,
    ambientTempC: preset.telemetry.ambientTempC,
    batteryCapacityKwh: preset.telemetry.batteryCapacityKwh,
    currentSohPct: 80.2,
  });
  assert.equal(agingPackForecast.maintenanceDueWithin30Days, true);
  assert.ok(agingPackForecast.baselineDaysToMaintenance <= 30);
  assert.ok(
    agingPackForecast.dischargeThresholdWarnings.some((w) => w.code === 'IMMINENT_SOH_FLOOR')
  );
});

test('higher ambient heatwave shortens predicted months to maintenance', () => {
  const preset = APP_CONFIG.fpoPresets[0];
  const tariffSolar = evaluateTariffAndSolarWindow({
    batterySocPct: preset.telemetry.batterySocPct,
    batteryCapacityKwh: preset.telemetry.batteryCapacityKwh,
    solarCapacityKw: preset.telemetry.solarCapacityKw,
    solarGenerationKw: preset.telemetry.solarGenerationKw,
    outageStartHour: preset.telemetry.outageStartHour,
    outageDurationHours: preset.telemetry.outageDurationHours,
    irrigationPumpKw: preset.telemetry.irrigationPumpKw,
    grainMillKw: preset.telemetry.grainMillKw,
    dieselCostPerLiterInr: preset.telemetry.dieselCostPerLiterInr,
    currentHour: preset.telemetry.currentHour,
  });

  const mild = computeBatteryDegradationForecast({
    hourlyProfile: tariffSolar.hourlyProfile,
    ambientTempC: 26,
    batteryCapacityKwh: preset.telemetry.batteryCapacityKwh,
  });
  const severeHeat = computeBatteryDegradationForecast({
    hourlyProfile: tariffSolar.hourlyProfile,
    ambientTempC: 46,
    batteryCapacityKwh: preset.telemetry.batteryCapacityKwh,
  });

  assert.ok(
    severeHeat.baselineMonthsToMaintenance < mild.baselineMonthsToMaintenance,
    `Expected 46C (${severeHeat.baselineMonthsToMaintenance}m) < 26C (${mild.baselineMonthsToMaintenance}m)`
  );
});

test('formatMaintenanceTargetDate formats deterministic UTC month/year', () => {
  const ref = new Date('2026-11-15T00:00:00Z');
  assert.equal(formatMaintenanceTargetDate(14, ref), 'Jan 2028');
  assert.equal(formatMaintenanceTargetDate(80, ref), '>6 yrs');
});
