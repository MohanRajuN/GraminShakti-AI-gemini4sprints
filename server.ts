/**
 * ============================================================================
 * FEATURE: Full-Stack Express + Vite Middleware Server (`server.ts`)
 * ============================================================================
 * Serves both the React SPA frontend (via Vite dev middleware in development
 * or pre-built `dist/` assets in production) and the secure server-side
 * `/api/*` endpoints that execute all `@google/genai` calls using
 * `process.env.GEMINI_API_KEY`.
 *
 * Startup Architecture:
 * - Binds `httpServer.listen(port, host)` immediately (within ~150ms) with
 *   automatic `EADDRINUSE` retry across rapid restarts and reverse-proxy
 *   `NGINX_PORT` collision protection (`resolveServerRuntimeConfig`).
 * - Lazily initializes `@google/genai` route modules, the Live API WebSocket
 *   bridge (`/api/live/advisor`), and Vite dev middleware in parallel right
 *   after binding the socket, holding any early HTTP requests on async
 *   readiness promises so cold container wake-ups never fail readiness probes.
 *
 * Use Cases:
 * 1. Running locally on port 3000 inside AI Studio Build (`npm run dev`).
 * 2. Deploying directly to Google Cloud Run (`npm run build && npm start`) as
 *    a publicly accessible HTTPS endpoint for live hackathon judging.
 * 3. Exposing clean, audited JSON API routes for multimodal intake extraction,
 *    voice transcription, multi-step load orchestration, fast telemetry
 *    triage, calibrated decision gates, search grounding, and WAV TTS.
 * ============================================================================
 */

import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_CONFIG } from './src/config/appConfig.ts';
import type {
  ChatModelChoice,
  CropId,
  DecisionGateResult,
  GroundedAdvisoryResult,
  LoadScheduleResult,
  TelemetrySnapshot,
} from './src/types/graminshakti.ts';
import { logFunctionCall } from './src/utils/logger.ts';
import {
  isGeminiKeyConfigured,
  resolveServerRuntimeConfig,
  sanitizeSupportedLanguage,
} from './src/utils/serverConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface BackendServicesBundle {
  runFpoAdvisorChatTurn: typeof import('./src/server/chatService.ts').runFpoAdvisorChatTurn;
  runCalibratedDecisionGate: typeof import('./src/server/decisionGateService.ts').runCalibratedDecisionGate;
  formatGeminiApiError: typeof import('./src/server/geminiClient.ts').formatGeminiApiError;
  attachLiveAdvisorWebSocketServer: typeof import('./src/server/liveAdvisorService.ts').attachLiveAdvisorWebSocketServer;
  extractTelemetryFromIntake: typeof import('./src/server/intakeService.ts').extractTelemetryFromIntake;
  transcribeOperatorVoice: typeof import('./src/server/intakeService.ts').transcribeOperatorVoice;
  runLoadOrchestratorAgent: typeof import('./src/server/orchestratorAgent.ts').runLoadOrchestratorAgent;
  fetchGroundedMandiAdvisory: typeof import('./src/server/searchGroundingService.ts').fetchGroundedMandiAdvisory;
  generateShelfLifeAiSuggestions: typeof import('./src/server/shelfLifeReportService.ts').generateShelfLifeAiSuggestions;
  synthesizeVernacularBriefing: typeof import('./src/server/triageAndAudioService.ts').synthesizeVernacularBriefing;
  triageTelemetryUpdate: typeof import('./src/server/triageAndAudioService.ts').triageTelemetryUpdate;
}

let cachedServicesPromise: Promise<BackendServicesBundle> | null = null;

/**
 * Lazily loads all server-side `@google/genai` service modules once so initial
 * TCP port binding (`httpServer.listen`) is never delayed by heavy SDK imports.
 *
 * @returns Singleton promise resolving to all backend service functions.
 */
