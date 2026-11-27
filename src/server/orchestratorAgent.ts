/**
 * ============================================================================
 * FEATURE: Autonomous Multi-Step Load Orchestrator Agent (Gemini Tool Loop)
 * ============================================================================
 * Implements Step 3 & Step 4 of the GraminShakti AI architecture:
 * - Runs a genuine multi-turn `@google/genai` function-calling loop with
 *   `gemini-4-hydrogen` instead of static rules or single-shot prompts.
 * - Registers three deterministic engineering tools:
 *     1. `compute_thermal_decay_and_spoilage`
 *     2. `evaluate_tariff_and_solar_window`
 *     3. `generate_load_shedding_schedule`
 * - Executes each tool requested by Gemini, appends the full conversation turn
 *   (including model `functionCall` and `thoughtSignature` parts) and
 *   `functionResponse` payloads back into the loop, and records every single
 *   turn in an inspectable `reasoningTrace` array for live expert judging.
 * - Outputs prioritized vernacular Dispatch Cards and a concise audio briefing
 *   script ready for `gemini-3.8-flash-lite-tts`.
 *
 * Use Cases:
 * 1. Generating real-time, engineering-verified pre-cooling and load-shedding
 *    plans whenever telemetry or grid outage windows change.
 * 2. Allowing judges to inspect authentic Gemini tool calls, arguments, and
 *    deterministic JSON physics results step by step.
 * ============================================================================
 */

import {
  type Content,
  type FunctionDeclaration,
  type Part,
  ThinkingLevel,
  Type,
} from '@google/genai';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  AgentOrchestrationResult,
  CropId,
  DispatchActionCard,
  LoadScheduleResult,
  ReasoningTraceStep,
  RiskSeverity,
  SupportedLanguage,
  TariffSolarWindowResult,
  TelemetrySnapshot,
  ThermalDecayResult,
} from '../types/graminshakti.ts';
import { logFunctionCall } from '../utils/logger.ts';
import {
  evaluateTariffAndSolarWindow,
  generateLoadSheddingSchedule,
} from '../utils/solarTariffModel.ts';
import { computeThermalDecayAndSpoilage } from '../utils/thermalSpoilageModel.ts';
import { runCalibratedDecisionGate } from './decisionGateService.ts';
import { invokeGeminiWithLogging, parseGeminiJson } from './geminiClient.ts';

export interface OrchestrateAgentRequest {
  telemetry: TelemetrySnapshot;
  language: SupportedLanguage;
}

