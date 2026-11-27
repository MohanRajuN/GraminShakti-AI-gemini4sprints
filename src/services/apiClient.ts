/**
 * ============================================================================
 * FEATURE: Typed Browser API Client for GraminShakti AI Backend Routes
 * ============================================================================
 * Provides clean, typed `fetch` helpers for the React frontend to communicate
 * with the server-side Express `/api/*` endpoints. Zero `@google/genai` SDK
 * code or API keys ever enter the browser bundle.
 *
 * Use Cases:
 * 1. Uploading meter/cold-room/mandi receipt photos & notes to `/api/intake/extract`.
 * 2. Sending recorded microphone audio blobs to `/api/intake/transcribe`.
 * 3. Executing the multi-step Gemini load orchestrator loop at `/api/orchestrate`.
 * 4. Running instant telemetry risk triage at `/api/telemetry/triage`.
 * 5. Requesting vernacular WAV audio briefings at `/api/dispatch/audio`.
 * ============================================================================
 */

import type {
  AgentOrchestrationResult,
  AudioBriefingResult,
  ChatApiResponse,
  ChatModelChoice,
  DecisionGateResult,
  ExtractedTelemetryResult,
  GroundedAdvisoryResult,
  LoadScheduleResult,
  ShelfLifeAiAdvisoryResult,
  SupportedLanguage,
  TelemetrySnapshot,
  TelemetryTriageResult,
  VoiceTranscriptionResult,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';

/**
 * Shared JSON POST helper that propagates server error messages cleanly to
 * the frontend UI.
 *
 * @param url - Relative `/api/*` route path.
 * @param body - Serializable request body object.
 * @returns Parsed JSON response of type `T`.
 */
async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  logFunctionCall('postJson', { url, body });

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fallbackMessage =
      response.status === 403
        ? `Request to ${url} failed with HTTP 403 (Gemini API authorization failed). Please verify GEMINI_API_KEY in Settings > Secrets.`
        : `Request to ${url} failed with HTTP ${response.status}.`;
    const message =
      typeof payload?.error === 'string' ? payload.error : fallbackMessage;
    throw new Error(message);
  }

  return payload as T;
}

/**
 * Calls `/api/intake/extract` to extract structured telemetry from a meter
 * photo and/or vernacular operator note via `gemini-4-hydrogen`.
 *
 * @param params - Optional photo data URL, operator note, and language hint.
 * @returns Extracted telemetry fields and confidence metadata.
 */
export function requestIntakeExtraction(params: {
  imageDataUrl?: string;
  operatorNote?: string;
  preferredLanguage: SupportedLanguage;
}): Promise<ExtractedTelemetryResult> {
  logFunctionCall('requestIntakeExtraction', {
    hasImage: Boolean(params.imageDataUrl),
    noteLength: params.operatorNote?.length ?? 0,
    preferredLanguage: params.preferredLanguage,
  });
  return postJson<ExtractedTelemetryResult>('/api/intake/extract', params);
}

/**
 * Calls `/api/intake/transcribe` to transcribe a recorded audio blob via
 * `gemini-3.5-transcribe`.
 *
 * @param audioDataUrl - Base64 audio data URL from MediaRecorder.
 * @param preferredLanguage - Operator language hint.
 * @returns Vernacular transcript text and latency metadata.
 */
export function requestVoiceTranscription(
  audioDataUrl: string,
  preferredLanguage: SupportedLanguage
): Promise<VoiceTranscriptionResult> {
  logFunctionCall('requestVoiceTranscription', {
    hasAudio: Boolean(audioDataUrl),
    preferredLanguage,
  });
  return postJson<VoiceTranscriptionResult>('/api/intake/transcribe', {
    audioDataUrl,
    preferredLanguage,
  });
}

/**
 * Calls `/api/orchestrate` to run the full multi-step Gemini API function-calling
 * load orchestrator agent and retrieve Dispatch Cards + Reasoning Trace.
 *
 * @param telemetry - Live FPO telemetry snapshot.
 * @param language - Target vernacular language for dispatch instructions & audio script.
 * @returns Complete AgentOrchestrationResult.
 */
export function requestLoadOrchestration(
  telemetry: TelemetrySnapshot,
  language: SupportedLanguage
): Promise<AgentOrchestrationResult> {
  logFunctionCall('requestLoadOrchestration', {
    fpoName: telemetry.fpoName,
    batterySocPct: telemetry.batterySocPct,
    cropType: telemetry.cropType,
    language,
  });
  return postJson<AgentOrchestrationResult>('/api/orchestrate', {
    telemetry,
    language,
  });
}

/**
 * Calls `/api/telemetry/triage` for fast `gemini-3.1-flash-lite` urgency
 * triage when live telemetry changes.
 *
 * @param telemetry - Updated FPO telemetry snapshot.
 * @param language - Target vernacular language.
 * @returns TelemetryTriageResult.
 */
export function requestTelemetryTriage(
  telemetry: TelemetrySnapshot,
  language: SupportedLanguage
): Promise<TelemetryTriageResult> {
  logFunctionCall('requestTelemetryTriage', {
    fpoName: telemetry.fpoName,
    batterySocPct: telemetry.batterySocPct,
    language,
  });
  return postJson<TelemetryTriageResult>('/api/telemetry/triage', {
    telemetry,
    language,
  });
}