function loadBackendServices(): Promise<BackendServicesBundle> {
  if (!cachedServicesPromise) {
    logFunctionCall('loadBackendServices.start', {});
    cachedServicesPromise = Promise.all([
      import('./src/server/chatService.ts'),
      import('./src/server/decisionGateService.ts'),
      import('./src/server/geminiClient.ts'),
      import('./src/server/liveAdvisorService.ts'),
      import('./src/server/intakeService.ts'),
      import('./src/server/orchestratorAgent.ts'),
      import('./src/server/searchGroundingService.ts'),
      import('./src/server/shelfLifeReportService.ts'),
      import('./src/server/triageAndAudioService.ts'),
    ]).then(
      ([
        chatMod,
        decisionMod,
        geminiMod,
        liveMod,
        intakeMod,
        orchestratorMod,
        groundingMod,
        shelfLifeMod,
        triageAudioMod,
      ]) => {
        logFunctionCall('loadBackendServices.ready', {});
        return {
          runFpoAdvisorChatTurn: chatMod.runFpoAdvisorChatTurn,
          runCalibratedDecisionGate: decisionMod.runCalibratedDecisionGate,
          formatGeminiApiError: geminiMod.formatGeminiApiError,
          attachLiveAdvisorWebSocketServer:
            liveMod.attachLiveAdvisorWebSocketServer,
          extractTelemetryFromIntake: intakeMod.extractTelemetryFromIntake,
          transcribeOperatorVoice: intakeMod.transcribeOperatorVoice,
          runLoadOrchestratorAgent: orchestratorMod.runLoadOrchestratorAgent,
          fetchGroundedMandiAdvisory: groundingMod.fetchGroundedMandiAdvisory,
          generateShelfLifeAiSuggestions:
            shelfLifeMod.generateShelfLifeAiSuggestions,
          synthesizeVernacularBriefing:
            triageAudioMod.synthesizeVernacularBriefing,
          triageTelemetryUpdate: triageAudioMod.triageTelemetryUpdate,
        };
      }
    );
  }
  return cachedServicesPromise;
}

/**
 * Binds `httpServer` to `host:port`, retrying briefly on `EADDRINUSE` in case
 * a prior dev-server process is still releasing its socket during a restart.
 *
 * @param server - Node HTTP server instance.
 * @param port - Target TCP port.
 * @param host - Target bind host (`0.0.0.0`).
 * @returns Promise resolving once the server is actively listening.
 */
