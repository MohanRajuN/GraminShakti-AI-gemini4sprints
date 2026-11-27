/**
 * ============================================================================
 * FEATURE: Server-Side Gemini Decisions API Gate (`gemini-decision-1`)
 * ============================================================================
 * Implements the calibrated multimodal routing, gating, and rubric scoring
 * pattern from the Build with Gemini 4 Hackathon Builder Guide using
 * `ai.decisions.create` on `apiVersion: "v1beta"` with zero output tokens.
 *
 * Evaluates 4 independent closed-ended questions in one ~200ms forward pass
 * over live FPO telemetry (and optional inverter/cold-room photo):
 *   1. `requires_immediate_precool` (`noul`) — P(yes) immediate pre-cooling needed
 *   2. `requires_human_approval` (`noul`) — P(yes) operator sign-off required
 *   3. `dispatch_route` (`choice`) — Optimal operational workflow + `other` catch-all
 *   4. `spoilage_brownout_risk` (`score`) — 4-level ordered operational risk rubric
 *
 * Use Cases:
 * 1. Sub-second calibrated gating before running the multi-step `gemini-4-hydrogen`
 *    load orchestrator agent.
 * 2. Multimodal photo + telemetry hazard & routing checks during intake.
 * 3. Enforcing human-in-the-loop approval before shedding community loads.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  DecisionGateResult,
  TelemetrySnapshot,
} from '../types/graminshakti.ts';
import { evaluateDecisionGatePolicy } from '../utils/decisionGatePolicy.ts';
import { logFunctionCall, logGenAiCall } from '../utils/logger.ts';
import { getGeminiClient } from './geminiClient.ts';
import { parseDataUrlToInlineData } from './intakeService.ts';

export interface DecisionGateRequest {
  telemetry: TelemetrySnapshot;
  imageDataUrl?: string;
}

const RISK_RUBRIC_CRITERIA = [
  'Nominal: healthy battery above 65%, chamber near optimal crop temp, and low outage risk.',
  'Watch: moderate heatwave or 2-3 hour feeder cut requiring scheduled pre-cooling.',
  'High Risk: elevated chamber drift or low battery below 55% with 3-5 hour outage requiring active load shedding.',
  'Critical Emergency: imminent post-harvest spoilage or inverter brownout requiring immediate pre-cooling, load deferral, and operator sign-off.',
];

/**
 * Calls `ai.decisions.create` on `apiVersion: "v1beta"` with `gemini-decision-1`
 * to evaluate calibrated yes/no gates, multi-class dispatch routing, and an
 * ordered risk rubric with zero generated output tokens.
 *
 * @param req - Live telemetry snapshot and optional base64 photo data URL.
 * @returns Calibrated DecisionGateResult with probabilities and escalation flags.
 */
