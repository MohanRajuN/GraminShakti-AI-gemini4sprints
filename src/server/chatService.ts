/**
 * ============================================================================
 * FEATURE: Multi-Turn Gemini FPO Micro-Grid & Cold-Chain Advisor Chatbot
 * ============================================================================
 * Implements a server-side multi-turn conversational assistant using the
 * `@google/genai` `ai.chats.create` API (`chat.sendMessage`). Maintains full
 * conversation history across turns, injects live FPO telemetry, active load
 * schedule, and Decision Gate status into the system instruction, and lets
 * operators choose between `gemini-4-hydrogen` (general reasoning + optional
 * live Google Search grounding) and `gemini-3.1-flash-lite` (fast responses).
 *
 * Use Cases:
 * 1. Answering operator follow-up questions in English, Hindi, Kannada, or
 *    Marathi about why specific village loads are deferred or how to stretch
 *    cold-room thermal holdover.
 * 2. Running ad-hoc live web-grounded queries (via `googleSearch` tool) on
 *    mandi rates, weather alerts, or solar cold-storage best practices inside
 *    a persistent chat thread.
 * ============================================================================
 */

import { ThinkingLevel } from '@google/genai';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  ChatApiResponse,
  ChatModelChoice,
  DecisionGateResult,
  LoadScheduleResult,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti.ts';
import { formatDecisionRouteLabel } from '../utils/decisionGatePolicy.ts';
import { logFunctionCall, logGenAiCall } from '../utils/logger.ts';
import { getGeminiClient } from './geminiClient.ts';
import { extractWebGroundingSources } from './searchGroundingService.ts';

export interface ChatRequestPayload {
  message: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  telemetry: TelemetrySnapshot;
  loadSchedule?: LoadScheduleResult;
  decisionGate?: DecisionGateResult | null;
  language: SupportedLanguage;
  modelChoice: ChatModelChoice;
  useSearchGrounding: boolean;
}

/**
 * Builds the context-aware system instruction giving the Gemini chatbot its
 * specialized rural micro-grid & post-harvest cold-chain engineering persona.
 *
 * @param payload - Live telemetry, load schedule, decision gate, and language.
 * @returns Formatted system instruction string.
 */
function buildAdvisorSystemInstruction(payload: ChatRequestPayload): string {
  const { telemetry, loadSchedule, decisionGate, language } = payload;
  const crop = APP_CONFIG.crops[telemetry.cropType];
  const lang = APP_CONFIG.languages[language];

  const loadSummary = loadSchedule
    ? loadSchedule.loadDecisions
        .map((d) => `${d.loadName} (${d.ratedKw} kW): ${d.action} [${d.timeWindow}]`)
        .join('; ')
    : 'Not computed yet';

  const gateSummary = decisionGate
    ? `Route=${formatDecisionRouteLabel(decisionGate.dispatchRoute.choice)} (conf ${(decisionGate.dispatchRoute.confidence * 100).toFixed(0)}%), ImmediatePreCool=${(decisionGate.requiresImmediatePreCool.probability * 100).toFixed(1)}%, RiskScore=${decisionGate.spoilageBrownoutRisk.score.toFixed(2)}/${decisionGate.spoilageBrownoutRisk.maxScore}, HumanApproval=${decisionGate.requiresHumanApproval.triggered ? 'REQUIRED' : 'AUTO-SAFE'}`
    : 'Not run yet';

  return [
    'You are GraminShakti AI Advisor, a practical Senior Rural Micro-Grid & Post-Harvest Cold-Chain Engineer assisting Indian Farmer Producer Organization (FPO) managers.',
    `Preferred reply language: ${lang.englishName} (${lang.nativeLabel}). If the user writes in another language, match their language naturally while keeping technical numbers clear.`,
    'Keep replies crisp, actionable, grounded in the live site telemetry below, and under 160 words unless the user asks for a detailed breakdown.',
    'Never invent live market prices or weather alerts—when Google Search grounding is active, cite real search findings; otherwise clearly note that live search is off.',
    '',
    '=== LIVE FPO SITE CONTEXT ===',
    `FPO Site: ${telemetry.fpoName} (${telemetry.district})`,
    `Crop: ${crop.nameEn} | Tonnage: ${telemetry.tonnageMt} MT | Optimal: ${crop.optimalTempC}°C | Critical: ${crop.criticalTempC}°C`,
    `Cold Room Temp: ${telemetry.coldRoomTempC}°C | Ambient Temp: ${telemetry.ambientTempC}°C`,
    `Battery SOC: ${telemetry.batterySocPct}% of ${telemetry.batteryCapacityKwh} kWh | Solar Output: ${telemetry.solarGenerationKw} kW / ${telemetry.solarCapacityKw} kW peak`,
    `Outage Window: ${telemetry.outageStartHour}:00 for ${telemetry.outageDurationHours} hours | Local Clock: ${telemetry.currentHour}:00`,
    `Community Loads: Irrigation Pump ${telemetry.irrigationPumpKw} kW, Grain Mill ${telemetry.grainMillKw} kW | Diesel: ₹${telemetry.dieselCostPerLiterInr}/L`,
    `Active Load Schedule: ${loadSummary}`,
    `Calibrated Decision Gate: ${gateSummary}`,
    `Operator Notes: ${telemetry.operatorNotes || 'None'}`,
  ].join('\n');
}

