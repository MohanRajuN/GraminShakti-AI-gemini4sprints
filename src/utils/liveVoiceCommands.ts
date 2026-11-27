/**
 * ============================================================================
 * FEATURE: Gemini Live API Voice Command Protocol & PCM Audio Codec Utilities
 * ============================================================================
 * Centralizes all pure, deterministic utilities powering the real-time Gemini
 * Live API (`gemini-3.8-live`) Support Agent voice command experience:
 *   1. 16kHz little-endian PCM16 encoding & resampling for browser microphone
 *      streaming (`Float32Array -> Int16 PCM -> Base64`).
 *   2. 24kHz little-endian PCM16 decoding for gapless model audio playback
 *      (`Base64 -> Int16 PCM -> Float32Array`).
 *   3. Strict validation & clamping of structured voice command tool arguments
 *      (`navigate_workspace_tab`, `select_fpo_preset`, `update_telemetry_parameter`,
 *      `set_operator_language`, `run_load_agent`, `run_decision_gate`,
 *      `download_fpo_report`, `open_technician_scheduler`).
 *   4. Live engineering system prompt generation injecting current FPO site
 *      telemetry, language, and actionable voice commands.
 *
 * Use Cases:
 * 1. Allowing cold-room operators with wet/gloved hands to speak naturally in
 *    English, Hindi, Kannada, or Marathi to switch tabs, tune telemetry, run
 *    the load orchestrator, or schedule a technician visit hands-free.
 * 2. Unit-testing audio PCM conversion and voice command safety clamping
 *    deterministically via `node:test` without requiring a live microphone.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  CropId,
  LiveVoiceCommandName,
  SupportedLanguage,
  TelemetrySnapshot,
  WorkspaceTab,
} from '../types/graminshakti.ts';
import { logFunctionCall } from './logger.ts';

export interface SanitizedVoiceCommand {
  name: LiveVoiceCommandName;
  args: Record<string, unknown>;
  humanSummary: string;
}

const ALLOWED_TABS: ReadonlyArray<WorkspaceTab> = [
  'command',
  'guide',
  'map',
  'twin3d',
  'intake',
];

const TAB_LABELS: Record<WorkspaceTab, string> = {
  command: 'Command Center',
  guide: 'User Guide',
  map: 'Mandi Map',
  twin3d: '3D Micro-Grid',
  intake: 'Multimodal Intake',
};

const ALLOWED_LANGUAGES: ReadonlyArray<SupportedLanguage> = ['en', 'hi', 'kn', 'mr'];

const ALLOWED_CROPS: ReadonlyArray<CropId> = [
  'tomato',
  'banana',
  'grapes',
  'okra',
  'onion',
  'green_chilli',
];

const ALLOWED_PRESET_IDS: ReadonlyArray<string> = APP_CONFIG.fpoPresets.map((p) => p.id);

/**
 * Clamps a numeric value to an inclusive `[min, max]` range and rounds to one
 * decimal place when fractional.
 *
 * @param value - Incoming numeric value.
 * @param min - Lower bound.
 * @param max - Upper bound.
 * @param integer - Whether to round to the nearest integer.
 * @returns Clamped finite number, or undefined if input is non-numeric.
 */
function clampNumber(
  value: unknown,
  min: number,
  max: number,
  integer = false
): number | undefined {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return undefined;
  const clamped = Math.min(max, Math.max(min, num));
  return integer ? Math.round(clamped) : Math.round(clamped * 10) / 10;
}

/**
 * Downsamples a mono Float32 audio buffer from an arbitrary browser capture
 * rate (e.g. 48kHz or 44.1kHz) to 16kHz using box-filter averaging so Gemini
 * Live API always receives valid 16kHz PCM audio even on browsers that ignore
 * `AudioContext({ sampleRate: 16000 })`.
 *
 * @param input - Mono Float32 PCM samples in `[-1, 1]`.
 * @param inputSampleRate - Source AudioContext sample rate in Hz.
 * @param targetSampleRate - Target sample rate in Hz (default 16000).
 * @returns Resampled Float32Array at targetSampleRate.
 */
export function resampleFloat32Mono(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate: number = APP_CONFIG.liveAdvisor.inputSampleRate
): Float32Array {
  if (input.length === 0 || inputSampleRate <= 0 || targetSampleRate <= 0) {
    return new Float32Array(0);
  }
  if (Math.abs(inputSampleRate - targetSampleRate) < 1) {
    return input;
  }

  const ratio = inputSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = start; j < end; j += 1) {
      sum += input[j];
    }
    output[i] = sum / (end - start);
  }

  return output;
}

/**
 * Converts mono Float32 PCM samples (`[-1, 1]`) into signed 16-bit
 * little-endian PCM bytes (`Int16Array`).
 *
 * @param samples - Mono Float32 PCM samples.
 * @returns Signed 16-bit PCM array.
 */
