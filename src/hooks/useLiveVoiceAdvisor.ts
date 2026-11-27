/**
 * ============================================================================
 * FEATURE: Browser Client Hook for Gemini Live API Voice Support Agent
 * ============================================================================
 * Manages a live bidirectional voice session between the browser and our
 * server-side Gemini Live API bridge (`/api/live/advisor`):
 *   - Captures microphone audio at 16kHz little-endian PCM16 (with automatic
 *     resampling fallback if the browser ignores the requested sampleRate).
 *   - Plays incoming 24kHz PCM16 audio chunks gaplessly using a dedicated
 *     24kHz `AudioContext` and `nextStartTimeRef` scheduling.
 *   - Stops and flushes queued audio immediately on `interrupted` (barge-in).
 *   - Streams live operator & advisor transcripts and dispatches verified
 *     voice commands (`navigate_workspace_tab`, `select_fpo_preset`,
 *     `update_telemetry_parameter`, `run_load_agent`, etc.) directly to React.
 *
 * Use Cases:
 * 1. Hands-free voice commands and operational Q&A inside the FPO Support
 *    Agent drawer.
 * 2. Sending quick text commands into an active Live voice session when a
 *    microphone is muted or unavailable.
 * ============================================================================
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import type {
  LiveVoiceCommandEvent,
  LiveVoiceCommandName,
  LiveVoiceConnectionState,
  LiveVoiceTranscriptEntry,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti';
import {
  decodePcm16Base64ToFloat32,
  encodeFloat32ToPcm16Base64,
} from '../utils/liveVoiceCommands';
import { logFunctionCall } from '../utils/logger';

interface UseLiveVoiceAdvisorParams {
  telemetry: TelemetrySnapshot;
  language: SupportedLanguage;
  onExecuteVoiceCommand: (command: LiveVoiceCommandEvent) => void;
}

export interface UseLiveVoiceAdvisorResult {
  connectionState: LiveVoiceConnectionState;
  isMuted: boolean;
  isMicActive: boolean;
  isAdvisorSpeaking: boolean;
  liveError: string;
  transcripts: LiveVoiceTranscriptEntry[];
  recentCommands: LiveVoiceCommandEvent[];
  startLiveSession: (options?: { allowTextOnlyFallback?: boolean }) => Promise<void>;
  stopLiveSession: () => void;
  toggleMute: () => void;
  sendTextToLiveSession: (text: string) => void;
  clearLiveLog: () => void;
}

/**
 * React hook orchestrating real-time Gemini Live API voice streaming, gapless
 * 24kHz audio playback, and hands-free voice command execution.
 *
 * @param params - Active FPO telemetry, operator language, and command executor.
 * @returns Connection state, transcripts, command log, and session controls.
 */
