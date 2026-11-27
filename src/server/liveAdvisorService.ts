/**
 * ============================================================================
 * FEATURE: Server-Side Gemini Live API (`gemini-3.8-live`) Voice Command Bridge
 * ============================================================================
 * Bridges browser WebSocket connections (`/api/live/advisor`) to server-side
 * `@google/genai` `ai.live.connect({ model: 'gemini-3.8-live' })` sessions.
 * Keeps `process.env.GEMINI_API_KEY` strictly on the server while delivering
 * real-time low-latency bidirectional audio (16kHz PCM in / 24kHz PCM out),
 * live input/output audio transcription, interruption handling, and hands-free
 * voice command execution via structured `FunctionDeclaration` tool calls.
 *
 * Use Cases:
 * 1. Hands-free rural cold-room operation: operators speak naturally in
 *    English, Hindi, Kannada, or Marathi to switch workspaces, tune live
 *    telemetry sliders, load FPO presets, run the load agent, or download
 *    field reports.
 * 2. Real-time conversational operational support with barge-in interruption
 *    and immediate spoken confirmation of every executed voice command.
 * ============================================================================
 */

import {
  type FunctionDeclaration,
  type LiveServerMessage,
  Modality,
  Type,
} from '@google/genai';
import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { APP_CONFIG } from '../config/appConfig.ts';
import type { SupportedLanguage, TelemetrySnapshot } from '../types/graminshakti.ts';
import {
  buildLiveAdvisorSystemInstruction,
  sanitizeLiveVoiceCommand,
} from '../utils/liveVoiceCommands.ts';
import { logFunctionCall, logGenAiCall } from '../utils/logger.ts';
import { formatGeminiApiError, getGeminiClient } from './geminiClient.ts';