export function float32ToPcm16(samples: Float32Array): Int16Array {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return pcm;
}

/**
 * Encodes a binary `Uint8Array` into standard Base64 without relying on
 * Node-only `Buffer` globals so it works identically in browser and Node.
 *
 * @param bytes - Raw byte array.
 * @returns Base64-encoded string.
 */
export function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Decodes a Base64 string into a `Uint8Array` cleanly across browser & Node.
 *
 * @param base64 - Base64-encoded binary string.
 * @returns Decoded Uint8Array.
 */
export function base64ToUint8(base64: string): Uint8Array {
  if (!base64) return new Uint8Array(0);
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Encodes browser Float32 mic samples (at any input rate) into a 16kHz signed
 * 16-bit little-endian PCM Base64 string ready for Gemini Live API.
 *
 * @param samples - Mono Float32 mic buffer.
 * @param inputSampleRate - Source sample rate in Hz.
 * @returns Base64-encoded 16kHz PCM16 string.
 */
export function encodeFloat32ToPcm16Base64(
  samples: Float32Array,
  inputSampleRate: number = APP_CONFIG.liveAdvisor.inputSampleRate
): string {
  const resampled = resampleFloat32Mono(
    samples,
    inputSampleRate,
    APP_CONFIG.liveAdvisor.inputSampleRate
  );
  const pcm16 = float32ToPcm16(resampled);
  return uint8ToBase64(new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength));
}

/**
 * Decodes a 24kHz signed 16-bit little-endian PCM Base64 chunk returned by
 * Gemini Live API into normalized Float32 samples (`[-1, 1]`) for Web Audio
 * playback.
 *
 * @param base64Pcm - Base64-encoded PCM16 little-endian audio bytes.
 * @returns Mono Float32Array samples ready for `AudioBuffer.copyToChannel`.
 */
export function decodePcm16Base64ToFloat32(base64Pcm: string): Float32Array {
  const bytes = base64ToUint8(base64Pcm);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < sampleCount; i += 1) {
    const int16 = view.getInt16(i * 2, true);
    float32[i] = int16 / 32768;
  }
  return float32;
}

/**
 * Validates and sanitizes an incoming Gemini Live API function call so only
 * safe, bounded application voice commands can be executed on the frontend.
 *
 * @param rawName - Function name emitted by Gemini Live `toolCall`.
 * @param rawArgs - Unvalidated argument object from Gemini Live.
 * @returns SanitizedVoiceCommand if valid, or null if unsupported/invalid.
 */
