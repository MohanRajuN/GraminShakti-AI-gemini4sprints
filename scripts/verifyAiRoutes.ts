/**
 * ============================================================================
 * FEATURE: End-to-End AI Route & Live WebSocket Verification Harness
 * ============================================================================
 * Verifies `/api/health`, `/api/maps/config`, input-validation guards, all 9
 * REST AI routes, and the `/api/live/advisor` WebSocket bridge against the
 * running Express server (and reverse proxy).
 *
 * When `geminiKeyConfigured` is `false`, asserts every AI route returns a
 * clean JSON HTTP 400 error (never HTML 403) directing to Settings > Secrets.
 * When `geminiKeyConfigured` is `true`, exercises live Gemini execution across
 * every endpoint and prints latency + pass/fail status.
 * ============================================================================
 */

import { WebSocket } from 'ws';
import { APP_CONFIG } from '../src/config/appConfig';

const BASE_URL = process.env.VERIFY_BASE_URL || 'http://127.0.0.1:8080';
const WS_URL = BASE_URL.replace(/^http/, 'ws') + APP_CONFIG.liveAdvisor.wsPath;

interface RouteCheckResult {
  route: string;
  status: 'PASS' | 'FAIL';
  httpStatus?: number;
  detail: string;
  durationMs: number;
}

const SAMPLE_TELEMETRY = APP_CONFIG.fpoPresets[0].telemetry;

// Minimal valid 1-second 8kHz mono PCM silence wrapped in a 44-byte WAV header
function createSilentWavDataUrl(): string {
  const sampleRate = 8000;
  const numSamples = 4000;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  return `data:audio/wav;base64,${buffer.toString('base64')}`;
}

async function postRoute(
  path: string,
  body: Record<string, unknown>
): Promise<{ status: number; json: Record<string, unknown>; text: string; durationMs: number }> {
  const started = Date.now();
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = {};
  }
  return { status: res.status, json, text, durationMs: Date.now() - started };
}

function testLiveWebSocket(expectReady: boolean): Promise<RouteCheckResult> {
  const started = Date.now();
  return new Promise((resolve) => {
    const ws = new WebSocket(WS_URL);
    const timeout = setTimeout(() => {
      ws.terminate();
      resolve({
        route: `WS ${APP_CONFIG.liveAdvisor.wsPath}`,
        status: 'FAIL',
        detail: 'Timed out waiting for Live WebSocket response.',
        durationMs: Date.now() - started,
      });
    }, 10000);

    ws.on('open', () => {
      ws.send(
        JSON.stringify({
          type: 'start',
          telemetry: SAMPLE_TELEMETRY,
          language: 'en',
        })
      );
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown> = {};
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }
      if (msg.type === 'ready' || msg.type === 'error') {
        clearTimeout(timeout);
        ws.close();
        if (expectReady && msg.type === 'ready') {
          resolve({
            route: `WS ${APP_CONFIG.liveAdvisor.wsPath}`,
            status: 'PASS',
            detail: `Live session ready (model=${String(msg.model)})`,
            durationMs: Date.now() - started,
          });
        } else if (!expectReady && msg.type === 'error') {
          resolve({
            route: `WS ${APP_CONFIG.liveAdvisor.wsPath}`,
            status: 'PASS',
            detail: `Clean missing-key WS error: ${String(msg.message)}`,
            durationMs: Date.now() - started,
          });
        } else {
          resolve({
            route: `WS ${APP_CONFIG.liveAdvisor.wsPath}`,
            status: 'FAIL',
            detail: `Unexpected WS frame (${String(msg.type)}): ${String(msg.message ?? '')}`,
            durationMs: Date.now() - started,
          });
        }
      }
    });

    ws.on('error', (err) => {
      clearTimeout(timeout);
      resolve({
        route: `WS ${APP_CONFIG.liveAdvisor.wsPath}`,
        status: 'FAIL',
        detail: `WebSocket error: ${err.message}`,
        durationMs: Date.now() - started,
      });
    });
  });
}