/**
 * Executes one turn of the multi-turn Gemini chatbot conversation using
 * `ai.chats.create` and `chat.sendMessage`, preserving prior conversation
 * history and logging parameters + output via `logGenAiCall`.
 *
 * @param payload - User message, conversation history, live FPO state, and model choice.
 * @returns ChatApiResponse containing the assistant reply, model, latency, and web sources.
 */
export async function runFpoAdvisorChatTurn(
  payload: ChatRequestPayload
): Promise<ChatApiResponse> {
  const model: ChatModelChoice =
    payload.modelChoice === 'gemini-3.1-flash-lite'
      ? APP_CONFIG.models.chatFast
      : APP_CONFIG.models.chatGeneral;

  // Google Search grounding is enabled on gemini-4-hydrogen when toggled on
  const enableSearch =
    payload.useSearchGrounding && model === APP_CONFIG.models.chatGeneral;

  logFunctionCall('runFpoAdvisorChatTurn', {
    model,
    historyLength: payload.history.length,
    messageLength: payload.message.length,
    enableSearch,
    fpoName: payload.telemetry.fpoName,
    language: payload.language,
  });

  const ai = getGeminiClient();
  const systemInstruction = buildAdvisorSystemInstruction(payload);

  const sanitizedHistory = payload.history
    .filter((turn) => turn.text.trim().length > 0)
    .slice(-16)
    .map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    }));

  const config: Record<string, unknown> = {
    systemInstruction,
    ...(enableSearch ? { tools: [{ googleSearch: {} }] } : {}),
    ...(model === APP_CONFIG.models.chatGeneral
      ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
      : {}),
  };

  const startedAt = Date.now();
  const chat = ai.chats.create({
    model,
    history: sanitizedHistory,
    config,
  });

  const response = await chat.sendMessage({
    message: payload.message,
  });
  const durationMs = Date.now() - startedAt;

  const sources = extractWebGroundingSources(
    response.candidates?.[0]?.groundingMetadata?.groundingChunks
  );
  const reply = (response.text ?? 'I could not generate a response for that query.').trim();

  logGenAiCall({
    operation: 'runFpoAdvisorChatTurn',
    model,
    promptOrContents: {
      historyTurns: sanitizedHistory.length,
      message: payload.message,
    },
    config: {
      enableSearch,
      language: payload.language,
    },
    output: {
      reply,
      sourcesCount: sources.length,
      usageMetadata: response.usageMetadata,
    },
    durationMs,
  });

  return {
    reply,
    modelUsed: model,
    durationMs,
    sources,
    timestamp: new Date().toISOString(),
  };
}
