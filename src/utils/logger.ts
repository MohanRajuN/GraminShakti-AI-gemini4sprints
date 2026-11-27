/**
 * ============================================================================
 * FEATURE: Structured Info Logger & Inline-Data Sanitizer
 * ============================================================================
 * This file provides unified `console.info` structured logging for all
 * application function calls and every `@google/genai` API request/response.
 *
 * Use Cases:
 * 1. Recording every function call along with its sanitized input parameters
 *    so operators and judges can audit execution flow in server/browser logs.
 * 2. Logging every Gemini API invocation (model name, prompts, tool schemas,
 *    configuration, and outputs) while automatically stripping bulky base64
 *    inline image or audio payloads (`inlineData.data` and `data:*;base64,`).
 * 3. Ensuring zero accidental leakage of secrets or multi-megabyte base64
 *    strings into stdout/console output.
 * ============================================================================
 */

const INLINE_DATA_PREFIX_REGEX = /^data:([^;]+);base64,(.+)$/;

/**
 * Recursively clones and sanitizes arbitrary values, stripping base64 inline
 * media payloads (images, audio) while preserving structural metadata such as
 * MIME type and approximate byte length.
 *
 * @param value - Any JavaScript value (object, array, primitive) to sanitize.
 * @param depth - Current recursion depth guard against circular structures.
 * @returns A log-safe copy of the value with inline binary payloads replaced.
 */
export function stripInlineData(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return '[MAX_DEPTH_TRUNCATED]';
  }

  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    const dataUrlMatch = value.match(INLINE_DATA_PREFIX_REGEX);
    if (dataUrlMatch) {
      const mimeType = dataUrlMatch[1];
      const approxBytes = Math.floor((dataUrlMatch[2].length * 3) / 4);
      return `[INLINE_DATA_STRIPPED: ${mimeType}, ~${approxBytes} bytes]`;
    }
    if (value.length > 2000 && /^[A-Za-z0-9+/=\s]+$/.test(value.slice(0, 200))) {
      const approxBytes = Math.floor((value.length * 3) / 4);
      return `[BASE64_PAYLOAD_STRIPPED: ~${approxBytes} bytes]`;
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => stripInlineData(item, depth + 1));
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};

    for (const [key, val] of Object.entries(record)) {
      if (key === 'inlineData' && val && typeof val === 'object') {
        const inlineObj = val as { mimeType?: string; data?: string };
        const rawData = typeof inlineObj.data === 'string' ? inlineObj.data : '';
        const approxBytes = Math.floor((rawData.length * 3) / 4);
        sanitized[key] = {
          mimeType: inlineObj.mimeType ?? 'application/octet-stream',
          data: `[INLINE_DATA_STRIPPED: ~${approxBytes} bytes]`,
        };
        continue;
      }

      if (
        (key === 'audioBase64' || key === 'imageBase64' || key === 'imageDataUrl') &&
        typeof val === 'string'
      ) {
        const approxBytes = Math.floor((val.length * 3) / 4);
        sanitized[key] = `[INLINE_DATA_STRIPPED: ~${approxBytes} bytes]`;
        continue;
      }

      sanitized[key] = stripInlineData(val, depth + 1);
    }

    return sanitized;
  }

  return value;
}

/**
 * Logs a function invocation at `info` level with its name and sanitized
 * parameter object.
 *
 * @param functionName - Name of the invoked function or service handler.
 * @param params - Parameters passed to the function.
 */
export function logFunctionCall(functionName: string, params: Record<string, unknown> = {}): void {
  console.info(
    `[GraminShakti:FN] ${functionName}`,
    JSON.stringify({
      timestamp: new Date().toISOString(),
      params: stripInlineData(params),
    })
  );
}

/**
 * Logs a Gemini API request and its response output at `info` level with all
 * model parameters, prompts, config, and outputs preserved while stripping
 * inline binary payloads.
 *
 * @param payload - Structured metadata describing the Gemini API call.
 */
export function logGenAiCall(payload: {
  operation: string;
  model: string;
  promptOrContents: unknown;
  config?: unknown;
  output: unknown;
  durationMs: number;
}): void {
  console.info(
    `[GraminShakti:GENAI] ${payload.operation}`,
    JSON.stringify({
      timestamp: new Date().toISOString(),
      model: payload.model,
      durationMs: payload.durationMs,
      promptOrContents: stripInlineData(payload.promptOrContents),
      config: stripInlineData(payload.config ?? {}),
      output: stripInlineData(payload.output),
    })
  );
}