export function useLiveVoiceAdvisor({
  telemetry,
  language,
  onExecuteVoiceCommand,
}: UseLiveVoiceAdvisorParams): UseLiveVoiceAdvisorResult {
  const [connectionState, setConnectionState] =
    useState<LiveVoiceConnectionState>('idle');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const [isAdvisorSpeaking, setIsAdvisorSpeaking] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string>('');
  const [transcripts, setTranscripts] = useState<LiveVoiceTranscriptEntry[]>([]);
  const [recentCommands, setRecentCommands] = useState<LiveVoiceCommandEvent[]>([]);

  // Mutable refs for audio callbacks (prevents stale closures per Live API rules)
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const telemetryRef = useRef<TelemetrySnapshot>(telemetry);
  const languageRef = useRef<SupportedLanguage>(language);
  const commandCallbackRef = useRef(onExecuteVoiceCommand);

  telemetryRef.current = telemetry;
  languageRef.current = language;
  commandCallbackRef.current = onExecuteVoiceCommand;

  const stopQueuedAudio = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setIsAdvisorSpeaking(false);
  }, []);

  const scheduleOutputAudioChunk = useCallback((base64Pcm: string) => {
    let ctx = outputCtxRef.current;
    if (!ctx) {
      ctx = new AudioContext({ sampleRate: APP_CONFIG.liveAdvisor.outputSampleRate });
      outputCtxRef.current = ctx;
      nextStartTimeRef.current = ctx.currentTime;
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const samples = decodePcm16Base64ToFloat32(base64Pcm);
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(
      1,
      samples.length,
      APP_CONFIG.liveAdvisor.outputSampleRate
    );
    buffer.copyToChannel(new Float32Array(samples), 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startTime = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    nextStartTimeRef.current = startTime + buffer.duration;

    activeSourcesRef.current.add(source);
    setIsAdvisorSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsAdvisorSpeaking(false);
      }
    };

    source.start(startTime);
  }, []);

  const appendTranscript = useCallback(
    (speaker: 'operator' | 'advisor' | 'command', text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const nowLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.speaker === speaker && speaker !== 'command') {
          const merged = `${last.text}${last.text.endsWith(' ') ? '' : ' '}${cleaned}`.trim();
          return [...prev.slice(0, -1), { ...last, text: merged }];
        }
        return [
          ...prev.slice(-24),
          {
            id: `${speaker}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            speaker,
            text: cleaned,
            timestamp: nowLabel,
          },
        ];
      });
    },
    []
  );

  const teardownResources = useCallback(() => {
    stopQueuedAudio();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore disconnect error
      }
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'stop' }));
        } catch {
          // Ignore send error on close
        }
      }
      ws.close();
    }

    setIsMicActive(false);
    setIsAdvisorSpeaking(false);
  }, [stopQueuedAudio]);

  const stopLiveSession = useCallback(() => {
    logFunctionCall('useLiveVoiceAdvisor.stopLiveSession', {});
    teardownResources();
    setConnectionState('idle');
  }, [teardownResources]);

  const startLiveSession = useCallback(
    async (options?: { allowTextOnlyFallback?: boolean }) => {
      logFunctionCall('useLiveVoiceAdvisor.startLiveSession', {
        language: languageRef.current,
        fpoName: telemetryRef.current.fpoName,
      });

      teardownResources();
      setLiveError('');
      setConnectionState('connecting');

      // 1. Prepare 24kHz output AudioContext inside user gesture
      try {
        const outCtx = new AudioContext({
          sampleRate: APP_CONFIG.liveAdvisor.outputSampleRate,
        });
        outputCtxRef.current = outCtx;
        nextStartTimeRef.current = outCtx.currentTime;
      } catch {
        // Defer creation until audio chunk arrives
      }

      // 2. Request microphone access (graceful fallback if unavailable & requested)
      let stream: MediaStream | null = null;
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
            },
          });
          mediaStreamRef.current = stream;
        } catch (micErr) {
          if (!options?.allowTextOnlyFallback) {
            const msg =
              micErr instanceof Error
                ? `Microphone access is required for live voice (${micErr.message}). You can still connect in voice-output command mode or allow microphone permissions.`
                : 'Microphone permission was denied.';
            setLiveError(msg);
          }
        }
      }

      // 3. Connect WebSocket to server-side Gemini Live API bridge
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}${APP_CONFIG.liveAdvisor.wsPath}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            telemetry: telemetryRef.current,
            language: languageRef.current,
          })
        );

        // Start 16kHz PCM mic capture if microphone stream is active
        if (stream) {
          try {
            const inputCtx = new AudioContext({
              sampleRate: APP_CONFIG.liveAdvisor.inputSampleRate,
            });
            inputCtxRef.current = inputCtx;
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(
              APP_CONFIG.liveAdvisor.scriptProcessorBufferSize,
              1,
              1
            );
            processorRef.current = processor;

            processor.onaudioprocess = (event) => {
              if (
                isMutedRef.current ||
                !wsRef.current ||
                wsRef.current.readyState !== WebSocket.OPEN
              ) {
                return;
              }
              const channelData = event.inputBuffer.getChannelData(0);
              const base64Pcm = encodeFloat32ToPcm16Base64(
                channelData,
                inputCtx.sampleRate
              );
              wsRef.current.send(JSON.stringify({ type: 'audio', data: base64Pcm }));
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
            setIsMicActive(true);
          } catch (audioErr) {
            setLiveError(
              audioErr instanceof Error
                ? `Unable to start microphone stream: ${audioErr.message}`
                : 'Unable to start microphone audio capture.'
            );
          }
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          if (msg.type === 'ready') {
            setConnectionState('connected');
            return;
          }
          if (msg.type === 'audio' && typeof msg.data === 'string') {
            scheduleOutputAudioChunk(msg.data);
            return;
          }
          if (msg.type === 'interrupted') {
            stopQueuedAudio();
            return;
          }
          if (msg.type === 'input_transcript' && typeof msg.text === 'string') {
            appendTranscript('operator', msg.text);
            return;
          }
          if (msg.type === 'output_transcript' && typeof msg.text === 'string') {
            appendTranscript('advisor', msg.text);
            return;
          }
          if (
            msg.type === 'voice_command' &&
            typeof msg.name === 'string' &&
            typeof msg.humanSummary === 'string'
          ) {
            const cmdEvent: LiveVoiceCommandEvent = {
              id: typeof msg.callId === 'string' ? msg.callId : `cmd-${Date.now()}`,
              name: msg.name as LiveVoiceCommandName,
              args: (msg.args as Record<string, unknown>) ?? {},
              humanSummary: msg.humanSummary,
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
            setRecentCommands((prev) => [cmdEvent, ...prev.slice(0, 7)]);
            appendTranscript('command', cmdEvent.humanSummary);
            commandCallbackRef.current(cmdEvent);
            return;
          }
          if (msg.type === 'error' && typeof msg.message === 'string') {
            setLiveError(msg.message);
            setConnectionState('error');
            return;
          }
          if (msg.type === 'closed') {
            setConnectionState((prev) => (prev === 'error' ? 'error' : 'idle'));
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        setLiveError('Live voice WebSocket connection failed. Please try reconnecting.');
        setConnectionState('error');
      };

      ws.onclose = () => {
        setIsMicActive(false);
        setConnectionState((prev) => (prev === 'error' ? 'error' : 'idle'));
      };
    },
    [appendTranscript, scheduleOutputAudioChunk, stopQueuedAudio, teardownResources]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      logFunctionCall('useLiveVoiceAdvisor.toggleMute', { muted: next });
      return next;
    });
  }, []);

  const sendTextToLiveSession = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      logFunctionCall('useLiveVoiceAdvisor.sendTextToLiveSession', {
        length: trimmed.length,
      });
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        appendTranscript('operator', trimmed);
        wsRef.current.send(JSON.stringify({ type: 'text', text: trimmed }));
      }
    },
    [appendTranscript]
  );

  const clearLiveLog = useCallback(() => {
    setTranscripts([]);
    setRecentCommands([]);
  }, []);

  // Ensure microphone and WebSocket close cleanly on unmount
  useEffect(() => {
    return () => {
      teardownResources();
    };
  }, [teardownResources]);

  return {
    connectionState,
    isMuted,
    isMicActive,
    isAdvisorSpeaking,
    liveError,
    transcripts,
    recentCommands,
    startLiveSession,
    stopLiveSession,
    toggleMute,
    sendTextToLiveSession,
    clearLiveLog,
  };
}