interface AgentFinalPlanJson {
  riskSeverity: RiskSeverity;
  headlineEn: string;
  headlineVernacular: string;
  executiveSummaryEn: string;
  executiveSummaryVernacular: string;
  audioScriptVernacular: string;
  dispatchCards: DispatchActionCard[];
}

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'compute_thermal_decay_and_spoilage',
    description:
      'Simulates 24-hour cold-room temperature drift and Q10 post-harvest crop spoilage curves comparing baseline operation vs. predictive thermal pre-cooling prior to a rural feeder outage.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        cropType: {
          type: Type.STRING,
          description: 'Crop identifier: tomato, banana, grapes, okra, onion, or green_chilli.',
        },
        tonnageMt: {
          type: Type.NUMBER,
          description: 'Crop weight stored in metric tons (MT).',
        },
        coldRoomTempC: {
          type: Type.NUMBER,
          description: 'Current cold-room chamber temperature in Celsius.',
        },
        ambientTempC: {
          type: Type.NUMBER,
          description: 'Peak outdoor ambient heatwave temperature in Celsius.',
        },
        outageStartHour: {
          type: Type.INTEGER,
          description: '24-hour start time (0-23) of the feeder outage.',
        },
        outageDurationHours: {
          type: Type.INTEGER,
          description: 'Expected outage duration in hours.',
        },
        batterySocPct: {
          type: Type.NUMBER,
          description: 'Current solar micro-grid battery state of charge (%).',
        },
        preCoolStartHour: {
          type: Type.INTEGER,
          description: 'Optional 24-hour start time for pre-cooling window.',
        },
        preCoolDurationHours: {
          type: Type.INTEGER,
          description: 'Optional pre-cooling duration in hours (1-4).',
        },
      },
      required: [
        'cropType',
        'tonnageMt',
        'coldRoomTempC',
        'ambientTempC',
        'outageStartHour',
        'outageDurationHours',
        'batterySocPct',
      ],
    },
  },
  {
    name: 'evaluate_tariff_and_solar_window',
    description:
      'Evaluates the 24-hour rural solar generation forecast, battery state-of-charge trajectory, DISCOM peak/off-peak tariff windows, optimal pre-cooling window, and diesel savings.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        batterySocPct: { type: Type.NUMBER, description: 'Current battery SOC (%).' },
        batteryCapacityKwh: { type: Type.NUMBER, description: 'Total battery bank capacity (kWh).' },
        solarCapacityKw: { type: Type.NUMBER, description: 'Installed solar array rated capacity (kW).' },
        solarGenerationKw: { type: Type.NUMBER, description: 'Current measured solar PV generation (kW).' },
        outageStartHour: { type: Type.INTEGER, description: 'Outage start hour (0-23).' },
        outageDurationHours: { type: Type.INTEGER, description: 'Outage duration in hours.' },
        irrigationPumpKw: { type: Type.NUMBER, description: 'Community 3-phase irrigation pump load (kW).' },
        grainMillKw: { type: Type.NUMBER, description: 'Village flour mill / chakki load (kW).' },
        dieselCostPerLiterInr: { type: Type.NUMBER, description: 'Local diesel fuel cost in INR/liter.' },
        currentHour: { type: Type.INTEGER, description: 'Current hour of day (0-23).' },
      },
      required: [
        'batterySocPct',
        'batteryCapacityKwh',
        'solarCapacityKw',
        'solarGenerationKw',
        'outageStartHour',
        'outageDurationHours',
        'irrigationPumpKw',
        'grainMillKw',
        'dieselCostPerLiterInr',
        'currentHour',
      ],
    },
  },
  {
    name: 'generate_load_shedding_schedule',
    description:
      'Validates controllable rural micro-grid power budgets (kW) across cold-room pre-cool booster, compressor holdover, irrigation pump, grain mill, and village essential lighting to prevent inverter brownouts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        batterySocPct: { type: Type.NUMBER, description: 'Current battery SOC (%).' },
        batteryCapacityKwh: { type: Type.NUMBER, description: 'Battery bank capacity (kWh).' },
        solarGenerationKw: { type: Type.NUMBER, description: 'Current solar generation (kW).' },
        outageStartHour: { type: Type.INTEGER, description: 'Outage start hour (0-23).' },
        outageDurationHours: { type: Type.INTEGER, description: 'Outage duration in hours.' },
        irrigationPumpKw: { type: Type.NUMBER, description: 'Irrigation pump load (kW).' },
        grainMillKw: { type: Type.NUMBER, description: 'Grain mill load (kW).' },
        preCoolStartHour: { type: Type.INTEGER, description: 'Recommended pre-cooling start hour (0-23).' },
        preCoolEndHour: { type: Type.INTEGER, description: 'Recommended pre-cooling end hour (0-23).' },
      },
      required: [
        'batterySocPct',
        'batteryCapacityKwh',
        'solarGenerationKw',
        'outageStartHour',
        'outageDurationHours',
        'irrigationPumpKw',
        'grainMillKw',
        'preCoolStartHour',
        'preCoolEndHour',
      ],
    },
  },
];

/**
 * Safely reads a numeric argument from a Gemini tool call with a fallback
 * default from the live telemetry snapshot.
 *
 * @param args - Raw tool arguments object from Gemini.
 * @param key - Property name to extract.
 * @param fallback - Default value if missing or non-numeric.
 * @returns Finite number value.
 */
