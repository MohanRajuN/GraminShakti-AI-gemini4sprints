/**
 * ============================================================================
 * FEATURE: Multimodal Vernacular Intake Service (Vision + Voice Transcription)
 * ============================================================================
 * Handles Step 1 & Step 2 of the GraminShakti AI pipeline:
 * - Accepts solar inverter LCD photos, cold-room controller displays, mandi
 *   crate receipts, and vernacular text/voice notes from FPO operators.
 * - Uses `gemini-4-hydrogen` with strict `responseSchema` JSON output to
 *   extract structured telemetry (`batterySocPct`, `coldRoomTempC`,
 *   `ambientTempC`, `cropType`, `tonnageMt`, `solarGenerationKw`,
 *   `outageStartHour`, `outageDurationHours`).
 * - Uses `gemini-3.5-transcribe` to transcribe pre-recorded operator voice
 *   notes spoken in Hindi, Kannada, Marathi, or English.
 *
 * Use Cases:
 * 1. Extracting live cold-chain telemetry from smartphone photos without
 *    expensive SCADA/IoT retrofits.
 * 2. Transcribing regional-language voice reports from rural cold-room
 *    operators before feeding them into the load orchestration agent.
 * ============================================================================
 */

import { type Part, ThinkingLevel, Type } from '@google/genai';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  CropId,
  ExtractedTelemetryResult,
  VoiceTranscriptionResult,
} from '../types/graminshakti.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { invokeGeminiWithLogging, parseGeminiJson } from './geminiClient.ts';

export interface IntakeExtractionRequest {
  imageDataUrl?: string;
  operatorNote?: string;
  preferredLanguage?: string;
}

export interface VoiceTranscriptionRequest {
  audioDataUrl: string;
  preferredLanguage?: string;
}

interface RawExtractedSchema {
  fpoName?: string;
  batterySocPct?: number;
  coldRoomTempC?: number;
  ambientTempC?: number;
  solarGenerationKw?: number;
  cropType?: string;
  tonnageMt?: number;
  outageStartHour?: number;
  outageDurationHours?: number;
  operatorNotes?: string;
  detectedLanguage?: string;
  confidencePct?: number;
  sourceSummary?: string;
}

const VALID_CROPS: CropId[] = [
  'tomato',
  'banana',
  'grapes',
  'okra',
  'onion',
  'green_chilli',
];

/**
 * Parses a browser data URL (`data:mime/type;base64,...`) into its MIME type
 * and raw base64 payload for `@google/genai` inlineData parts.
 *
 * @param dataUrl - Base64 data URL string.
 * @param fallbackMime - Default MIME type if header is omitted.
 * @returns Object with `mimeType` and stripped base64 `data`.
 */
export function parseDataUrlToInlineData(
  dataUrl: string,
  fallbackMime: string
): { mimeType: string; data: string } {
  logFunctionCall('parseDataUrlToInlineData', {
    hasDataUrl: Boolean(dataUrl),
    fallbackMime,
  });

  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return {
      mimeType: match[1],
      data: match[2],
    };
  }
  return {
    mimeType: fallbackMime,
    data: dataUrl.trim(),
  };
}

/**
 * Normalizes a free-form crop string returned by vision extraction into a
 * supported `CropId` from `APP_CONFIG.crops`.
 *
 * @param rawCrop - Extracted crop name (in English or vernacular transliteration).
 * @returns Matching `CropId` or undefined if unrecognized.
 */
function normalizeCropId(rawCrop: string | undefined): CropId | undefined {
  if (!rawCrop) return undefined;
  const lower = rawCrop.toLowerCase().trim();
  if (VALID_CROPS.includes(lower as CropId)) {
    return lower as CropId;
  }
  if (lower.includes('tomat') || lower.includes('टमाटर') || lower.includes('ಟೊಮೆಟೊ')) return 'tomato';
  if (lower.includes('banan') || lower.includes('केला') || lower.includes('ಬಾಳೆ') || lower.includes('केळी')) return 'banana';
  if (lower.includes('grape') || lower.includes('अंगूर') || lower.includes('द्राक्ष') || lower.includes('ದ್ರಾಕ್ಷಿ')) return 'grapes';
  if (lower.includes('okra') || lower.includes('bhindi') || lower.includes('भिंडी')) return 'okra';
  if (lower.includes('onion') || lower.includes('प्याज') || lower.includes('कांदा')) return 'onion';
  if (lower.includes('chilli') || lower.includes('chili') || lower.includes('मिर्च')) return 'green_chilli';
  return undefined;
}