async function main(): Promise<void> {
  const results: RouteCheckResult[] = [];

  // 1. Health & Maps Config
  const healthStart = Date.now();
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthJson = (await healthRes.json()) as {
    status?: string;
    geminiKeyConfigured?: boolean;
  };
  const keyConfigured = Boolean(healthJson.geminiKeyConfigured);
  results.push({
    route: 'GET /api/health',
    status: healthRes.ok && healthJson.status === 'ok' ? 'PASS' : 'FAIL',
    httpStatus: healthRes.status,
    detail: `geminiKeyConfigured=${keyConfigured}`,
    durationMs: Date.now() - healthStart,
  });

  const mapsStart = Date.now();
  const mapsRes = await fetch(`${BASE_URL}/api/maps/config`);
  const mapsJson = (await mapsRes.json()) as { configured?: boolean };
  results.push({
    route: 'GET /api/maps/config',
    status: mapsRes.ok ? 'PASS' : 'FAIL',
    httpStatus: mapsRes.status,
    detail: `mapsConfigured=${Boolean(mapsJson.configured)}`,
    durationMs: Date.now() - mapsStart,
  });

  // 2. Verify all 9 REST AI routes
  const restChecks: Array<{
    route: string;
    body: Record<string, unknown>;
    validateSuccess: (json: Record<string, unknown>) => boolean;
  }> = [
    {
      route: '/api/decisions/gate',
      body: { telemetry: SAMPLE_TELEMETRY },
      validateSuccess: (j) => Boolean(j.dispatchRoute && j.modelUsed),
    },
    {
      route: '/api/telemetry/triage',
      body: { telemetry: SAMPLE_TELEMETRY, language: 'en' },
      validateSuccess: (j) => Boolean(j.severity && j.recommendedAction),
    },
    {
      route: '/api/intake/extract',
      body: {
        operatorNote: 'Battery 52%, cold room 11C, 6 MT tomatoes, outage at 14:00 for 3 hours.',
        preferredLanguage: 'en',
      },
      validateSuccess: (j) => Boolean(j.extracted && j.modelUsed),
    },
    {
      route: '/api/intake/transcribe',
      body: {
        audioDataUrl: createSilentWavDataUrl(),
        preferredLanguage: 'en',
      },
      validateSuccess: (j) => typeof j.transcript === 'string' && Boolean(j.modelUsed),
    },
    {
      route: '/api/dispatch/audio',
      body: {
        script: 'Pre-cool cold room to 6.5 degrees before the 2 PM feeder cut.',
        language: 'en',
      },
      validateSuccess: (j) => typeof j.audioBase64 === 'string' && j.audioBase64.length > 0,
    },
    {
      route: '/api/grounding/advisory',
      body: { telemetry: SAMPLE_TELEMETRY, language: 'en' },
      validateSuccess: (j) => typeof j.summaryText === 'string' && j.summaryText.length > 0,
    },
    {
      route: '/api/report/shelf-life-suggestions',
      body: { telemetry: SAMPLE_TELEMETRY, language: 'en' },
      validateSuccess: (j) => Array.isArray(j.suggestions) && j.suggestions.length > 0,
    },
    {
      route: '/api/chat',
      body: {
        message: 'Summarize the key action for this FPO.',
        history: [],
        telemetry: SAMPLE_TELEMETRY,
        language: 'en',
        modelChoice: 'gemini-3.1-flash-lite',
        useSearchGrounding: false,
      },
      validateSuccess: (j) => typeof j.reply === 'string' && j.reply.length > 0,
    },
    {
      route: '/api/orchestrate',
      body: { telemetry: SAMPLE_TELEMETRY, language: 'en' },
      validateSuccess: (j) =>
        Array.isArray(j.dispatchCards) &&
        j.dispatchCards.length > 0 &&
        Array.isArray(j.reasoningTrace),
    },
  ];

  for (const check of restChecks) {
    const res = await postRoute(check.route, check.body);
    if (keyConfigured) {
      const ok = res.status === 200 && check.validateSuccess(res.json);
      results.push({
        route: `POST ${check.route}`,
        status: ok ? 'PASS' : 'FAIL',
        httpStatus: res.status,
        detail: ok
          ? `OK (${String(res.json.modelUsed ?? 'verified')})`
          : String(res.json.error || res.text.slice(0, 140)),
        durationMs: res.durationMs,
      });
    } else {
      const hasJsonError =
        res.status === 400 &&
        typeof res.json.error === 'string' &&
        res.json.error.includes('Settings > Secrets');
      results.push({
        route: `POST ${check.route}`,
        status: hasJsonError ? 'PASS' : 'FAIL',
        httpStatus: res.status,
        detail: hasJsonError
          ? `Clean JSON 400: ${res.json.error}`
          : `Expected JSON 400 with Settings > Secrets hint, got HTTP ${res.status}: ${res.text.slice(0, 120)}`,
        durationMs: res.durationMs,
      });
    }
  }

  // 3. Verify Live WebSocket Bridge
  results.push(await testLiveWebSocket(keyConfigured));

  console.log(`\n=== GraminShakti AI Route Verification (${BASE_URL}) ===`);
  for (const item of results) {
    console.log(
      `[${item.status}] ${item.route} (${item.durationMs}ms${item.httpStatus ? `, HTTP ${item.httpStatus}` : ''}) -> ${item.detail}`
    );
  }

  const failed = results.filter((r) => r.status === 'FAIL');
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Route verification failed:', err);
  process.exit(1);
});