const LIVE_VOICE_TOOLS: FunctionDeclaration[] = [
  {
    name: 'navigate_workspace_tab',
    description:
      'Navigates the GraminShakti AI application to a requested workspace tab.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab: {
          type: Type.STRING,
          enum: ['command', 'guide', 'map', 'twin3d', 'intake'],
          description:
            'Workspace tab ID: command (Command Center), guide (User Guide), map (Mandi Map), twin3d (3D Micro-Grid), or intake (Multimodal Intake).',
        },
      },
      required: ['tab'],
    },
  },
  {
    name: 'select_fpo_preset',
    description:
      'Switches the active rural FPO scenario preset (Nashik Tomato, Mandya Banana, or Solapur Grape).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        presetId: {
          type: Type.STRING,
          enum: ['nashik-tomato-fpo', 'mandya-banana-hub', 'solapur-grape-grid'],
          description: 'Identifier of the curated Indian FPO scenario preset.',
        },
      },
      required: ['presetId'],
    },
  },
  {
    name: 'update_telemetry_parameter',
    description:
      'Updates one or more live FPO micro-grid or cold-room telemetry readings.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        batterySocPct: {
          type: Type.NUMBER,
          description: 'Battery State of Charge percentage (15 to 98).',
        },
        coldRoomTempC: {
          type: Type.NUMBER,
          description: 'Cold-room chamber temperature in Celsius (1 to 22).',
        },
        ambientTempC: {
          type: Type.NUMBER,
          description: 'Peak outdoor ambient heatwave temperature in Celsius (24 to 48).',
        },
        tonnageMt: {
          type: Type.NUMBER,
          description: 'Stored crop load in metric tons (1 to 20).',
        },
        outageStartHour: {
          type: Type.INTEGER,
          description: 'Scheduled DISCOM feeder outage start hour in 24-hour clock (10 to 21).',
        },
        outageDurationHours: {
          type: Type.INTEGER,
          description: 'Expected feeder outage duration in hours (1 to 8).',
        },
        irrigationPumpKw: {
          type: Type.NUMBER,
          description: 'Community 3-phase irrigation pump demand in kW (0 to 15).',
        },
        cropType: {
          type: Type.STRING,
          enum: ['tomato', 'banana', 'grapes', 'okra', 'onion', 'green_chilli'],
          description: 'Stored perishable crop type.',
        },
      },
    },
  },
  {
    name: 'set_operator_language',
    description: 'Changes the operator interface and voice dispatch language.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        language: {
          type: Type.STRING,
          enum: ['en', 'hi', 'kn', 'mr'],
          description: 'Language code: en (English), hi (Hindi), kn (Kannada), mr (Marathi).',
        },
      },
      required: ['language'],
    },
  },
  {
    name: 'run_load_agent',
    description:
      'Runs the live GraminShakti AI Load Orchestrator Agent to generate a step-by-step load-shifting and pre-cooling plan.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'run_decision_gate',
    description:
      'Executes the calibrated Gemini Decisions Gate to evaluate pre-cool probability and human approval requirements.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'download_fpo_report',
    description:
      'Generates and downloads the offline A4 PDF FPO field report with shelf-life targets and battery degradation charts.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'open_technician_scheduler',
    description:
      'Opens the certified BMS Technician Visit Scheduler dialog to book battery maintenance.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

interface ClientStartPayload {
  type: 'start';
  telemetry?: TelemetrySnapshot;
  language?: SupportedLanguage;
}

interface ClientAudioPayload {
  type: 'audio';
  data: string;
}

interface ClientTextPayload {
  type: 'text';
  text: string;
}

interface ClientStopPayload {
  type: 'stop';
}

type ClientLiveMessage =
  | ClientStartPayload
  | ClientAudioPayload
  | ClientTextPayload
  | ClientStopPayload;

/**
 * Safely sends a JSON message over an open WebSocket connection.
 *
 * @param ws - Active client WebSocket instance.
 * @param payload - Serializable JSON payload.
 */
function safeWsSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

/**
 * Validates incoming language code for Live API session setup.
 *
 * @param value - Incoming language value.
 * @returns Validated SupportedLanguage (defaults to 'en').
 */
function sanitizeLiveLanguage(value: unknown): SupportedLanguage {
  if (value === 'en' || value === 'hi' || value === 'kn' || value === 'mr') {
    return value;
  }
  return 'en';
}

/**
 * Attaches a dedicated WebSocket upgrade handler on `APP_CONFIG.liveAdvisor.wsPath`
 * (`/api/live/advisor`) to bridge browser audio and voice commands to server-side
 * Gemini Live API (`gemini-3.8-live`) sessions.
 *
 * @param httpServer - Node HTTP server wrapping the Express app.
 * @returns Configured WebSocketServer instance.
 */
export function attachLiveAdvisorWebSocketServer(
  httpServer: http.Server
): WebSocketServer {
  logFunctionCall('attachLiveAdvisorWebSocketServer', {
    wsPath: APP_CONFIG.liveAdvisor.wsPath,
    model: APP_CONFIG.models.liveVoiceAdvisor,
  });

  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (reqUrl.pathname !== APP_CONFIG.liveAdvisor.wsPath) {
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (clientWs: WebSocket) => {
    logFunctionCall('liveAdvisor.wsConnectionOpened', {
      wsPath: APP_CONFIG.liveAdvisor.wsPath,
    });

    let sessionPromise: Promise<Awaited<ReturnType<ReturnType<typeof getGeminiClient>['live']['connect']>>> | null = null;
    let activeSession: Awaited<ReturnType<ReturnType<typeof getGeminiClient>['live']['connect']>> | null = null;
    let isClosed = false;

    const cleanupSession = () => {
      isClosed = true;
      if (activeSession) {
        try {
          activeSession.close();
        } catch {
          // Ignore already-closed live session
        }
        activeSession = null;
      }
      sessionPromise = null;
    };

    const startLiveSession = async (
      telemetry: TelemetrySnapshot,
      language: SupportedLanguage
    ) => {
      const startedAt = Date.now();
      const langCfg = APP_CONFIG.languages[language];
      const systemInstruction = buildLiveAdvisorSystemInstruction(telemetry, language);

      try {
        const ai = getGeminiClient('v1beta');
        const model = APP_CONFIG.models.liveVoiceAdvisor;
        const config = {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: langCfg.ttsVoiceName,
              },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
          tools: [{ functionDeclarations: LIVE_VOICE_TOOLS }],
        };

        sessionPromise = ai.live.connect({
          model,
          config,
          callbacks: {
            onopen: () => {
              const durationMs = Date.now() - startedAt;
              logGenAiCall({
                operation: 'liveAdvisor.connect',
                model,
                promptOrContents: {
                  fpoName: telemetry.fpoName,
                  language,
                  toolsCount: LIVE_VOICE_TOOLS.length,
                },
                config: {
                  responseModalities: ['AUDIO'],
                  voiceName: langCfg.ttsVoiceName,
                },
                output: { status: 'connected' },
                durationMs,
              });
              safeWsSend(clientWs, {
                type: 'ready',
                model,
                voiceName: langCfg.ttsVoiceName,
                language,
              });
            },
            onmessage: (message: LiveServerMessage) => {
              if (isClosed) return;

              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeWsSend(clientWs, {
                  type: 'input_transcript',
                  text: content.inputTranscription.text,
                });
              }
              if (content?.outputTranscription?.text) {
                safeWsSend(clientWs, {
                  type: 'output_transcript',
                  text: content.outputTranscription.text,
                });
              }

              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeWsSend(clientWs, {
                    type: 'audio',
                    data: part.inlineData.data,
                  });
                }
              }

              if (content?.interrupted) {
                safeWsSend(clientWs, { type: 'interrupted' });
              }
              if (content?.turnComplete) {
                safeWsSend(clientWs, { type: 'turn_complete' });
              }

              const functionCalls = message.toolCall?.functionCalls ?? [];
              if (functionCalls.length > 0 && activeSession) {
                const functionResponses = functionCalls.map((call) => {
                  const sanitized = sanitizeLiveVoiceCommand(
                    call.name,
                    (call.args ?? {}) as Record<string, unknown>
                  );

                  logGenAiCall({
                    operation: 'liveAdvisor.toolCall',
                    model,
                    promptOrContents: { toolName: call.name, args: call.args ?? {} },
                    config: {},
                    output: sanitized
                      ? { executed: true, summary: sanitized.humanSummary }
                      : { executed: false, reason: 'Unsupported or out-of-range arguments' },
                    durationMs: 0,
                  });

                  if (sanitized) {
                    safeWsSend(clientWs, {
                      type: 'voice_command',
                      callId: call.id ?? `cmd-${Date.now()}`,
                      name: sanitized.name,
                      args: sanitized.args,
                      humanSummary: sanitized.humanSummary,
                    });
                    return {
                      id: call.id,
                      name: call.name,
                      response: {
                        ok: true,
                        executed: true,
                        summary: sanitized.humanSummary,
                      },
                    };
                  }

                  return {
                    id: call.id,
                    name: call.name,
                    response: {
                      ok: false,
                      error: 'Command parameters were invalid or unsupported.',
                    },
                  };
                });

                try {
                  activeSession.sendToolResponse({ functionResponses });
                } catch (toolErr) {
                  const formatted = formatGeminiApiError(toolErr);
                  safeWsSend(clientWs, { type: 'error', message: formatted.message });
                }
              }
            },
            onerror: (errEvent) => {
              const formatted = formatGeminiApiError(
                errEvent?.error ?? errEvent?.message ?? 'Gemini Live API stream error.'
              );
              logGenAiCall({
                operation: 'liveAdvisor.error',
                model,
                promptOrContents: { language },
                config: {},
                output: { error: formatted.message },
                durationMs: Date.now() - startedAt,
              });
              safeWsSend(clientWs, { type: 'error', message: formatted.message });
            },
            onclose: () => {
              safeWsSend(clientWs, { type: 'closed' });
            },
          },
        });

        activeSession = await sessionPromise;
        if (isClosed) {
          activeSession.close();
          activeSession = null;
        }
      } catch (error) {
        const formatted = formatGeminiApiError(error);
        logGenAiCall({
          operation: 'liveAdvisor.connect:ERROR',
          model: APP_CONFIG.models.liveVoiceAdvisor,
          promptOrContents: { language },
          config: {},
          output: { error: formatted.message },
          durationMs: Date.now() - startedAt,
        });
        safeWsSend(clientWs, { type: 'error', message: formatted.message });
      }
    };

    clientWs.on('message', (rawData) => {
      let parsed: ClientLiveMessage;
      try {
        parsed = JSON.parse(rawData.toString()) as ClientLiveMessage;
      } catch {
        safeWsSend(clientWs, { type: 'error', message: 'Invalid WebSocket JSON payload.' });
        return;
      }

      if (parsed.type === 'start') {
        const telemetry = parsed.telemetry ?? APP_CONFIG.fpoPresets[0].telemetry;
        const language = sanitizeLiveLanguage(parsed.language);
        void startLiveSession(telemetry, language);
        return;
      }

      if (parsed.type === 'audio' && typeof parsed.data === 'string' && sessionPromise) {
        void sessionPromise
          .then((session) => {
            if (!isClosed) {
              session.sendRealtimeInput({
                audio: {
                  data: parsed.data,
                  mimeType: `audio/pcm;rate=${APP_CONFIG.liveAdvisor.inputSampleRate}`,
                },
              });
            }
          })
          .catch(() => {
            // Connection error already forwarded to client
          });
        return;
      }

      if (parsed.type === 'text' && typeof parsed.text === 'string' && sessionPromise) {
        const trimmed = parsed.text.trim();
        if (!trimmed) return;
        void sessionPromise
          .then((session) => {
            if (!isClosed) {
              session.sendRealtimeInput({ text: trimmed });
            }
          })
          .catch(() => {
            // Connection error already forwarded to client
          });
        return;
      }

      if (parsed.type === 'stop') {
        cleanupSession();
        safeWsSend(clientWs, { type: 'closed' });
      }
    });

    clientWs.on('close', () => {
      logFunctionCall('liveAdvisor.wsConnectionClosed', {});
      cleanupSession();
    });

    clientWs.on('error', () => {
      cleanupSession();
    });
  });

  return wss;
}