/**
 * Extracts structured rural micro-grid and cold-storage telemetry from an
 * uploaded inverter/cold-room/mandi receipt photo and/or vernacular operator
 * text note using `gemini-4-hydrogen` with a strict JSON `responseSchema`.
 *
 * @param req - Optional image data URL and/or vernacular operator note.
 * @returns Parsed telemetry fields, confidence percentage, and model metadata.
 */
export async function extractTelemetryFromIntake(
  req: IntakeExtractionRequest
): Promise<ExtractedTelemetryResult> {
  logFunctionCall('extractTelemetryFromIntake', {
    hasImage: Boolean(req.imageDataUrl),
    noteLength: req.operatorNote?.length ?? 0,
    preferredLanguage: req.preferredLanguage,
  });

  if (!req.imageDataUrl && !req.operatorNote?.trim()) {
    throw new Error('Provide either a meter/receipt photo or an operator note to extract telemetry.');
  }

  const parts: Part[] = [];
  if (req.imageDataUrl) {
    const inline = parseDataUrlToInlineData(req.imageDataUrl, 'image/png');
    parts.push({
      inlineData: {
        mimeType: inline.mimeType,
        data: inline.data,
      },
    });
  }

  const promptText = [
    'You are the GraminShakti AI Multimodal Telemetry Extractor for rural Indian solar micro-grids and FPO cold storages.',
    'Inspect the attached photo (solar inverter LCD, cold-room temperature controller, or APMC mandi crate arrival slip) and/or vernacular operator note.',
    'Extract all visible or stated operational readings into the strict JSON schema.',
    'Rules:',
    '- Only output numeric values when clearly visible or stated; omit or use -1 only if completely absent.',
    '- Normalize cropType to one of: tomato, banana, grapes, okra, onion, green_chilli.',
    '- Convert outage start times like "2 PM" or "14:00" into 24-hour integer (e.g. 14).',
    '- Write a concise 1-sentence sourceSummary explaining what readings were observed.',
    req.operatorNote?.trim()
      ? `Operator voice/text note (${req.preferredLanguage ?? 'auto'}): "${req.operatorNote.trim()}"`
      : 'No accompanying text note provided; rely strictly on the uploaded photo.',
  ].join('\n');

  parts.push({ text: promptText });

  const model = APP_CONFIG.models.visionExtraction;

  const { response, durationMs } = await invokeGeminiWithLogging(
    'extractTelemetryFromIntake',
    {
      model,
      contents: { parts },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            fpoName: { type: Type.STRING, description: 'Name of the FPO or cold-storage unit if visible.' },
            batterySocPct: { type: Type.NUMBER, description: 'Solar micro-grid battery state of charge (0-100), or -1 if absent.' },
            coldRoomTempC: { type: Type.NUMBER, description: 'Cold-room chamber temperature in Celsius, or -1 if absent.' },
            ambientTempC: { type: Type.NUMBER, description: 'Outside ambient heatwave temperature in Celsius, or -1 if absent.' },
            solarGenerationKw: { type: Type.NUMBER, description: 'Current solar PV output in kW, or -1 if absent.' },
            cropType: { type: Type.STRING, description: 'Normalized crop ID: tomato, banana, grapes, okra, onion, or green_chilli.' },
            tonnageMt: { type: Type.NUMBER, description: 'Stored or newly arrived crop weight in metric tons (MT), or -1 if absent.' },
            outageStartHour: { type: Type.INTEGER, description: '24-hour start time (0-23) of DISCOM feeder cut, or -1 if absent.' },
            outageDurationHours: { type: Type.INTEGER, description: 'Duration of grid outage in hours (1-12), or -1 if absent.' },
            operatorNotes: { type: Type.STRING, description: 'Concise English summary of any alerts or operator instructions observed.' },
            detectedLanguage: { type: Type.STRING, description: 'Primary language detected in photo or note (e.g., English, Hindi, Kannada, Marathi).' },
            confidencePct: { type: Type.NUMBER, description: 'Extraction confidence from 0 to 100.' },
            sourceSummary: { type: Type.STRING, description: 'One-sentence summary of what was extracted from the image/note.' },
          },
          required: ['detectedLanguage', 'confidencePct', 'sourceSummary'],
        },
      },
    }
  );

  const parsed = parseGeminiJson<RawExtractedSchema>(response.text);
  const extracted: ExtractedTelemetryResult['extracted'] = {};

  if (parsed.fpoName && parsed.fpoName.trim().length > 1) {
    extracted.fpoName = parsed.fpoName.trim();
  }
  if (typeof parsed.batterySocPct === 'number' && parsed.batterySocPct >= 0 && parsed.batterySocPct <= 100) {
    extracted.batterySocPct = Math.round(parsed.batterySocPct);
  }
  if (typeof parsed.coldRoomTempC === 'number' && parsed.coldRoomTempC >= -5 && parsed.coldRoomTempC <= 45) {
    extracted.coldRoomTempC = Number(parsed.coldRoomTempC.toFixed(1));
  }
  if (typeof parsed.ambientTempC === 'number' && parsed.ambientTempC >= 5 && parsed.ambientTempC <= 55) {
    extracted.ambientTempC = Number(parsed.ambientTempC.toFixed(1));
  }
  if (typeof parsed.solarGenerationKw === 'number' && parsed.solarGenerationKw >= 0 && parsed.solarGenerationKw <= 200) {
    extracted.solarGenerationKw = Number(parsed.solarGenerationKw.toFixed(1));
  }
  const normalizedCrop = normalizeCropId(parsed.cropType);
  if (normalizedCrop) {
    extracted.cropType = normalizedCrop;
  }
  if (typeof parsed.tonnageMt === 'number' && parsed.tonnageMt > 0 && parsed.tonnageMt <= 100) {
    extracted.tonnageMt = Number(parsed.tonnageMt.toFixed(1));
  }
  if (typeof parsed.outageStartHour === 'number' && parsed.outageStartHour >= 0 && parsed.outageStartHour <= 23) {
    extracted.outageStartHour = Math.round(parsed.outageStartHour);
  }
  if (typeof parsed.outageDurationHours === 'number' && parsed.outageDurationHours >= 1 && parsed.outageDurationHours <= 12) {
    extracted.outageDurationHours = Math.round(parsed.outageDurationHours);
  }
  if (parsed.operatorNotes && parsed.operatorNotes.trim().length > 0) {
    extracted.operatorNotes = parsed.operatorNotes.trim();
  }

  return {
    extracted,
    detectedLanguage: parsed.detectedLanguage || 'English',
    confidencePct: Math.max(0, Math.min(100, Math.round(parsed.confidencePct ?? 88))),
    sourceSummary: parsed.sourceSummary || 'Extracted telemetry readings from operator intake.',
    rawModelText: response.text ?? '',
    modelUsed: model,
    durationMs,
  };
}