export async function runCalibratedDecisionGate(
  req: DecisionGateRequest
): Promise<DecisionGateResult> {
  logFunctionCall('runCalibratedDecisionGate', {
    fpoName: req.telemetry.fpoName,
    batterySocPct: req.telemetry.batterySocPct,
    cropType: req.telemetry.cropType,
    hasImage: Boolean(req.imageDataUrl),
  });

  const model = APP_CONFIG.models.decisionsGate;
  const decisionsAi = getGeminiClient('v1beta');
  const crop = APP_CONFIG.crops[req.telemetry.cropType] ?? APP_CONFIG.crops.tomato;

  const telemetryPayload = {
    fpoName: req.telemetry.fpoName,
    district: req.telemetry.district,
    crop: {
      name: crop.nameEn,
      tonnageMt: req.telemetry.tonnageMt,
      optimalTempC: crop.optimalTempC,
      criticalTempC: crop.criticalTempC,
      farmGateValueInr: Math.round(req.telemetry.tonnageMt * crop.farmGateValueInrPerMt),
    },
    powerAndThermal: {
      batterySocPct: req.telemetry.batterySocPct,
      batteryCapacityKwh: req.telemetry.batteryCapacityKwh,
      solarCapacityKw: req.telemetry.solarCapacityKw,
      solarGenerationKw: req.telemetry.solarGenerationKw,
      coldRoomTempC: req.telemetry.coldRoomTempC,
      ambientTempC: req.telemetry.ambientTempC,
      outageStartHour: req.telemetry.outageStartHour,
      outageDurationHours: req.telemetry.outageDurationHours,
      irrigationPumpKw: req.telemetry.irrigationPumpKw,
      grainMillKw: req.telemetry.grainMillKw,
      dieselCostPerLiterInr: req.telemetry.dieselCostPerLiterInr,
    },
    operatorNotes: req.telemetry.operatorNotes,
  };

  const inputBlocks: Array<
    | { type: 'text'; text: string }
    | {
        type: 'image';
        data: string;
        mime_type: string;
        resolution: 'low' | 'medium' | 'high';
      }
  > = [
    {
      type: 'text',
      text: `Rural FPO Cold-Storage & Solar Micro-Grid Telemetry Snapshot:\n${JSON.stringify(telemetryPayload)}\n`,
    },
  ];

  if (req.imageDataUrl) {
    const parsed = parseDataUrlToInlineData(req.imageDataUrl, 'image/png');
    inputBlocks.push({
      type: 'image',
      data: parsed.data,
      mime_type: parsed.mimeType,
      resolution: 'low',
    });
  }

  const questions = {
    requires_immediate_precool: {
      type: 'noul' as const,
      instructions:
        'Does this rural cold-storage facility need immediate thermal pre-cooling before the upcoming grid outage to prevent crop spoilage?',
      criteria: {
        true_description:
          'Cold-room temp is above optimal, ambient heatwave is high, or outage lasts 2+ hours with perishable cargo.',
        false_description:
          'Chamber is already sub-cooled with ample battery and negligible outage risk.',
      },
    },
    requires_human_approval: {
      type: 'noul' as const,
      instructions:
        'Should a human FPO operator explicitly review and approve this load-shifting dispatch because it sheds community irrigation/mill loads, starts diesel backup, or risks high-value perishable cargo?',
      criteria: {
        true_description:
          'Deferring active community irrigation pumps/mills, low battery reserve, or high-value cargo at risk.',
        false_description:
          'Routine automated solar schedule with zero community load shedding or spoilage risk.',
      },
    },
    dispatch_route: {
      type: 'choice' as const,
      instructions:
        'Which operational dispatch workflow should handle this rural micro-grid and cold-storage state?',
      criteria: {
        emergency_diesel_hold:
          'Severe low battery and long outage where backup diesel readiness plus strict load shedding is required.',
        load_shed_and_precool:
          'Run midday solar thermal pre-cooling AND defer community irrigation pump / grain mill during feeder cut.',
        normal_solar_schedule:
          'Standard automated solar charging and thermostat hold with no load deferrals needed.',
        other:
          'Ambiguous, unreadable, or out-of-scope telemetry requiring manual inspection.',
        predictive_precool_only:
          'Sub-cool cold room prior to short outage while keeping village loads running normally.',
      },
    },
    spoilage_brownout_risk: {
      type: 'score' as const,
      instructions:
        'Rate the combined post-harvest spoilage and micro-grid brownout risk for this FPO cold storage.',
      criteria: RISK_RUBRIC_CRITERIA,
    },
  };

  const startedAt = Date.now();
  const response = await decisionsAi.decisions.create({
    model,
    input: inputBlocks,
    questions,
  });
  const durationMs = Date.now() - startedAt;

  logGenAiCall({
    operation: 'runCalibratedDecisionGate',
    model,
    promptOrContents: inputBlocks,
    config: { apiVersion: 'v1beta', questionKeys: Object.keys(questions) },
    output: {
      answers: response.answers,
      usage: response.usage,
      prompt_feedback: response.prompt_feedback,
    },
    durationMs,
  });

  const answers = response.answers;
  if (!answers) {
    throw new Error(
      `Gemini Decisions API returned no answers${response.prompt_feedback ? `: ${JSON.stringify(response.prompt_feedback)}` : '.'}`
    );
  }

  const preCoolAns = answers.requires_immediate_precool;
  const humanAns = answers.requires_human_approval;
  const routeAns = answers.dispatch_route;
  const riskAns = answers.spoilage_brownout_risk;

  if (
    preCoolAns?.type !== 'noul' ||
    humanAns?.type !== 'noul' ||
    routeAns?.type !== 'choice' ||
    riskAns?.type !== 'score'
  ) {
    throw new Error('Gemini Decisions API returned unexpected answer types.');
  }

  return evaluateDecisionGatePolicy({
    modelUsed: model,
    durationMs,
    preCoolNoul: preCoolAns.noul,
    preCoolConfidence: preCoolAns.confidence,
    humanApprovalNoul: humanAns.noul,
    humanApprovalConfidence: humanAns.confidence,
    routeChoice: routeAns.choice,
    routeConfidence: routeAns.confidence,
    routeProbabilities: routeAns.probabilities ?? {},
    rubricScore: riskAns.score,
    rubricConfidence: riskAns.confidence,
    rubricProbabilities: riskAns.probabilities ?? {},
    rubricLegend: riskAns.legend ?? {},
    rubricLevelCount: RISK_RUBRIC_CRITERIA.length,
  });
}
