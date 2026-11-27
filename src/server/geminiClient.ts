/**
 * ============================================================================
 * FEATURE: Server-Side Google GenAI SDK Client & Audited Invocation Wrapper
 * ============================================================================
 * This module initializes the singleton `@google/genai` client on the server
 * using `process.env.GEMINI_API_KEY` and the required `aistudio-build`
 * User-Agent telemetry header. It also wraps `ai.models.generateContent` to
 * enforce consistent retry handling, latency measurement, and `console.info`
 * logging of every model call with inline binary payloads stripped.
 *
 * Use Cases:
 * 1. Providing a single server-side GenAI client shared by vision extraction,
 *    the multi-step load orchestrator agent, telemetry triage, transcription,
 *    and vernacular TTS synthesis.
 * 2. Logging every GenAI invocation (model, contents, config, output, latency)
 *    at info level while stripping base64 inline image/audio data.
 * 3. Extracting clean JSON objects from model text outputs and translating
 *    upstream Gemini API errors into actionable HTTP error messages.
 * ============================================================================
 */

import {
  type GenerateContentParameters,
  type GenerateContentResponse,
  GoogleGenAI,
} from '@google/genai';
import { APP_CONFIG } from '../config/appConfig.ts';
import { logFunctionCall, logGenAiCall } from '../utils/logger.ts';
import { isGeminiKeyConfigured } from '../utils/serverConfig.ts';

const cachedClients: Partial<Record<string, GoogleGenAI>> = {};

/**
 * Returns the lazily initialized server-side GoogleGenAI SDK instance for the
 * requested API version (`v1` by default, `v1beta` for preview speech features).
 * Throws a clear error if `GEMINI_API_KEY` is missing in server environment.
 *
 * @param apiVersion - Optional Gemini API version (`v1` or `v1beta`).
 * @returns Configured GoogleGenAI client instance.
 */
export function getGeminiClient(apiVersion?: 'v1' | 'v1beta'): GoogleGenAI {
  const cacheKey = apiVersion ?? 'default';
  logFunctionCall('getGeminiClient', {
    apiVersion: cacheKey,
    hasCachedClient: Boolean(cachedClients[cacheKey]),
  });

  const rawKey = process.env.GEMINI_API_KEY;
  if (!isGeminiKeyConfigured(rawKey)) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please check the Settings > Secrets panel.'
    );
  }
  const apiKey = rawKey!.trim();

  if (!cachedClients[cacheKey]) {
    cachedClients[cacheKey] = new GoogleGenAI({
      apiKey,
      ...(apiVersion ? { apiVersion } : {}),
      httpOptions: {
        headers: {
          'User-Agent': APP_CONFIG.server.userAgent,
        },
      },
    });
  }

  return cachedClients[cacheKey]!;
}

/**
 * Invokes `ai.models.generateContent` with exponential backoff retry on
 * transient 5xx/network errors and logs full call parameters and outputs
 * (with inline base64 data stripped) via `logGenAiCall`.
 *
 * @param operation - Descriptive name of the application workflow calling Gemini.
 * @param params - Standard `@google/genai` GenerateContentParameters payload.
 * @param options - Optional API version override (`v1beta` for TTS speechConfig).
 * @returns Both the raw GenerateContentResponse and measured duration in milliseconds.
 */
export async function invokeGeminiWithLogging(
  operation: string,
  params: GenerateContentParameters,
  options?: { apiVersion?: 'v1' | 'v1beta' }
): Promise<{ response: GenerateContentResponse; durationMs: number }> {
  logFunctionCall('invokeGeminiWithLogging', {
    operation,
    model: params.model,
    apiVersion: options?.apiVersion ?? 'default',
  });

  const ai = getGeminiClient(options?.apiVersion);
  const startedAt = Date.now();
  let lastError: unknown;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await ai.models.generateContent(params);
      const durationMs = Date.now() - startedAt;

      logGenAiCall({
        operation,
        model: params.model,
        promptOrContents: params.contents,
        config: params.config,
        output: {
          text: response.text,
          functionCalls: response.functionCalls,
          candidatesCount: response.candidates?.length ?? 0,
          finishReason: response.candidates?.[0]?.finishReason,
          hasInlineAudio: Boolean(
            response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data
          ),
          usageMetadata: response.usageMetadata,
        },
        durationMs,
      });

      return { response, durationMs };
    } catch (error) {
      lastError = error;
      const errMsg = error instanceof Error ? error.message : String(error);
      const isTransient =
        errMsg.includes('503') ||
        errMsg.includes('500') ||
        errMsg.includes('UNAVAILABLE') ||
        errMsg.includes('fetch failed');
      if (attempt < 2 && isTransient) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        continue;
      }
      break;
    }
  }

  const durationMs = Date.now() - startedAt;
  logGenAiCall({
    operation: `${operation}:ERROR`,
    model: params.model,
    promptOrContents: params.contents,
    config: params.config,
    output: {
      error: lastError instanceof Error ? lastError.message : String(lastError),
    },
    durationMs,
  });

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/**
 * Strips optional markdown code fences and parses a JSON payload returned by
 * Gemini into a typed object.
 *
 * @param rawText - Raw string from `response.text`.
 * @returns Parsed JavaScript value.
 */
export function parseGeminiJson<T>(rawText: string | undefined): T {
  logFunctionCall('parseGeminiJson', { rawLength: rawText?.length ?? 0 });
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    throw new Error('Gemini returned an empty response where JSON was expected.');
  }

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error(`Unable to parse Gemini JSON output: ${cleaned.slice(0, 180)}`);
  }
}

/**
 * Formats an error thrown during a Gemini API call into a safe, user-readable
 * status code and message without exposing secrets.
 *
 * @param error - Unknown error caught in an Express route handler.
 * @returns HTTP status code and descriptive error message.
 */
export function formatGeminiApiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 400,
      message:
        'GEMINI_API_KEY is not configured on the server. Please add your Gemini API key in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('GEMINI_API_KEY')) {
    return {
      status: 400,
      message:
        'Gemini API authorization failed. Please verify the API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota limit reached temporarily. Please wait a moment and try again.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: `Configured Gemini model was not found: ${raw}`,
    };
  }
  return {
    status: 500,
    message: raw || 'Unexpected error while calling Gemini API.',
  };
}
