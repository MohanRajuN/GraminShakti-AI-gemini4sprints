/**
 * ============================================================================
 * FEATURE: Fast Telemetry Triage & Vernacular Gemini TTS Audio Briefing Service
 * ============================================================================
 * Provides the two high-responsiveness peripheral Gemini capabilities:
 * 1. `triageTelemetryUpdate` (`gemini-3.1-flash-lite`): Low-latency telemetry
 *    routing whenever battery SOC, cold-room temperature, crop tonnage, or
 *    outage alerts shift, returning an immediate severity rating and one-line
 *    vernacular alert.
 * 2. `synthesizeVernacularBriefing` (`gemini-3.8-flash-lite-tts`): Generates
 *    a complete 24kHz mono WAV (`audio/wav`) vernacular spoken briefing in
 *    English, Hindi, Kannada, or Marathi for FPO operators.
 *
 * Use Cases:
 * 1. Instant vernacular warning banner when judges tweak live sliders.
 * 2. Generating playable and downloadable WAV audio alerts for cold-room
 *    technicians using basic Android smartphones.
 * ============================================================================
 */

import { Type } from '@google/genai';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  AudioBriefingResult,
  RiskSeverity,
  SupportedLanguage,
  TelemetrySnapshot,
  TelemetryTriageResult,
} from '../types/graminshakti.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { invokeGeminiWithLogging, parseGeminiJson } from './geminiClient.ts';

interface RawTriageJson {
  severity: RiskSeverity;
  recommendedAction: string;
  vernacularAlert: string;
  shouldPreCoolImmediately: boolean;
}

/**
 * Classifies immediate spoilage and brownout urgency for an updated FPO
 * telemetry snapshot using the low-latency `gemini-3.1-flash-lite` model.
 *
 * @param telemetry - Current micro-grid and cold-room telemetry values.
 * @param language - Target vernacular language code.
 * @returns Structured risk severity and one-line vernacular alert.
 */
export async function triageTelemetryUpdate(
  telemetry: TelemetrySnapshot,
  language: SupportedLanguage
): Promise<TelemetryTriageResult> {
  logFunctionCall('triageTelemetryUpdate', {
    fpoName: telemetry.fpoName,
    batterySocPct: telemetry.batterySocPct,
    coldRoomTempC: telemetry.coldRoomTempC,
    outageDurationHours: telemetry.outageDurationHours,
    language,
  });

  const model = APP_CONFIG.models.fastTelemetryTriage;
  const langConfig = APP_CONFIG.languages[language] ?? APP_CONFIG.languages.en;
  const crop = APP_CONFIG.crops[telemetry.cropType] ?? APP_CONFIG.crops.tomato;

  const prompt = [
    'You are the fast telemetry router for GraminShakti AI rural cold storages.',
    `Evaluate this live telemetry for ${telemetry.fpoName}:`,
    `- Crop: ${crop.nameEn} (${telemetry.tonnageMt} MT), optimal ${crop.optimalTempC}°C, critical ${crop.criticalTempC}°C`,
    `- Current cold-room temp: ${telemetry.coldRoomTempC}°C, Ambient: ${telemetry.ambientTempC}°C`,
    `- Battery SOC: ${telemetry.batterySocPct}% (${telemetry.batteryCapacityKwh} kWh), Solar: ${telemetry.solarGenerationKw} kW`,
    `- Outage window: ${telemetry.outageStartHour}:00 for ${telemetry.outageDurationHours} hours`,
    `Return strict JSON with severity (NOMINAL | WATCH | CRITICAL), a short recommendedAction in English, and a 1-sentence vernacularAlert written naturally in ${langConfig.englishName} (${langConfig.nativeLabel}).`,
  ].join('\n');

  const { response, durationMs } = await invokeGeminiWithLogging(
    'triageTelemetryUpdate',
    {
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            severity: { type: Type.STRING, description: 'NOMINAL, WATCH, or CRITICAL' },
            recommendedAction: { type: Type.STRING, description: 'Short English operational directive (max 16 words).' },
            vernacularAlert: { type: Type.STRING, description: `One-sentence alert in ${langConfig.englishName} script.` },
            shouldPreCoolImmediately: { type: Type.BOOLEAN, description: 'True if pre-cooling should start immediately.' },
          },
          required: ['severity', 'recommendedAction', 'vernacularAlert', 'shouldPreCoolImmediately'],
        },
      },
    }
  );

  const parsed = parseGeminiJson<RawTriageJson>(response.text);

  return {
    severity:
      parsed.severity === 'CRITICAL' || parsed.severity === 'WATCH' || parsed.severity === 'NOMINAL'
        ? parsed.severity
        : 'WATCH',
    recommendedAction: parsed.recommendedAction || 'Run Load Agent to generate updated pre-cooling plan.',
    vernacularAlert: parsed.vernacularAlert || parsed.recommendedAction,
    shouldPreCoolImmediately: Boolean(parsed.shouldPreCoolImmediately),
    modelUsed: model,
    durationMs,
  };
}

/**
 * Synthesizes a spoken vernacular operator briefing WAV file (`audio/wav`,
 * 24kHz mono 16-bit) using `gemini-3.8-flash-lite-tts`.
 *
 * @param script - Operator briefing script in the selected vernacular language.
 * @param language - Target language code determining TTS voice persona and style.
 * @returns Base64-encoded WAV audio payload and synthesis metadata.
 */
export async function synthesizeVernacularBriefing(
  script: string,
  language: SupportedLanguage
): Promise<AudioBriefingResult> {
  logFunctionCall('synthesizeVernacularBriefing', {
    language,
    scriptLength: script.length,
  });

  const cleanScript = script.trim();
  if (!cleanScript) {
    throw new Error('A briefing script is required to generate vernacular audio.');
  }

  const model = APP_CONFIG.models.vernacularTts;
  const langConfig = APP_CONFIG.languages[language] ?? APP_CONFIG.languages.en;

  const { response, durationMs } = await invokeGeminiWithLogging(
    'synthesizeVernacularBriefing',
    {
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanScript,
              speechMetadata: {
                style: langConfig.ttsStyleInstruction,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: langConfig.ttsVoiceName,
            },
          },
        },
      },
    },
    { apiVersion: 'v1beta' }
  );

  const inlineAudio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  const base64Audio = inlineAudio?.data;

  if (!base64Audio) {
    throw new Error('Gemini TTS returned no audio payload. Please retry.');
  }

  return {
    audioBase64: base64Audio,
    mimeType: inlineAudio?.mimeType || 'audio/wav',
    language,
    voiceName: langConfig.ttsVoiceName,
    modelUsed: model,
    durationMs,
    scriptUsed: cleanScript,
  };
}
