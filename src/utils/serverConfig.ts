/**
 * ============================================================================
 * FEATURE: Server Runtime Port, Host & HMR Configuration Resolver
 * ============================================================================
 * Pure, deterministic configuration helper for `server.ts` that resolves the
 * listening port, bind host, production mode, and HMR behavior across:
 *   1. AI Studio Build preview containers (where Nginx reverse-proxies on
 *      `NGINX_PORT=8080` to `DEFAULT_APP_PORT=3000`, and `npm run dev` may
 *      receive `--port 3000 --host 0.0.0.0` CLI flags or inherit `PORT=8080`).
 *   2. Google Cloud Run production deployments (`NODE_ENV=production`, where
 *      the Node server binds directly to `process.env.PORT`, typically `8080`).
 *   3. Local developer workstations (`npm run dev` on port `3000`).
 *
 * Use Cases:
 * 1. Preventing `EADDRINUSE: 0.0.0.0:8080` startup crashes when `PORT=8080`
 *    is inherited alongside `NGINX_PORT=8080` in development containers.
 * 2. Honoring explicit `--port` / `--host` CLI arguments passed by dev runners.
 * 3. Determining whether Vite HMR/WebSocket servers should be disabled when
 *    `DISABLE_HMR=true` so no orphan port (`24678`) is opened.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type { SupportedLanguage } from '../types/graminshakti.ts';
import { logFunctionCall } from './logger.ts';

export interface ServerRuntimeConfig {
  port: number;
  host: string;
  isProduction: boolean;
  hmrDisabled: boolean;
}

/**
 * Parses a positive TCP port integer (`1..65535`) from an unknown string,
 * returning `null` when absent or out of range.
 *
 * @param raw - Candidate port string.
 * @returns Validated port number or `null`.
 */
export function parseValidPort(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    return null;
  }
  return parsed;
}

/**
 * Extracts a CLI flag value such as `--port 3000` or `--port=3000` from an
 * `argv` array.
 *
 * @param argv - Process argument vector (e.g., `process.argv.slice(2)`).
 * @param flagName - Flag name including leading dashes (e.g., `'--port'`).
 * @returns Matched flag value string or `undefined`.
 */
export function readCliFlag(
  argv: readonly string[],
  flagName: string
): string | undefined {
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === flagName && i + 1 < argv.length) {
      return argv[i + 1];
    }
    if (token.startsWith(`${flagName}=`)) {
      return token.slice(flagName.length + 1);
    }
  }
  return undefined;
}

/**
 * Resolves the effective server runtime configuration from CLI arguments and
 * environment variables, guarding against Nginx reverse-proxy port collisions
 * in development containers while preserving standard `PORT` binding in
 * production Cloud Run deployments.
 *
 * @param argv - CLI arguments (`process.argv.slice(2)`).
 * @param env - Environment dictionary (`process.env`).
 * @returns Validated `ServerRuntimeConfig` object.
 */
export function resolveServerRuntimeConfig(
  argv: readonly string[] = process.argv.slice(2),
  env: Record<string, string | undefined> = process.env
): ServerRuntimeConfig {
  const isProduction = env.NODE_ENV === 'production';
  const hmrDisabled = env.DISABLE_HMR === 'true';

  const cliPort = parseValidPort(readCliFlag(argv, '--port'));
  const envPort = parseValidPort(env.PORT);
  const nginxPort = parseValidPort(env.NGINX_PORT);
  const defaultAppPort =
    parseValidPort(env.DEFAULT_APP_PORT) ?? APP_CONFIG.server.defaultPort;

  let port: number;
  if (cliPort !== null) {
    port = cliPort;
  } else if (isProduction) {
    port = envPort ?? defaultAppPort;
  } else if (envPort !== null && nginxPort !== null && envPort === nginxPort) {
    // In container dev mode, Nginx already listens on NGINX_PORT (8080) and
    // proxies traffic to DEFAULT_APP_PORT (3000). Avoid EADDRINUSE on 8080.
    port = defaultAppPort;
  } else {
    port = envPort ?? defaultAppPort;
  }

  const cliHost = readCliFlag(argv, '--host')?.trim();
  const host =
    cliHost && cliHost.length > 0 ? cliHost : APP_CONFIG.server.defaultHost;

  const resolved: ServerRuntimeConfig = {
    port,
    host,
    isProduction,
    hmrDisabled,
  };

  logFunctionCall('resolveServerRuntimeConfig', {
    port: resolved.port,
    host: resolved.host,
    isProduction: resolved.isProduction,
    hmrDisabled: resolved.hmrDisabled,
  });

  return resolved;
}

/**
 * Validates that a language code belongs to the supported vernacular catalog.
 *
 * @param value - Incoming language code string from request body.
 * @returns Validated `SupportedLanguage` value (defaults to `'en'`).
 */
export function sanitizeSupportedLanguage(value: unknown): SupportedLanguage {
  if (value === 'en' || value === 'hi' || value === 'kn' || value === 'mr') {
    return value;
  }
  return 'en';
}

/**
 * Checks whether a server-side `GEMINI_API_KEY` value is present and not a
 * known placeholder string.
 *
 * @param rawKey - Candidate key value from `process.env.GEMINI_API_KEY`.
 * @returns `true` if a non-empty, non-placeholder key is present.
 */
export function isGeminiKeyConfigured(rawKey: string | undefined): boolean {
  if (!rawKey) return false;
  const trimmed = rawKey.trim();
  if (!trimmed) return false;
  return (
    trimmed !== 'MY_GEMINI_API_KEY' &&
    trimmed !== 'YOUR_GEMINI_API_KEY' &&
    trimmed !== 'REPLACE_WITH_GEMINI_API_KEY'
  );
}