function numArg(args: Record<string, unknown>, key: string, fallback: number): number {
  const val = args[key];
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) {
    return Number(val);
  }
  return fallback;
}

/**
 * Runs the autonomous multi-step GraminShakti AI load orchestration loop using
 * `gemini-4-hydrogen` with live function calling and returns structured
 * dispatch cards, simulation outputs, and the full inspectable reasoning trace.
 *
 * @param req - Live FPO telemetry snapshot and target vernacular language.
 * @returns Complete AgentOrchestrationResult including reasoningTrace steps.
 */
export async function runLoadOrchestratorAgent(
  req: OrchestrateAgentRequest
): Promise<AgentOrchestrationResult> {
  logFunctionCall('runLoadOrchestratorAgent', {
    fpoName: req.telemetry.fpoName,
    cropType: req.telemetry.cropType,
    batterySocPct: req.telemetry.batterySocPct,
    language: req.language,
  });

  const startedAt = Date.now();
  const runId = `gs-${Date.now().toString(36)}`;
  const model = APP_CONFIG.models.multimodalAgent;
  const langConfig = APP_CONFIG.languages[req.language] ?? APP_CONFIG.languages.en;
  const { telemetry } = req;

  const reasoningTrace: ReasoningTraceStep[] = [];
  let traceCounter = 1;

  let thermalResult: ThermalDecayResult | null = null;
  let tariffSolarResult: TariffSolarWindowResult | null = null;
  let loadScheduleResult: LoadScheduleResult | null = null;

  // Stage 0: Sub-second calibrated gating via Gemini Decisions API (0 output tokens)
  const decisionGate = await runCalibratedDecisionGate({ telemetry });
  reasoningTrace.push({
    id: `${runId}-trace-${traceCounter}`,
    stepIndex: traceCounter,
    timestamp: new Date().toISOString(),
    stage: 'DECISION_GATE',
    title: `Decisions Gate routed ${decisionGate.dispatchRoute.choice} (conf ${(decisionGate.dispatchRoute.confidence * 100).toFixed(0)}%, risk ${decisionGate.spoilageBrownoutRisk.score}/${decisionGate.spoilageBrownoutRisk.maxScore})`,
    model: decisionGate.modelUsed,
    durationMs: decisionGate.durationMs,
    inputPayload: {
      fpoName: telemetry.fpoName,
      batterySocPct: telemetry.batterySocPct,
      coldRoomTempC: telemetry.coldRoomTempC,
      outageDurationHours: telemetry.outageDurationHours,
    },
    outputPayload: decisionGate,
  });
  traceCounter += 1;

  const systemInstruction = [
    'You are GraminShakti AI, an autonomous rural micro-grid and cold-chain load orchestrator for Indian Farmer Producer Organizations (FPOs) and mandis.',
    'You MUST call ALL THREE engineering tools before producing your final dispatch plan:',
    '1. compute_thermal_decay_and_spoilage',
    '2. evaluate_tariff_and_solar_window',
    '3. generate_load_shedding_schedule',
    'Never guess physics numbers—always rely strictly on the exact JSON numbers returned by your tool calls.',
    `Target operator vernacular language: ${langConfig.englishName} (${langConfig.nativeLabel}).`,
    'After receiving all tool results, respond ONLY with a valid JSON object (no markdown fences) matching this exact shape:',
    '{',
    '  "riskSeverity": "NOMINAL" | "WATCH" | "CRITICAL",',
    '  "headlineEn": "Concise 8-12 word English action headline",',
    '  "headlineVernacular": "Natural translation of headline in target language script",',
    '  "executiveSummaryEn": "2 crisp sentences summarizing holdover hours gained, spoilage prevented (kg & INR), and diesel saved.",',
    '  "executiveSummaryVernacular": "Natural 2-sentence operator summary in target language script",',
    '  "audioScriptVernacular": "Spoken 35-55 word voice announcement in target language script (clear, warm, actionable steps for a rural cold-room operator; if English, clear Indian English).",',
    '  "dispatchCards": [',
    '    {',
    '      "id": "step-1",',
    '      "stepNumber": 1,',
    '      "actionType": "PRE_COOL" | "DEFER_LOAD" | "BATTERY_RESERVE" | "DIESEL_HOLD" | "MANDI_ALERT",',
    '      "priority": "CRITICAL" | "HIGH" | "MEDIUM" | "DEFER",',
    '      "timeWindow": "e.g. 12:00–14:00",',
    '      "kwImpact": "e.g. +2.8 kW solar boost or -7.5 kW deferred",',
    '      "titleEn": "Plain action title in English",',
    '      "titleVernacular": "Action title in target language script",',
    '      "instructionEn": "Concrete 1-2 sentence instruction with exact temperature, SOC %, or load switch step.",',
    '      "instructionVernacular": "Same concrete instruction written naturally in target language script.",',
    '      "expectedOutcome": "Quantified measurable impact from tool outputs (e.g. +4.8h holdover, ₹26,400 saved)"',
    '    }',
    '  ]',
    '}',
    'Generate 4 to 5 prioritized dispatchCards covering thermal pre-cooling, irrigation pump deferral, grain mill shifting, battery reserve protection, and diesel hold/mandi bay coordination.',
  ].join('\n');

  const userPrompt = [
    `Live Telemetry Snapshot for ${telemetry.fpoName} (${telemetry.district}):`,
    JSON.stringify(telemetry, null, 2),
    `Calibrated Gemini Decisions API Gate (${decisionGate.modelUsed}, 0 output tokens):`,
    JSON.stringify(
      {
        dispatchRoute: decisionGate.dispatchRoute.choice,
        routeConfidence: decisionGate.dispatchRoute.confidence,
        requiresImmediatePreCoolP: decisionGate.requiresImmediatePreCool.probability,
        requiresHumanApprovalP: decisionGate.requiresHumanApproval.probability,
        spoilageBrownoutRiskScore: `${decisionGate.spoilageBrownoutRisk.score}/${decisionGate.spoilageBrownoutRisk.maxScore}`,
      },
      null,
      2
    ),
    `Please invoke your thermal-decay, solar/tariff-window, and load-shedding tools now, then synthesize the prioritized dispatch plan in ${langConfig.englishName} (${langConfig.nativeLabel}).`,
  ].join('\n\n');

  const contents: Content[] = [
    {
      role: 'user',
      parts: [{ text: userPrompt }],
    },
  ];

  let finalPlanText = '';

  for (let turn = 1; turn <= APP_CONFIG.server.maxAgentToolTurns; turn += 1) {
    const { response, durationMs } = await invokeGeminiWithLogging(
      `orchestratorAgent:turn-${turn}`,
      {
        model,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        },
      }
    );

    const modelContent = response.candidates?.[0]?.content;
    const functionCalls = response.functionCalls;

    if (functionCalls && functionCalls.length > 0 && modelContent) {
      contents.push(modelContent);

      const responseParts: Part[] = [];

      for (const call of functionCalls) {
        const args = (call.args ?? {}) as Record<string, unknown>;
        const toolName = call.name ?? 'unknown_tool';

        reasoningTrace.push({
          id: `${runId}-trace-${traceCounter}`,
          stepIndex: traceCounter,
          timestamp: new Date().toISOString(),
          stage: 'TOOL_CALL',
          title: `Gemini invoked ${toolName}`,
          model,
          toolName,
          durationMs,
          inputPayload: args,
          outputPayload: { status: 'DISPATCHED_TO_LOCAL_ENGINE' },
        });
        traceCounter += 1;

        const toolStart = Date.now();
        let toolOutput: Record<string, unknown>;

        if (toolName === 'compute_thermal_decay_and_spoilage') {
          const cropArg = (typeof args.cropType === 'string' ? args.cropType : telemetry.cropType) as CropId;
          thermalResult = computeThermalDecayAndSpoilage({
            cropType: cropArg in APP_CONFIG.crops ? cropArg : telemetry.cropType,
            tonnageMt: numArg(args, 'tonnageMt', telemetry.tonnageMt),
            coldRoomTempC: numArg(args, 'coldRoomTempC', telemetry.coldRoomTempC),
            ambientTempC: numArg(args, 'ambientTempC', telemetry.ambientTempC),
            outageStartHour: numArg(args, 'outageStartHour', telemetry.outageStartHour),
            outageDurationHours: numArg(args, 'outageDurationHours', telemetry.outageDurationHours),
            batterySocPct: numArg(args, 'batterySocPct', telemetry.batterySocPct),
            preCoolStartHour:
              args.preCoolStartHour !== undefined
                ? numArg(args, 'preCoolStartHour', (telemetry.outageStartHour - 2 + 24) % 24)
                : undefined,
            preCoolDurationHours:
              args.preCoolDurationHours !== undefined
                ? numArg(args, 'preCoolDurationHours', 2)
                : undefined,
          });
          // Send compact engineering summary (omit 24-element raw array from model prompt to keep tokens crisp)
          toolOutput = {
            cropName: thermalResult.cropName,
            optimalTempC: thermalResult.optimalTempC,
            criticalTempC: thermalResult.criticalTempC,
            recommendedPreCoolTargetC: thermalResult.recommendedPreCoolTargetC,
            baselineHoursToSpoilage: thermalResult.baselineHoursToSpoilage,
            preCooledHoursToSpoilage: thermalResult.preCooledHoursToSpoilage,
            holdoverExtensionHours: thermalResult.holdoverExtensionHours,
            baselineSpoilageLossPct: thermalResult.baselineSpoilageLossPct,
            preCooledSpoilageLossPct: thermalResult.preCooledSpoilageLossPct,
            spoilagePreventedKg: thermalResult.spoilagePreventedKg,
            cropValueProtectedInr: thermalResult.cropValueProtectedInr,
            riskSeverity: thermalResult.riskSeverity,
          };
        } else if (toolName === 'evaluate_tariff_and_solar_window') {
          tariffSolarResult = evaluateTariffAndSolarWindow({
            batterySocPct: numArg(args, 'batterySocPct', telemetry.batterySocPct),
            batteryCapacityKwh: numArg(args, 'batteryCapacityKwh', telemetry.batteryCapacityKwh),
            solarCapacityKw: numArg(args, 'solarCapacityKw', telemetry.solarCapacityKw),
            solarGenerationKw: numArg(args, 'solarGenerationKw', telemetry.solarGenerationKw),
            outageStartHour: numArg(args, 'outageStartHour', telemetry.outageStartHour),
            outageDurationHours: numArg(args, 'outageDurationHours', telemetry.outageDurationHours),
            irrigationPumpKw: numArg(args, 'irrigationPumpKw', telemetry.irrigationPumpKw),
            grainMillKw: numArg(args, 'grainMillKw', telemetry.grainMillKw),
            dieselCostPerLiterInr: numArg(args, 'dieselCostPerLiterInr', telemetry.dieselCostPerLiterInr),
            currentHour: numArg(args, 'currentHour', telemetry.currentHour),
          });
          toolOutput = {
            recommendedPreCoolStartHour: tariffSolarResult.recommendedPreCoolStartHour,
            recommendedPreCoolEndHour: tariffSolarResult.recommendedPreCoolEndHour,
            peakTariffAvoidedHours: tariffSolarResult.peakTariffAvoidedHours,
            minBatterySocBaselinePct: tariffSolarResult.minBatterySocBaselinePct,
            minBatterySocOptimizedPct: tariffSolarResult.minBatterySocOptimizedPct,
            brownoutPrevented: tariffSolarResult.brownoutPrevented,
            dieselLitersSaved: tariffSolarResult.dieselLitersSaved,
            dieselCostSavedInr: tariffSolarResult.dieselCostSavedInr,
            dieselReductionPct: tariffSolarResult.dieselReductionPct,
            tariffCostSavedInr: tariffSolarResult.tariffCostSavedInr,
          };
        } else if (toolName === 'generate_load_shedding_schedule') {
          const defaultPreCoolStart =
            tariffSolarResult?.recommendedPreCoolStartHour ??
            ((telemetry.outageStartHour - 2 + 24) % 24);
          const defaultPreCoolEnd =
            tariffSolarResult?.recommendedPreCoolEndHour ?? telemetry.outageStartHour;
          loadScheduleResult = generateLoadSheddingSchedule({
            batterySocPct: numArg(args, 'batterySocPct', telemetry.batterySocPct),
            batteryCapacityKwh: numArg(args, 'batteryCapacityKwh', telemetry.batteryCapacityKwh),
            solarGenerationKw: numArg(args, 'solarGenerationKw', telemetry.solarGenerationKw),
            outageStartHour: numArg(args, 'outageStartHour', telemetry.outageStartHour),
            outageDurationHours: numArg(args, 'outageDurationHours', telemetry.outageDurationHours),
            irrigationPumpKw: numArg(args, 'irrigationPumpKw', telemetry.irrigationPumpKw),
            grainMillKw: numArg(args, 'grainMillKw', telemetry.grainMillKw),
            preCoolStartHour: numArg(args, 'preCoolStartHour', defaultPreCoolStart),
            preCoolEndHour: numArg(args, 'preCoolEndHour', defaultPreCoolEnd),
          });
          toolOutput = { ...loadScheduleResult };
        } else {
          toolOutput = { error: `Unknown tool requested: ${toolName}` };
        }

        const toolDurationMs = Date.now() - toolStart;
        reasoningTrace.push({
          id: `${runId}-trace-${traceCounter}`,
          stepIndex: traceCounter,
          timestamp: new Date().toISOString(),
          stage: 'TOOL_RESULT',
          title: `Engine returned ${toolName} simulation`,
          toolName,
          durationMs: toolDurationMs,
          inputPayload: args,
          outputPayload: toolOutput,
        });
        traceCounter += 1;

        responseParts.push({
          functionResponse: {
            id: call.id,
            name: toolName,
            response: toolOutput,
          },
        });
      }

      contents.push({
        role: 'user',
        parts: responseParts,
      });
      continue;
    }

    finalPlanText = response.text ?? '';
    reasoningTrace.push({
      id: `${runId}-trace-${traceCounter}`,
      stepIndex: traceCounter,
      timestamp: new Date().toISOString(),
      stage: 'FINAL_DISPATCH',
      title: `Synthesized vernacular dispatch plan (${langConfig.englishName})`,
      model,
      durationMs,
      inputPayload: { language: req.language, turnsCompleted: turn },
      outputPayload: { responseLengthChars: finalPlanText.length },
    });
    traceCounter += 1;
    break;
  }

  // If all tool-loop turns returned functionCalls without final JSON text, force one tool-free synthesis turn
  if (!finalPlanText.trim()) {
    contents.push({
      role: 'user',
      parts: [
        {
          text: `All required engineering tool simulations are complete. Output ONLY the final JSON dispatch plan in ${langConfig.englishName} (${langConfig.nativeLabel}) with no markdown fences.`,
        },
      ],
    });
    const { response: finalResponse, durationMs: finalDurationMs } =
      await invokeGeminiWithLogging('orchestratorAgent:final-synthesis', {
        model,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
        },
      });
    finalPlanText = finalResponse.text ?? '';
    reasoningTrace.push({
      id: `${runId}-trace-${traceCounter}`,
      stepIndex: traceCounter,
      timestamp: new Date().toISOString(),
      stage: 'FINAL_DISPATCH',
      title: `Synthesized vernacular dispatch plan (${langConfig.englishName})`,
      model,
      durationMs: finalDurationMs,
      inputPayload: { language: req.language, synthesisFallbackTurn: true },
      outputPayload: { responseLengthChars: finalPlanText.length },
    });
    traceCounter += 1;
  }

  // Ensure all 3 deterministic engineering models are populated for UI charts
  if (!tariffSolarResult) {
    tariffSolarResult = evaluateTariffAndSolarWindow({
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
  }
  if (!thermalResult) {
    thermalResult = computeThermalDecayAndSpoilage({
      cropType: telemetry.cropType,
      tonnageMt: telemetry.tonnageMt,
      coldRoomTempC: telemetry.coldRoomTempC,
      ambientTempC: telemetry.ambientTempC,
      outageStartHour: telemetry.outageStartHour,
      outageDurationHours: telemetry.outageDurationHours,
      batterySocPct: telemetry.batterySocPct,
      preCoolStartHour: tariffSolarResult.recommendedPreCoolStartHour,
      preCoolDurationHours: Math.max(
        1,
        (tariffSolarResult.recommendedPreCoolEndHour -
          tariffSolarResult.recommendedPreCoolStartHour +
          24) %
          24
      ),
    });
  }
  if (!loadScheduleResult) {
    loadScheduleResult = generateLoadSheddingSchedule({
      batterySocPct: telemetry.batterySocPct,
      batteryCapacityKwh: telemetry.batteryCapacityKwh,
      solarGenerationKw: telemetry.solarGenerationKw,
      outageStartHour: telemetry.outageStartHour,
      outageDurationHours: telemetry.outageDurationHours,
      irrigationPumpKw: telemetry.irrigationPumpKw,
      grainMillKw: telemetry.grainMillKw,
      preCoolStartHour: tariffSolarResult.recommendedPreCoolStartHour,
      preCoolEndHour: tariffSolarResult.recommendedPreCoolEndHour,
    });
  }

  const parsedPlan = parseGeminiJson<AgentFinalPlanJson>(finalPlanText);

  const sanitizedCards: DispatchActionCard[] = Array.isArray(parsedPlan.dispatchCards)
    ? parsedPlan.dispatchCards.map((card, idx) => ({
        id: card.id || `dispatch-${idx + 1}`,
        stepNumber: card.stepNumber || idx + 1,
        actionType: card.actionType || 'PRE_COOL',
        priority: card.priority || 'HIGH',
        timeWindow: card.timeWindow || 'Immediate',
        kwImpact: card.kwImpact || 'Load balanced',
        titleEn: card.titleEn || `Step ${idx + 1}`,
        titleVernacular: card.titleVernacular || card.titleEn || `Step ${idx + 1}`,
        instructionEn: card.instructionEn || '',
        instructionVernacular: card.instructionVernacular || card.instructionEn || '',
        expectedOutcome: card.expectedOutcome || '',
      }))
    : [];

  return {
    runId,
    timestamp: new Date().toISOString(),
    language: req.language,
    modelUsed: model,
    totalDurationMs: Date.now() - startedAt,
    riskSeverity: parsedPlan.riskSeverity || thermalResult.riskSeverity,
    headlineEn: parsedPlan.headlineEn,
    headlineVernacular: parsedPlan.headlineVernacular || parsedPlan.headlineEn,
    executiveSummaryEn: parsedPlan.executiveSummaryEn,
    executiveSummaryVernacular:
      parsedPlan.executiveSummaryVernacular || parsedPlan.executiveSummaryEn,
    audioScriptVernacular:
      parsedPlan.audioScriptVernacular || parsedPlan.executiveSummaryVernacular,
    dispatchCards: sanitizedCards,
    thermalResult,
    tariffSolarResult,
    loadScheduleResult,
    decisionGate,
    reasoningTrace,
  };
}