/**
 * Calls `/api/decisions/gate` to execute a calibrated zero-output-token
 * `gemini-decision-1` evaluation (`noul`, `choice`, `score`) over live
 * telemetry and an optional meter/cold-room photo.
 *
 * @param telemetry - Live FPO telemetry snapshot.
 * @param imageDataUrl - Optional base64 image data URL for multimodal gating.
 * @returns Calibrated DecisionGateResult.
 */
export function requestDecisionGate(
  telemetry: TelemetrySnapshot,
  imageDataUrl?: string
): Promise<DecisionGateResult> {
  logFunctionCall('requestDecisionGate', {
    fpoName: telemetry.fpoName,
    batterySocPct: telemetry.batterySocPct,
    hasImage: Boolean(imageDataUrl),
  });
  return postJson<DecisionGateResult>('/api/decisions/gate', {
    telemetry,
    imageDataUrl,
  });
}

/**
 * Calls `/api/dispatch/audio` to synthesize a vernacular WAV audio briefing
 * using `gemini-3.8-flash-lite-tts`.
 *
 * @param script - Spoken operator script text.
 * @param language - Vernacular language code.
 * @returns AudioBriefingResult containing base64 WAV audio.
 */
export function requestVernacularAudioBriefing(
  script: string,
  language: SupportedLanguage
): Promise<AudioBriefingResult> {
  logFunctionCall('requestVernacularAudioBriefing', {
    language,
    scriptLength: script.length,
  });
  return postJson<AudioBriefingResult>('/api/dispatch/audio', {
    script,
    language,
  });
}

/**
 * Fetches runtime Google Maps configuration (using Vite env key when bundled,
 * falling back to server-side provisioned env variable when needed).
 *
 * @returns Resolved Maps API key and configuration metadata.
 */
export async function fetchMapsConfig(): Promise<{
  apiKey: string;
  configured: boolean;
}> {
  logFunctionCall('fetchMapsConfig', {});
  const envKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (envKey && envKey !== 'MY_GOOGLE_MAPS_API_KEY') {
    return { apiKey: envKey, configured: true };
  }

  const response = await fetch('/api/maps/config');
  if (!response.ok) {
    return { apiKey: '', configured: false };
  }
  const payload = (await response.json()) as { apiKey?: string; configured?: boolean };
  return {
    apiKey: payload.apiKey ?? '',
    configured: Boolean(payload.apiKey),
  };
}

/**
 * Calls `/api/grounding/advisory` to run live `gemini-4-hydrogen` Google
 * Search Grounding for regional mandi prices, heatwave alerts, and feeder news.
 *
 * @param telemetry - Active FPO telemetry snapshot.
 * @param language - Target vernacular language code.
 * @returns GroundedAdvisoryResult with clickable web sources.
 */
export function requestGroundedAdvisory(
  telemetry: TelemetrySnapshot,
  language: SupportedLanguage
): Promise<GroundedAdvisoryResult> {
  logFunctionCall('requestGroundedAdvisory', {
    fpoName: telemetry.fpoName,
    district: telemetry.district,
    cropType: telemetry.cropType,
    language,
  });
  return postJson<GroundedAdvisoryResult>('/api/grounding/advisory', {
    telemetry,
    language,
  });
}

/**
 * Calls `/api/chat` to execute one turn of the multi-turn Gemini FPO Advisor
 * chatbot while preserving full conversation history.
 *
 * @param params - Message, prior conversation turns, live site state, and model choice.
 * @returns ChatApiResponse with assistant text and optional web sources.
 */
export function requestAdvisorChatTurn(params: {
  message: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  telemetry: TelemetrySnapshot;
  loadSchedule: LoadScheduleResult;
  decisionGate: DecisionGateResult | null;
  language: SupportedLanguage;
  modelChoice: ChatModelChoice;
  useSearchGrounding: boolean;
}): Promise<ChatApiResponse> {
  logFunctionCall('requestAdvisorChatTurn', {
    modelChoice: params.modelChoice,
    historyLength: params.history.length,
    useSearchGrounding: params.useSearchGrounding,
    language: params.language,
  });
  return postJson<ChatApiResponse>('/api/chat', params);
}

/**
 * Calls `/api/report/shelf-life-suggestions` to obtain genuine server-side
 * Gemini AI crop harvest shelf-life extension recommendations for embedding
 * inside the downloadable FPO PDF field report.
 *
 * @param telemetry - Active FPO telemetry snapshot.
 * @param language - Current operator language code.
 * @param groundedAdvisory - Optional latest Google Search grounded advisory.
 * @returns Live ShelfLifeAiAdvisoryResult from Gemini API.
 */
export function requestShelfLifeAiSuggestions(
  telemetry: TelemetrySnapshot,
  language: SupportedLanguage,
  groundedAdvisory?: GroundedAdvisoryResult | null
): Promise<ShelfLifeAiAdvisoryResult> {
  logFunctionCall('requestShelfLifeAiSuggestions', {
    fpoName: telemetry.fpoName,
    cropType: telemetry.cropType,
    language,
    hasGroundedAdvisory: Boolean(groundedAdvisory),
  });
  return postJson<ShelfLifeAiAdvisoryResult>('/api/report/shelf-life-suggestions', {
    telemetry,
    language,
    groundedAdvisory: groundedAdvisory ?? null,
  });
}
