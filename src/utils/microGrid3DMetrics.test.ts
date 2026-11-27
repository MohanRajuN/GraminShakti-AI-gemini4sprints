/**
 * ============================================================================
 * FEATURE: Unit Tests for 3D Micro-Grid Digital Twin Telemetry Mapper
 * ============================================================================
 * Verifies pure mathematical transformations for solar time-of-day lighting,
 * battery SOC fill ratio/color bands, thermal status beacon colors, and
 * feeder load relay flags using `node:test`.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import {
  computeMicroGrid3DState,
  computeSunLightingForHour,
} from './microGrid3DMetrics';
import {
  evaluateTariffAndSolarWindow,
  generateLoadSheddingSchedule,
} from './solarTariffModel';
import { computeThermalDecayAndSpoilage } from './thermalSpoilageModel';

test('computeSunLightingForHour peaks at solar noon and dims at night', () => {
  const noon = computeSunLightingForHour(12);
  const golden = computeSunLightingForHour(17);
  const night = computeSunLightingForHour(22);

  assert.ok(noon.sunPosition.y > golden.sunPosition.y);
  assert.ok(noon.sunIntensity > night.sunIntensity);
  assert.equal(night.skyHex, 0x1e293b);
});

test('computeMicroGrid3DState maps low SOC and deferred loads accurately', () => {
  const telemetry = {
    ...APP_CONFIG.fpoPresets[1].telemetry,
    batterySocPct: 24,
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
    preCoolDurationHours: 2,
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

  const state = computeMicroGrid3DState(telemetry, thermal, loadSchedule);
  assert.equal(state.batteryColorHex, 0xdc2626);
  assert.equal(state.irrigationActive, false);
  assert.ok(state.compressorFanSpeed >= 3.2);
});