async function listenWithRetry(
  server: http.Server,
  port: number,
  host: string
): Promise<void> {
  const maxAttempts = APP_CONFIG.server.listenRetryAttempts;
  const retryDelayMs = APP_CONFIG.server.listenRetryDelayMs;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await new Promise<void>((resolve, reject) => {
        const onError = (err: NodeJS.ErrnoException) => {
          server.off('listening', onListening);
          reject(err);
        };
        const onListening = () => {
          server.off('error', onError);
          resolve();
        };
        server.once('error', onError);
        server.once('listening', onListening);
        server.listen(port, host);
      });
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'EADDRINUSE' && attempt < maxAttempts) {
        console.warn(
          `[GraminShakti:SERVER] Port ${port} busy (attempt ${attempt}/${maxAttempts}), retrying in ${retryDelayMs}ms...`
        );
        await new Promise((r) => setTimeout(r, retryDelayMs));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Creates, binds, and configures the Express + HTTP/WebSocket server with
 * immediate port readiness and non-blocking Vite/Gemini initialization.
 *
 * @returns Promise resolving once the HTTP socket is listening.
 */
async function startServer(): Promise<void> {
  const runtime = resolveServerRuntimeConfig();

  logFunctionCall('startServer', {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: runtime.port,
    host: runtime.host,
    isProduction: runtime.isProduction,
    hmrDisabled: runtime.hmrDisabled,
  });

  const app = express();
  app.use(express.json({ limit: APP_CONFIG.server.jsonBodyLimit }));

  app.get('/api/health', (_req: Request, res: Response) => {
    logFunctionCall('GET /api/health', {});
    res.json({
      status: 'ok',
      app: APP_CONFIG.appName,
      models: APP_CONFIG.models,
      geminiKeyConfigured: isGeminiKeyConfigured(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/maps/config', (_req: Request, res: Response) => {
    logFunctionCall('GET /api/maps/config', {});
    const rawKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    const apiKey = rawKey === 'MY_GOOGLE_MAPS_API_KEY' ? '' : rawKey;
    res.json({
      apiKey,
      configured: Boolean(apiKey),
      region: APP_CONFIG.maps.region,
      language: APP_CONFIG.maps.language,
      mapId: APP_CONFIG.maps.defaultMapId,
    });
  });

  app.post('/api/intake/extract', async (req: Request, res: Response) => {
    logFunctionCall('POST /api/intake/extract', {
      hasImage: Boolean(req.body?.imageDataUrl),
      noteLength:
        typeof req.body?.operatorNote === 'string'
          ? req.body.operatorNote.length
          : 0,
    });
    const services = await loadBackendServices();
    try {
      const result = await services.extractTelemetryFromIntake({
        imageDataUrl:
          typeof req.body?.imageDataUrl === 'string'
            ? req.body.imageDataUrl
            : undefined,
        operatorNote:
          typeof req.body?.operatorNote === 'string'
            ? req.body.operatorNote
            : undefined,
        preferredLanguage:
          typeof req.body?.preferredLanguage === 'string'
            ? req.body.preferredLanguage
            : undefined,
      });
      res.json(result);
    } catch (error) {
      const formatted = services.formatGeminiApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/intake/transcribe', async (req: Request, res: Response) => {
    logFunctionCall('POST /api/intake/transcribe', {
      hasAudio: Boolean(req.body?.audioDataUrl),
      preferredLanguage: req.body?.preferredLanguage,
    });
    const services = await loadBackendServices();
    try {
      const audioDataUrl =
        typeof req.body?.audioDataUrl === 'string' ? req.body.audioDataUrl : '';
      const result = await services.transcribeOperatorVoice({
        audioDataUrl,
        preferredLanguage:
          typeof req.body?.preferredLanguage === 'string'
            ? req.body.preferredLanguage
            : undefined,
      });
      res.json(result);
    } catch (error) {
      const formatted = services.formatGeminiApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/orchestrate', async (req: Request, res: Response) => {
    const telemetry = req.body?.telemetry as TelemetrySnapshot | undefined;
    const language = sanitizeSupportedLanguage(req.body?.language);

    logFunctionCall('POST /api/orchestrate', {
      fpoName: telemetry?.fpoName,
      cropType: telemetry?.cropType,
      batterySocPct: telemetry?.batterySocPct,
      language,
    });

    if (!telemetry || typeof telemetry.batterySocPct !== 'number') {
      res.status(400).json({ error: 'Valid telemetry snapshot is required.' });
      return;
    }

    const services = await loadBackendServices();
    try {
      const result = await services.runLoadOrchestratorAgent({
        telemetry,
        language,
      });
      res.json(result);
    } catch (error) {
      const formatted = services.formatGeminiApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/telemetry/triage', async (req: Request, res: Response) => {
    const telemetry = req.body?.telemetry as TelemetrySnapshot | undefined;
    const language = sanitizeSupportedLanguage(req.body?.language);

    logFunctionCall('POST /api/telemetry/triage', {
      fpoName: telemetry?.fpoName,
      batterySocPct: telemetry?.batterySocPct,
      language,
    });

    if (!telemetry || typeof telemetry.batterySocPct !== 'number') {
      res.status(400).json({ error: 'Valid telemetry snapshot is required.' });
      return;
    }

    const services = await loadBackendServices();
    try {
      const result = await services.triageTelemetryUpdate(telemetry, language);
      res.json(result);
    } catch (error) {
      const formatted = services.formatGeminiApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/decisions/gate', async (req: Request, res: Response) => {
    const telemetry = req.body?.telemetry as TelemetrySnapshot | undefined;
    const imageDataUrl =
      typeof req.body?.imageDataUrl === 'string'
        ? req.body.imageDataUrl
        : undefined;

    logFunctionCall('POST /api/decisions/gate', {
      fpoName: telemetry?.fpoName,
      batterySocPct: telemetry?.batterySocPct,
      hasImage: Boolean(imageDataUrl),
    });

    if (!telemetry || typeof telemetry.batterySocPct !== 'number') {
      res.status(400).json({ error: 'Valid telemetry snapshot is required.' });
      return;
    }

    const services = await loadBackendServices();
    try {
      const result = await services.runCalibratedDecisionGate({
        telemetry,
        imageDataUrl,
      });
      res.json(result);
    } catch (error) {
      const formatted = services.formatGeminiApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/dispatch/audio', async (req: Request, res: Response) => {
    const script = typeof req.body?.script === 'string' ? req.body.script : '';
    const language = sanitizeSupportedLanguage(req.body?.language);

    logFunctionCall('POST /api/dispatch/audio', {
      language,
      scriptLength: script.length,
    });

    if (!script.trim()) {
      res.status(400).json({ error: 'Briefing script text is required.' });
      return;
    }

    const services = await loadBackendServices();
    try {
      const result = await services.synthesizeVernacularBriefing(
        script,
        language
      );
      res.json(result);
    } catch (error) {
      const formatted = services.formatGeminiApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/grounding/advisory', async (req: Request, res: Response) => {
    const telemetry = req.body?.telemetry as TelemetrySnapshot | undefined;
    const language = sanitizeSupportedLanguage(req.body?.language);

    logFunctionCall('POST /api/grounding/advisory', {
      fpoName: telemetry?.fpoName,
      district: telemetry?.district,
      cropType: telemetry?.cropType,
      language,
    });

    if (!telemetry || typeof telemetry.batterySocPct !== 'number') {
      res.status(400).json({ error: 'Valid telemetry snapshot is required.' });
      return;
    }

    const services = await loadBackendServices();
    try {
      const result = await services.fetchGroundedMandiAdvisory(
        telemetry,
        language
      );
      res.json(result);
    } catch (error) {
      const formatted = services.formatGeminiApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post(
    '/api/report/shelf-life-suggestions',
    async (req: Request, res: Response) => {
      const telemetry = req.body?.telemetry as TelemetrySnapshot | undefined;
      const language = sanitizeSupportedLanguage(req.body?.language);
      const groundedAdvisory =
        (req.body?.groundedAdvisory as
          | GroundedAdvisoryResult
          | null
          | undefined) ?? null;

      logFunctionCall('POST /api/report/shelf-life-suggestions', {
        fpoName: telemetry?.fpoName,
        cropType: telemetry?.cropType,
        coldRoomTempC: telemetry?.coldRoomTempC,
        batterySocPct: telemetry?.batterySocPct,
        language,
        hasGroundedAdvisory: Boolean(groundedAdvisory),
      });

      const validCropIds = Object.keys(APP_CONFIG.crops) as CropId[];
      if (
        !telemetry ||
        typeof telemetry.batterySocPct !== 'number' ||
        !Number.isFinite(telemetry.batterySocPct) ||
        typeof telemetry.coldRoomTempC !== 'number' ||
        !Number.isFinite(telemetry.coldRoomTempC) ||
        !validCropIds.includes(telemetry.cropType)
      ) {
        res.status(400).json({
          error:
            'Valid telemetry snapshot with supported cropType and numeric readings is required.',
        });
        return;
      }

      const services = await loadBackendServices();
      try {
        const result = await services.generateShelfLifeAiSuggestions({
          telemetry,
          language,
          groundedAdvisory,
        });
        res.json(result);
      } catch (error) {
        const formatted = services.formatGeminiApiError(error);
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  );

  app.post('/api/chat', async (req: Request, res: Response) => {
    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const telemetry = req.body?.telemetry as TelemetrySnapshot | undefined;
    const language = sanitizeSupportedLanguage(req.body?.language);
    const modelChoice: ChatModelChoice =
      req.body?.modelChoice === 'gemini-3.1-flash-lite'
        ? 'gemini-3.1-flash-lite'
        : 'gemini-4-hydrogen';
    const useSearchGrounding = Boolean(req.body?.useSearchGrounding);
    const history = Array.isArray(req.body?.history)
      ? (
          req.body.history as Array<{ role: 'user' | 'model'; text: string }>
        ).filter(
          (item) =>
            (item?.role === 'user' || item?.role === 'model') &&
            typeof item?.text === 'string'
        )
      : [];

    logFunctionCall('POST /api/chat', {
      fpoName: telemetry?.fpoName,
      historyLength: history.length,
      modelChoice,
      useSearchGrounding,
      language,
    });

    if (!message) {
      res.status(400).json({ error: 'Chat message cannot be empty.' });
      return;
    }
    if (!telemetry || typeof telemetry.batterySocPct !== 'number') {
      res.status(400).json({ error: 'Valid telemetry snapshot is required.' });
      return;
    }

    const services = await loadBackendServices();
    try {
      const result = await services.runFpoAdvisorChatTurn({
        message,
        history,
        telemetry,
        loadSchedule: req.body?.loadSchedule as LoadScheduleResult | undefined,
        decisionGate:
          (req.body?.decisionGate as DecisionGateResult | null) ?? null,
        language,
        modelChoice,
        useSearchGrounding,
      });
      res.json(result);
    } catch (error) {
      const formatted = services.formatGeminiApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const httpServer = http.createServer(app);
  let closeViteServer: (() => Promise<void>) | null = null;
  type MiddlewareFn = (req: Request, res: Response, next: NextFunction) => void;
  let ensureViteMiddleware: (() => Promise<MiddlewareFn>) | null = null;

  if (runtime.isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    let viteMiddleware: MiddlewareFn | null = null;
    let viteInitPromise: Promise<MiddlewareFn> | null = null;

    ensureViteMiddleware = () => {
      if (!viteInitPromise) {
        viteInitPromise = (async () => {
          const { createServer: createViteServer } = await import('vite');
          const vite = await createViteServer({
            server: {
              middlewareMode: true,
              hmr: runtime.hmrDisabled ? false : { server: httpServer },
              ws: runtime.hmrDisabled ? false : undefined,
            },
            appType: 'spa',
          });
          closeViteServer = () => vite.close();
          viteMiddleware = vite.middlewares;
          console.info('[GraminShakti:SERVER] Vite dev middleware ready.');
          return vite.middlewares;
        })();
      }
      return viteInitPromise;
    };

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const mw = viteMiddleware ?? (await ensureViteMiddleware!());
        mw(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  }

  // Bind port 3000 FIRST on an uncontended event loop so readiness probes succeed immediately
  await listenWithRetry(httpServer, runtime.port, runtime.host);
  console.info(
    `[GraminShakti:SERVER] Listening on http://${runtime.host}:${runtime.port} (${
      runtime.isProduction ? 'production' : 'development'
    })`
  );

  // Immediately kick off Vite dev middleware & @google/genai services warmup in parallel
  if (ensureViteMiddleware) {
    void ensureViteMiddleware().catch((err) => {
      console.error('[GraminShakti:SERVER] Vite initialization error:', err);
    });
  }

  void loadBackendServices()
    .then((services) => {
      services.attachLiveAdvisorWebSocketServer(httpServer);
    })
    .catch((err) => {
      console.error(
        '[GraminShakti:SERVER] Failed to initialize backend services:',
        err
      );
    });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`[GraminShakti:SERVER] Received ${signal}, closing server...`);
    httpServer.close(() => {
      const finalize = closeViteServer ? closeViteServer() : Promise.resolve();
      void finalize.finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('[GraminShakti:SERVER] Fatal startup error:', err);
  process.exit(1);
});
