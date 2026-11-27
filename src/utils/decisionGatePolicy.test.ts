/**
 * ============================================================================
 * FEATURE: Unit Tests for Calibrated Decisions Gate Escalation Policy
 * ============================================================================
 * Verifies threshold gating, rubric score normalization, low-confidence
 * human escalation, and safe auto-routing behavior for `gemini-decision-1`.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateDecisionGatePolicy,
  formatDecisionRouteLabel,
} from './decisionGatePolicy';

test('high-confidence low-risk normal solar schedule does not require forced escalation', () => {
  const result = evaluateDecisionGatePolicy({
    modelUsed: 'gemini-decision-1',
    durationMs: 195,
    preCoolNoul: 0.12,
    preCoolConfidence: 0.88,
    humanApprovalNoul: 0.15,
    humanApprovalConfidence: 0.85,
    routeChoice: 'normal_solar_schedule',
    routeConfidence: 0.91,
    routeProbabilities: {
      normal_solar_schedule: 0.91,
      predictive_precool_only: 0.06,
      load_shed_and_precool: 0.02,
      emergency_diesel_hold: 0.005,
      other: 0.005,
    },
    rubricScore: 0.35,
    rubricConfidence: 0.86,
    rubricProbabilities: { '0': 0.72, '1': 0.21, '2': 0.05, '3': 0.02 },
    rubricLegend: {
      '0': 'Nominal',
      '1': 'Watch',
      '2': 'Elevated',
      '3': 'Critical',
    },
    rubricLevelCount: 4,
  });

  assert.equal(result.outputTokens, 0);
  assert.equal(result.requiresImmediatePreCool.triggered, false);
  assert.equal(result.requiresHumanApproval.triggered, false);
  assert.equal(result.dispatchRoute.escalatedToHuman, false);
  assert.equal(result.spoilageBrownoutRisk.normalizedPct, 12);
});

test('low confidence or high risk triggers human-in-the-loop approval with explicit reasons', () => {
  const result = evaluateDecisionGatePolicy({
    modelUsed: 'gemini-decision-1',
    durationMs: 210,
    preCoolNoul: 0.94,
    preCoolConfidence: 0.94,
    humanApprovalNoul: 0.84,
    humanApprovalConfidence: 0.84,
    routeChoice: 'load_shed_and_precool',
    routeConfidence: 0.68,
    routeProbabilities: {
      normal_solar_schedule: 0.02,
      predictive_precool_only: 0.18,
      load_shed_and_precool: 0.68,
      emergency_diesel_hold: 0.1,
      other: 0.02,
    },
    rubricScore: 2.45,
    rubricConfidence: 0.81,
    rubricProbabilities: { '0': 0.02, '1': 0.08, '2': 0.33, '3': 0.57 },
    rubricLegend: {
      '0': 'Nominal',
      '1': 'Watch',
      '2': 'Elevated',
      '3': 'Critical',
    },
    rubricLevelCount: 4,
  });

  assert.equal(result.requiresImmediatePreCool.triggered, true);
  assert.equal(result.requiresHumanApproval.triggered, true);
  assert.equal(result.dispatchRoute.escalatedToHuman, true);
  assert.ok(result.requiresHumanApproval.reasons.length >= 2);
  assert.equal(result.spoilageBrownoutRisk.topLevelLabel, 'Critical');
  assert.equal(
    formatDecisionRouteLabel(result.dispatchRoute.choice),
    'Pre-Cool + Defer Heavy Loads'
  );
});
