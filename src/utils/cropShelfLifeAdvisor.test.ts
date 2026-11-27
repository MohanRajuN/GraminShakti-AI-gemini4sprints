/**
 * ============================================================================
 * FEATURE: Unit Tests for Crop Harvest Shelf-Life Parameter Engine
 * ============================================================================
 * Verifies biologically safe pre-cooling targets (chilling-injury floor
 * guardrails), relative humidity targets, ethylene handling notes, and
 * structured PDF table rows across all 6 configured Indian crops.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import type { CropId } from '../types/graminshakti';
import { computeCropShelfLifeParameters } from './cropShelfLifeAdvisor';
import { evaluateTariffAndSolarWindow } from './solarTariffModel';
import { computeThermalDecayAndSpoilage } from './thermalSpoilageModel';

test('computeCropShelfLifeParameters respects chilling-injury floor across all 6 crops', () => {
  const baseTelemetry = APP_CONFIG.fpoPresets[0].telemetry;
  const cropIds = Object.keys(APP_CONFIG.crops) as CropId[];

  for (const cropId of cropIds) {
    const crop = APP_CONFIG.crops[cropId];
    const telemetry = {
      ...baseTelemetry,
      cropType: cropId,
      coldRoomTempC: crop.optimalTempC + 2.5,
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
      cropType: cropId,
      tonnageMt: telemetry.tonnageMt,
      coldRoomTempC: telemetry.coldRoomTempC,
      ambientTempC: telemetry.ambientTempC,
      outageStartHour: telemetry.outageStartHour,
      outageDurationHours: telemetry.outageDurationHours,
      batterySocPct: telemetry.batterySocPct,
      preCoolStartHour: tariffSolar.recommendedPreCoolStartHour,
      preCoolDurationHours: 2,
    });

    const plan = computeCropShelfLifeParameters({ telemetry, thermal, tariffSolar });

    assert.ok(
      plan.safePreCoolTargetC > plan.chillingInjuryFloorC,
      `${cropId}: safePreCoolTargetC (${plan.safePreCoolTargetC}) must stay strictly above chillingInjuryFloorC (${plan.chillingInjuryFloorC})`
    );
    assert.equal(plan.parameterRows.length, 6);
    assert.ok(plan.targetHumidityPctRange.includes('% RH'));
    assert.ok(plan.preCooledHoursToSpoilage >= plan.baselineHoursToSpoilage);
  }
});

test('computeCropShelfLifeParameters distinguishes dry onion RH band from high-RH tomato band', () => {
  const baseTelemetry = APP_CONFIG.fpoPresets[0].telemetry;
  const runForCrop = (cropType: CropId) => {
    const telemetry = { ...baseTelemetry, cropType };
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
      cropType,
      tonnageMt: telemetry.tonnageMt,
      coldRoomTempC: telemetry.coldRoomTempC,
      ambientTempC: telemetry.ambientTempC,
      outageStartHour: telemetry.outageStartHour,
      outageDurationHours: telemetry.outageDurationHours,
      batterySocPct: telemetry.batterySocPct,
      preCoolStartHour: tariffSolar.recommendedPreCoolStartHour,
      preCoolDurationHours: 2,
    });
    return computeCropShelfLifeParameters({ telemetry, thermal, tariffSolar });
  };

  const onionPlan = runForCrop('onion');
  const tomatoPlan = runForCrop('tomato');

  assert.equal(onionPlan.targetHumidityPctRange, '65-70% RH');
  assert.equal(tomatoPlan.targetHumidityPctRange, '90-95% RH');
  assert.equal(onionPlan.ethyleneSensitivity, 'LOW');
  assert.equal(tomatoPlan.ethyleneSensitivity, 'HIGH');
});