/**
 * Transcribes a recorded or uploaded operator voice note into vernacular or
 * English text using `gemini-3.5-transcribe`.
 *
 * @param req - Audio data URL and optional preferred language hint.
 * @returns Transcribed text, detected language, and latency metadata.
 */
export async function transcribeOperatorVoice(
  req: VoiceTranscriptionRequest
): Promise<VoiceTranscriptionResult> {
  logFunctionCall('transcribeOperatorVoice', {
    hasAudio: Boolean(req.audioDataUrl),
    preferredLanguage: req.preferredLanguage,
  });

  if (!req.audioDataUrl) {
    throw new Error('Audio payload is required for transcription.');
  }

  const inline = parseDataUrlToInlineData(req.audioDataUrl, 'audio/webm');
  const model = APP_CONFIG.models.audioTranscription;

  const { response, durationMs } = await invokeGeminiWithLogging(
    'transcribeOperatorVoice',
    {
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: inline.mimeType,
              data: inline.data,
            },
          },
          {
            text: `Transcribe this rural FPO cold-storage operator voice message verbatim in its spoken language (Hindi, Kannada, Marathi, or English). Preferred language hint: ${req.preferredLanguage ?? 'auto'}. Preserve all battery percentages, temperatures, crop names, tonnages, and outage times.`,
          },
        ],
      },
    }
  );

  const transcript = (response.text ?? '').trim();

  return {
    transcript,
    detectedLanguage: req.preferredLanguage ?? 'auto',
    modelUsed: model,
    durationMs,
  };
}
