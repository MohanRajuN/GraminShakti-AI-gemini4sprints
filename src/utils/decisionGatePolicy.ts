/**
 * ============================================================================
 * FEATURE: Calibrated Decisions Gate Escalation & Human-in-the-Loop Policy
 * ============================================================================
 * Pure deterministic policy evaluator that interprets calibrated probabilities,
 * rubric scores, and confidence values returned by `gemini-decision-1`
 * (`ai.decisions.create`) to enforce human-in-the-loop safety boundaries.
 *
 * Use Cases:
 * 1. Keeping rural FPO operators explicitly in control whenever calibrated
 *    routing confidence falls below 0.75, risk rubric exceeds safe thresholds,
 *    or load shedding impacts community irrigation pumps or diesel backup.
 * 2. Normalizing ordered rubric scores (`0..N-1`) into percentage indicators
 *    and selecting human-readable winning rubric descriptions cleanly.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type { DecisionGateResult, DecisionRouteKey } from '../types/graminshakti.ts';
import { logFunctionCall } from './logger.ts';

export interface RawDecisionGateInputs {
  modelUsed: string;
  durationMs: number;
  preCoolNoul: number;
  preCoolConfidence: number;
  humanApprovalNoul: number;
  humanApprovalConfidence: number;
  routeChoice: string;
  routeConfidence: number;
  routeProbabilities: Record<string, number>;
  rubricScore: number;
  rubricConfidence: number;
  rubricProbabilities: Record<string, number>;
  rubricLegend: Record<string, string>;
  rubricLevelCount: number;
}

const VALID_ROUTES: DecisionRouteKey[] = [
  'normal_solar_schedule',
  'predictive_precool_only',
  'load_shed_and_precool',
  'emergency_diesel_hold',
  'other',
];

/**
 * Formats a calibrated `DecisionRouteKey` into a clear, plain-English
 * operational label for the operator dashboard.
 *
 * @param route - Decision route identifier returned by `gemini-decision-1`.
 * @returns Human-readable routing label.
 */
export function formatDecisionRouteLabel(route: DecisionRouteKey): string {
  switch (route) {
    case 'normal_solar_schedule':
      return 'Normal Solar Schedule';
    case 'predictive_precool_only':
      return 'Predictive Pre-Cooling';
    case 'load_shed_and_precool':
      return 'Pre-Cool + Defer Heavy Loads';
    case 'emergency_diesel_hold':
      return 'Emergency Diesel & Battery Hold';
    default:
      return 'Manual Operator Review';
  }
}

/**
 * Applies calibrated probability and confidence thresholds from `APP_CONFIG`
 * to build a structured `DecisionGateResult` with explicit human-in-the-loop
 * escalation reasons.
 *
 * @param raw - Raw calibrated outputs from `gemini-decision-1`.
 * @returns Normalized DecisionGateResult with escalation flags and labels.
 */
export function evaluateDecisionGatePolicy(
  raw: RawDecisionGateInputs
): DecisionGateResult {
  logFunctionCall('evaluateDecisionGatePolicy', {
    routeChoice: raw.routeChoice,
    routeConfidence: raw.routeConfidence,
    preCoolNoul: raw.preCoolNoul,
    humanApprovalNoul: raw.humanApprovalNoul,
    rubricScore: raw.rubricScore,
  });

  const {
    minRouteConfidence,
    preCoolNoulTrigger,
    humanApprovalNoulTrigger,
    highRiskRubricTrigger,
  } = APP_CONFIG.decisionGateThresholds;

  const normalizedRoute: DecisionRouteKey = VALID_ROUTES.includes(
    raw.routeChoice as DecisionRouteKey
  )
    ? (raw.routeChoice as DecisionRouteKey)
    : 'other';

  const maxScore = Math.max(1, raw.rubricLevelCount - 1);
  const normalizedPct = Math.round(
    Math.max(0, Math.min(1, raw.rubricScore / maxScore)) * 100
  );

  const topLevelKey = Object.entries(raw.rubricProbabilities).sort(
    ([, a], [, b]) => b - a
  )[0]?.[0];
  const topLevelLabel =
    (topLevelKey !== undefined ? raw.rubricLegend[topLevelKey] : undefined) ??
    'Operational review advised';

  const preCoolTriggered = raw.preCoolNoul >= preCoolNoulTrigger;

  const reasons: string[] = [];
  if (raw.humanApprovalNoul >= humanApprovalNoulTrigger) {
    reasons.push(
      `Action affects community feeders or high-value cargo (P=${(raw.humanApprovalNoul * 100).toFixed(0)}%)`
    );
  }
  if (raw.routeConfidence < minRouteConfidence) {
    reasons.push(
      `Routing confidence ${(raw.routeConfidence * 100).toFixed(0)}% is below ${(minRouteConfidence * 100).toFixed(0)}% auto-dispatch threshold`
    );
  }
  if (raw.rubricScore >= highRiskRubricTrigger) {
    reasons.push(
      `Spoilage & brownout risk rubric ${raw.rubricScore.toFixed(2)}/${maxScore} exceeds ${highRiskRubricTrigger} safe limit`
    );
  }
  if (normalizedRoute === 'emergency_diesel_hold' || normalizedRoute === 'other') {
    reasons.push(`Selected route "${formatDecisionRouteLabel(normalizedRoute)}" requires explicit operator sign-off`);
  }

  const requiresHumanSignOff = reasons.length > 0;

  return {
    modelUsed: raw.modelUsed,
    durationMs: raw.durationMs,
    outputTokens: 0,
    requiresImmediatePreCool: {
      probability: Number(raw.preCoolNoul.toFixed(3)),
      confidence: Number(raw.preCoolConfidence.toFixed(3)),
      triggered: preCoolTriggered,
    },
    requiresHumanApproval: {
      probability: Number(raw.humanApprovalNoul.toFixed(3)),
      confidence: Number(raw.humanApprovalConfidence.toFixed(3)),
      triggered: requiresHumanSignOff,
      reasons,
    },
    dispatchRoute: {
      choice: normalizedRoute,
      confidence: Number(raw.routeConfidence.toFixed(3)),
      probabilities: raw.routeProbabilities,
      escalatedToHuman: raw.routeConfidence < minRouteConfidence || normalizedRoute === 'other',
    },
    spoilageBrownoutRisk: {
      score: Number(raw.rubricScore.toFixed(2)),
      maxScore,
      normalizedPct,
      confidence: Number(raw.rubricConfidence.toFixed(3)),
      topLevelLabel,
      probabilities: raw.rubricProbabilities,
      legend: raw.rubricLegend,
    },
  };
}