export function sanitizeLiveVoiceCommand(
  rawName: string | undefined,
  rawArgs: Record<string, unknown> | undefined
): SanitizedVoiceCommand | null {
  logFunctionCall('sanitizeLiveVoiceCommand', {
    rawName,
    argKeys: rawArgs ? Object.keys(rawArgs) : [],
  });

  const args = rawArgs ?? {};

  switch (rawName) {
    case 'navigate_workspace_tab': {
      const tab = typeof args.tab === 'string' ? args.tab.trim().toLowerCase() : '';
      if (!ALLOWED_TABS.includes(tab as WorkspaceTab)) return null;
      const validTab = tab as WorkspaceTab;
      return {
        name: 'navigate_workspace_tab',
        args: { tab: validTab },
        humanSummary: `Navigated to ${TAB_LABELS[validTab]}`,
      };
    }

    case 'select_fpo_preset': {
      const presetId = typeof args.presetId === 'string' ? args.presetId.trim() : '';
      if (!ALLOWED_PRESET_IDS.includes(presetId)) return null;
      const preset = APP_CONFIG.fpoPresets.find((p) => p.id === presetId)!;
      return {
        name: 'select_fpo_preset',
        args: { presetId },
        humanSummary: `Loaded scenario preset: ${preset.label}`,
      };
    }

    case 'update_telemetry_parameter': {
      const patch: Partial<TelemetrySnapshot> = {};
      const summaries: string[] = [];

      const soc = clampNumber(args.batterySocPct, 15, 98, true);
      if (soc !== undefined) {
        patch.batterySocPct = soc;
        summaries.push(`Battery SOC ${soc}%`);
      }

      const coldTemp = clampNumber(args.coldRoomTempC, 1, 22, false);
      if (coldTemp !== undefined) {
        patch.coldRoomTempC = coldTemp;
        summaries.push(`Cold-Room ${coldTemp}°C`);
      }

      const ambient = clampNumber(args.ambientTempC, 24, 48, false);
      if (ambient !== undefined) {
        patch.ambientTempC = ambient;
        summaries.push(`Ambient ${ambient}°C`);
      }

      const tonnage = clampNumber(args.tonnageMt, 1, 20, false);
      if (tonnage !== undefined) {
        patch.tonnageMt = tonnage;
        summaries.push(`Load ${tonnage} MT`);
      }

      const outageStart = clampNumber(args.outageStartHour, 10, 21, true);
      if (outageStart !== undefined) {
        patch.outageStartHour = outageStart;
        summaries.push(`Outage start ${outageStart}:00`);
      }

      const outageDur = clampNumber(args.outageDurationHours, 1, 8, true);
      if (outageDur !== undefined) {
        patch.outageDurationHours = outageDur;
        summaries.push(`Outage ${outageDur}h`);
      }

      const pumpKw = clampNumber(args.irrigationPumpKw, 0, 15, false);
      if (pumpKw !== undefined) {
        patch.irrigationPumpKw = pumpKw;
        summaries.push(`Pump ${pumpKw} kW`);
      }

      if (typeof args.cropType === 'string') {
        const crop = args.cropType.trim().toLowerCase() as CropId;
        if (ALLOWED_CROPS.includes(crop)) {
          patch.cropType = crop;
          summaries.push(`Crop ${APP_CONFIG.crops[crop].nameEn}`);
        }
      }

      if (summaries.length === 0) return null;

      return {
        name: 'update_telemetry_parameter',
        args: { patch },
        humanSummary: `Updated telemetry: ${summaries.join(', ')}`,
      };
    }

    case 'set_operator_language': {
      const lang = typeof args.language === 'string' ? args.language.trim().toLowerCase() : '';
      if (!ALLOWED_LANGUAGES.includes(lang as SupportedLanguage)) return null;
      const validLang = lang as SupportedLanguage;
      return {
        name: 'set_operator_language',
        args: { language: validLang },
        humanSummary: `Switched language to ${APP_CONFIG.languages[validLang].englishName} (${APP_CONFIG.languages[validLang].nativeLabel})`,
      };
    }

    case 'run_load_agent':
      return {
        name: 'run_load_agent',
        args: {},
        humanSummary: 'Started Live Load Orchestrator Agent',
      };

    case 'run_decision_gate':
      return {
        name: 'run_decision_gate',
        args: {},
        humanSummary: 'Triggered Calibrated Decision Gate',
      };

    case 'download_fpo_report':
      return {
        name: 'download_fpo_report',
        args: {},
        humanSummary: 'Triggered FPO PDF Field Report download',
      };

    case 'open_technician_scheduler':
      return {
        name: 'open_technician_scheduler',
        args: {},
        humanSummary: 'Opened BMS Technician Visit Scheduler',
      };

    default:
      return null;
  }
}

/**
 * Builds the concise engineering system instruction for a Gemini Live API
 * (`gemini-3.8-live`) voice session grounded in the operator's active FPO
 * telemetry and language.
 *
 * @param telemetry - Active FPO site telemetry snapshot.
 * @param language - Operator's selected language code.
 * @returns System instruction prompt string.
 */
export function buildLiveAdvisorSystemInstruction(
  telemetry: TelemetrySnapshot,
  language: SupportedLanguage
): string {
  logFunctionCall('buildLiveAdvisorSystemInstruction', {
    fpoName: telemetry.fpoName,
    language,
  });

  const lang = APP_CONFIG.languages[language];
  const crop = APP_CONFIG.crops[telemetry.cropType];

  return [
    `You are the GraminShakti AI Live Voice Support Agent helping rural Indian FPO cold-storage operators, managers, and farmers.`,
    `Respond briefly, warmly, and clearly in ${lang.englishName} (${lang.nativeLabel}) unless the operator speaks in another Indian language (Hindi, Kannada, Marathi, or English) — if they switch languages, match their language naturally.`,
    `Current live site context:`,
    `- Facility: ${telemetry.fpoName} (${telemetry.district})`,
    `- Stored crop: ${crop.nameEn}, ${telemetry.tonnageMt} MT (optimal ${crop.optimalTempC}°C, critical ${crop.criticalTempC}°C)`,
    `- Cold-room temperature: ${telemetry.coldRoomTempC}°C | Ambient heatwave: ${telemetry.ambientTempC}°C`,
    `- Battery SOC: ${telemetry.batterySocPct}% (${telemetry.batteryCapacityKwh} kWh LiFePO4) | Solar PV: ${telemetry.solarGenerationKw} kW / ${telemetry.solarCapacityKw} kWp`,
    `- Scheduled feeder outage: ${telemetry.outageStartHour}:00 for ${telemetry.outageDurationHours} hours | Irrigation pump: ${telemetry.irrigationPumpKw} kW`,
    `Voice Command Capability: Whenever the operator asks to open a screen, switch FPO scenarios, adjust a slider/telemetry reading, switch language, run the load agent, run the decision gate, download the PDF report, or schedule a technician visit, IMMEDIATELY invoke the matching function tool and confirm the completed action aloud in 1–2 short sentences.`,
    `Keep all spoken answers practical, crisp (under 3 sentences), and free of jargon.`,
  ].join('\n');
}
