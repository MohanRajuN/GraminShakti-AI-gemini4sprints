/**
 * ============================================================================
 * FEATURE: Unit Tests for Cold-Room Thermal Decay & Spoilage Physics Engine
 * ============================================================================
 * Fast deterministic unit tests verifying Q10 spoilage acceleration, diurnal
 * temperature swings, pre-cooling holdover extension, and monetary crop-value
 * protection calculations before browser verification.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDiurnalAmbientTemp,
  computeHourlySpoilageRatePct,
  computeThermalDecayAndSpoilage,
  formatHourLabel,
} from './thermalSpoilageModel';

test('formatHourLabel wraps hours safely and zero-pads', () => {
  assert.equal(formatHourLabel(0), '00:00');
  assert.equal(formatHourLabel(9), '09:00');
  assert.equal(formatHourLabel(26), '02:00');
  assert.equal(formatHourLabel(-2), '22:00');
});

test('diurnal ambient temperature peaks at 15:00 and drops overnight', () => {
  const afternoon = computeDiurnalAmbientTemp(15, 42);
  const dawn = computeDiurnalAmbientTemp(3, 42);
  assert.equal(afternoon, 42);
  assert.ok(dawn < afternoon - 8, 'Dawn temperature should be substantially cooler than 15:00');
});

test('Q10 spoilage rate rises sharply above critical crop temperature', () => {
  const optimalRate = computeHourlySpoilageRatePct('tomato', 8.5);
  const elevatedRate = computeHourlySpoilageRatePct('tomato', 18.5);
  assert.ok(
    elevatedRate > optimalRate * 2.5,
    'Spoilage rate at 18.5C should exceed 2.5x the optimal 8.5C rate'
  );
});

test('predictive pre-cooling extends holdover and prevents crop spoilage loss', () => {
  const result = computeThermalDecayAndSpoilage({
    cropType: 'tomato',
    tonnageMt: 8.5,
    coldRoomTempC: 10.5,
    ambientTempC: 41.5,
    outageStartHour: 14,
    outageDurationHours: 4,
    batterySocPct: 54,
  });

  assert.equal(result.hourlyCurve.length, 24);
  assert.ok(result.preCooledHoursToSpoilage > result.baselineHoursToSpoilage);
  assert.ok(result.preCooledSpoilageLossPct < result.baselineSpoilageLossPct);
  assert.ok(result.holdoverExtensionHours >= 2.4);
  assert.ok(result.spoilagePreventedKg > 0);
  assert.ok(result.cropValueProtectedInr > 0);
  assert.equal(result.riskSeverity, 'CRITICAL');
});
