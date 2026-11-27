/**
 * ============================================================================
 * FEATURE: FPO Support Agent — Multi-Turn Chat + Gemini Live API Voice Commands
 * ============================================================================
 * Collapsible floating Support Agent drawer uniting two real-time Gemini modes:
 *   1. **Text Chat**: Multi-turn context-aware FPO Operations Advisor backed by
 *      server-side `ai.chats.create` (`gemini-4-hydrogen` with optional Google
 *      Search Grounding or `gemini-3.1-flash-lite` fast mode).
 *   2. **Live Voice (Commands)**: Real-time bidirectional voice streaming via
 *      Gemini Live API (`gemini-3.8-live`) bridged over `/api/live/advisor`
 *      WebSocket (16kHz PCM mic capture -> 24kHz gapless PCM audio playback),
 *      supporting live transcripts, barge-in interruption, and hands-free voice
 *      commands that navigate tabs, switch FPO presets, tune telemetry sliders,
 *      switch languages, run the load agent, or download PDF reports.
 *
 * Use Cases:
 * 1. Letting rural FPO cold-room operators use hands-free voice commands in
 *    English, Hindi, Kannada, or Marathi while handling crates or switchgear.
 * 2. Allowing FPO managers to ask grounded operational questions via text or
 *    voice without leaving their current workspace.
 * ============================================================================
 */

import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import { useLiveVoiceAdvisor } from '../hooks/useLiveVoiceAdvisor';
import type {
  ChatModelChoice,
  ChatTurnMessage,
  LiveVoiceCommandEvent,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import { getUiCopy } from '../utils/uiTranslations';
import { FormattedTextBlock } from './FormattedTextBlock';

type SupportAgentMode = 'chat' | 'voice';

interface FpoAdvisorChatDrawerProps {
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  messages: ChatTurnMessage[];
  isSending: boolean;
  modelChoice: ChatModelChoice;
  useSearchGrounding: boolean;
  onChangeModel: (model: ChatModelChoice) => void;
  onToggleSearchGrounding: (enabled: boolean) => void;
  onSendMessage: (text: string) => void;
  onClearHistory: () => void;
  onExecuteVoiceCommand: (command: LiveVoiceCommandEvent) => void;
  telemetry: TelemetrySnapshot;
  language: SupportedLanguage;
}

/**
 * Renders the floating FPO Support Agent launcher and dual-mode drawer
 * supporting both Multi-Turn Text Chat and Gemini Live API Voice Commands,
 * localized in the active UI language.
 *
 * @param props - Chat state, Live API voice command handler, telemetry, and language.
 * @returns Floating Support Agent launcher and drawer JSX element.
 */
export function FpoAdvisorChatDrawer({
  isOpen,
  onToggleOpen,
  messages,
  isSending,
  modelChoice,
  useSearchGrounding,
  onChangeModel,
  onToggleSearchGrounding,
  onSendMessage,
  onClearHistory,
  onExecuteVoiceCommand,
  telemetry,
  language,
}: FpoAdvisorChatDrawerProps) {
  const [mode, setMode] = useState<SupportAgentMode>('chat');
  const [draft, setDraft] = useState<string>('');
  const [voiceDraft, setVoiceDraft] = useState<string>('');
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const voiceLogEndRef = useRef<HTMLDivElement | null>(null);
  const langConfig = APP_CONFIG.languages[language];
  const copy = getUiCopy(language);

  const liveVoice = useLiveVoiceAdvisor({
    telemetry,
    language,
    onExecuteVoiceCommand,
  });

  useEffect(() => {
    if (isOpen && mode === 'chat') {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending, isOpen, mode]);

  useEffect(() => {
    if (isOpen && mode === 'voice' && liveVoice.transcripts.length > 0) {
      voiceLogEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [liveVoice.transcripts, isOpen, mode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    logFunctionCall('FpoAdvisorChatDrawer.handleSubmit', {
      length: trimmed.length,
      modelChoice,
      useSearchGrounding,
    });
    setDraft('');
    onSendMessage(trimmed);
  };

  const handleVoiceTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = voiceDraft.trim();
    if (!trimmed || liveVoice.connectionState !== 'connected') return;
    setVoiceDraft('');
    liveVoice.sendTextToLiveSession(trimmed);
  };

  const isLiveConnected = liveVoice.connectionState === 'connected';

  if (!isOpen) {
    return (
      <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40">
        <button
          type="button"
          aria-label={isLiveConnected ? copy.supportAgent.fabLiveActive : copy.supportAgent.fabLabel}
          onClick={() => {
            logFunctionCall('FpoAdvisorChatDrawer.open', { mode });
            onToggleOpen(true);
          }}
          className="inline-flex items-center gap-2 sm:gap-2.5 px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-white bg-slate-950 hover:bg-slate-800 rounded-2xl shadow-lg border border-slate-700/80 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          {isLiveConnected ? (
            <span
              className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Mic className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
          )}
          <span>{isLiveConnected ? copy.supportAgent.fabLiveActive : copy.supportAgent.fabLabel}</span>
          {!isLiveConnected && (
            <span className="hidden sm:inline text-[11px] font-medium text-slate-300 border-l border-slate-700 pl-2">
              {copy.supportAgent.fabSubLabel}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <aside
      role="dialog"
      data-testid="advisor-drawer"
      aria-label={copy.supportAgent.drawerTitle}
      className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 w-[min(420px,calc(100vw-1.5rem))] h-[min(600px,calc(100dvh-5.5rem))] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="bg-slate-950 text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm font-bold tracking-tight truncate">
            {copy.supportAgent.drawerTitle}
          </h2>
          <p className="text-[11px] text-slate-300 font-mono truncate">
            {telemetry.fpoName} · {langConfig.nativeLabel}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {(mode === 'chat' ? messages.length > 0 : liveVoice.transcripts.length > 0) && (
            <button
              type="button"
              onClick={() => {
                logFunctionCall('FpoAdvisorChatDrawer.clearHistory', { mode });
                if (mode === 'chat') {
                  onClearHistory();
                } else {
                  liveVoice.clearLiveLog();
                }
              }}
              aria-label="Clear history"
              className="p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              logFunctionCall('FpoAdvisorChatDrawer.close', {});
              onToggleOpen(false);
            }}
            aria-label="Close"
            className="p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mode Switcher: Text Chat vs. Gemini Live Voice Commands */}
      <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 shrink-0">
        <div
          role="tablist"
          aria-label={copy.supportAgent.drawerTitle}
          className="grid grid-cols-2 gap-1 p-1 bg-slate-200/75 rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'chat'}
            onClick={() => {
              logFunctionCall('FpoAdvisorChatDrawer.switchMode', { mode: 'chat' });
              setMode('chat');
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'chat'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{copy.supportAgent.textChatTab}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'voice'}
            onClick={() => {
              logFunctionCall('FpoAdvisorChatDrawer.switchMode', { mode: 'voice' });
              setMode('voice');
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'voice'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Mic className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
            <span className="truncate">{copy.supportAgent.liveVoiceTab}</span>
          </button>
        </div>
      </div>

      {/* ================================================================== */}
      {/* MODE 1: MULTI-TURN TEXT CHAT                                       */}
      {/* ================================================================== */}
      {mode === 'chat' && (
        <>
          {/* Model & Search Grounding Toolbar */}
          <div className="px-3.5 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <label className="flex items-center gap-1.5 text-slate-700 font-medium">
              <span>{copy.supportAgent.modelLabel}:</span>
              <select
                aria-label={copy.supportAgent.modelLabel}
                value={modelChoice}
                onChange={(e) => {
                  const next = e.target.value as ChatModelChoice;
                  logFunctionCall('FpoAdvisorChatDrawer.onChangeModel', { next });
                  onChangeModel(next);
                }}
                className="bg-slate-50 border border-slate-300 rounded-md px-2 py-1 text-xs font-mono text-slate-900 cursor-pointer"
              >
                <option value="gemini-4-hydrogen">Standard</option>
                <option value="gemini-3.1-flash-lite">Fast</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useSearchGrounding && modelChoice === 'gemini-4-hydrogen'}
                disabled={modelChoice !== 'gemini-4-hydrogen'}
                onChange={(e) => {
                  logFunctionCall('FpoAdvisorChatDrawer.toggleSearch', {
                    checked: e.target.checked,
                  });
                  onToggleSearchGrounding(e.target.checked);
                }}
                className="rounded border-slate-300 text-teal-700"
              />
              <Globe className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              <span className="font-medium">{copy.supportAgent.googleSearch}</span>
            </label>
          </div>

          {/* Scrollable Message Thread */}
          <div
            role="log"
            aria-live="polite"
            aria-label={copy.supportAgent.textChatTab}
            className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/50"
          >
            {messages.length === 0 && (
              <div className="space-y-3 py-1">
                <p className="text-xs text-slate-600 leading-relaxed bg-white border border-slate-200 rounded-xl p-3">
                  {copy.supportAgent.chatIntroPrefix}{' '}
                  <span className="font-semibold text-slate-900">{telemetry.fpoName}</span> (
                  {telemetry.batterySocPct}%, {telemetry.coldRoomTempC}°C),{' '}
                  {copy.supportAgent.chatIntroSuffix}
                </p>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {copy.supportAgent.suggestedQuestions}
                  </p>
                  {APP_CONFIG.chatQuickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isSending}
                      onClick={() => {
                        logFunctionCall('FpoAdvisorChatDrawer.quickPrompt', { prompt });
                        onSendMessage(prompt);
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-slate-800 bg-white hover:bg-orange-50 border border-slate-200 hover:border-orange-300 rounded-lg transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-orange-600 text-white whitespace-pre-line'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    {isUser ? msg.text : <FormattedTextBlock text={msg.text} />}

                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1">
                        <p className="text-[10px] font-semibold text-teal-800">
                          {copy.advisory.verifiedSources}
                        </p>
                        {msg.sources.slice(0, 3).map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-[11px] text-teal-700 hover:text-orange-700 underline underline-offset-2 truncate"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{src.title}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 mt-1 px-1">
                    {isUser
                      ? `${msg.timestamp}`
                      : `${msg.durationMs ?? 0} ms · ${msg.timestamp}`}
                  </span>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-2 text-xs text-slate-600 px-2 py-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-600" aria-hidden="true" />
                <span>{copy.actions.checkingRisk}</span>
              </div>
            )}
            <div ref={threadEndRef} />
          </div>

          {/* Text Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <label htmlFor="fpo-advisor-chat-input" className="sr-only">
              {copy.supportAgent.drawerTitle}
            </label>
            <input
              id="fpo-advisor-chat-input"
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={copy.supportAgent.chatPlaceholder}
              disabled={isSending}
              className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-500"
            />
            <button
              type="submit"
              disabled={isSending || !draft.trim()}
              aria-label="Send"
              className="inline-flex items-center justify-center p-2.5 text-white bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </>
      )}

      {/* ================================================================== */}
      {/* MODE 2: GEMINI LIVE API REAL-TIME VOICE COMMANDS                   */}
      {/* ================================================================== */}
      {mode === 'voice' && (
        <div className="flex-1 flex flex-col min-h-0 bg-slate-50/50">
          {/* Live Voice Session Control Deck */}
          <div className="p-4 bg-white border-b border-slate-200 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-950 flex items-center gap-1.5">
                  {isLiveConnected ? (
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Radio className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {liveVoice.connectionState === 'connected'
                      ? liveVoice.isAdvisorSpeaking
                        ? copy.supportAgent.voiceTitleSpeaking
                        : liveVoice.isMicActive && !liveVoice.isMuted
                          ? copy.supportAgent.voiceTitleListening
                          : copy.supportAgent.voiceTitleReady
                      : liveVoice.connectionState === 'connecting'
                        ? copy.supportAgent.voiceTitleConnecting
                        : copy.supportAgent.voiceTitleIdle}
                  </span>
                </p>
                <p className="text-[11px] font-mono text-slate-500">
                  {langConfig.nativeLabel} · {langConfig.ttsVoiceName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {liveVoice.connectionState === 'idle' || liveVoice.connectionState === 'error' ? (
                <button
                  type="button"
                  onClick={() => void liveVoice.startLiveSession({ allowTextOnlyFallback: true })}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 transition-colors cursor-pointer min-h-[40px]"
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>{copy.supportAgent.startVoiceBtn}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={liveVoice.toggleMute}
                    disabled={!liveVoice.isMicActive}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 min-h-[40px] ${
                      liveVoice.isMuted
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-slate-100 border-slate-200 text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    {liveVoice.isMuted ? (
                      <>
                        <MicOff className="w-4 h-4 text-amber-700" aria-hidden="true" />
                        <span>{copy.supportAgent.unmuteMic}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 text-teal-700" aria-hidden="true" />
                        <span>{copy.supportAgent.muteMic}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={liveVoice.stopLiveSession}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer min-h-[40px]"
                  >
                    <PhoneOff className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.supportAgent.endCall}</span>
                  </button>
                </>
              )}
            </div>

            {liveVoice.liveError && (
              <p
                role="alert"
                className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2 leading-relaxed"
              >
                {liveVoice.liveError}
              </p>
            )}
          </div>

          {/* Scrollable Live Transcript & Voice Command Activity */}
          <div
            role="log"
            aria-live="polite"
            aria-label={copy.supportAgent.liveVoiceTab}
            className="flex-1 overflow-y-auto p-3.5 space-y-3"
          >
            {liveVoice.transcripts.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed bg-white border border-slate-200 rounded-xl p-3">
                  {copy.supportAgent.voiceIntro}
                </p>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {copy.supportAgent.supportedCommandsTitle}{' '}
                    ({isLiveConnected ? copy.supportAgent.tapOrSpeak : copy.supportAgent.speakAfterStart})
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {copy.supportAgent.suggestedVoiceCommands.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        disabled={!isLiveConnected}
                        onClick={() => liveVoice.sendTextToLiveSession(cmd)}
                        className="w-full text-left px-3 py-2 text-xs text-slate-800 bg-white hover:bg-orange-50 disabled:hover:bg-white border border-slate-200 hover:border-orange-300 disabled:opacity-75 rounded-lg transition-colors cursor-pointer disabled:cursor-default flex items-center justify-between gap-2"
                      >
                        <span>&ldquo;{cmd}&rdquo;</span>
                        {isLiveConnected && (
                          <Volume2 className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              liveVoice.transcripts.map((entry) => {
                if (entry.speaker === 'command') {
                  return (
                    <div
                      key={entry.id}
                      className="flex items-start gap-2 px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-950"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold">{copy.supportAgent.commandExecutedTitle}</p>
                        <p className="text-teal-800">{entry.text}</p>
                      </div>
                    </div>
                  );
                }

                const isOperator = entry.speaker === 'operator';
                return (
                  <div
                    key={entry.id}
                    className={`flex flex-col ${isOperator ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                        isOperator
                          ? 'bg-orange-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-800'
                      }`}
                    >
                      {entry.text}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 mt-0.5 px-1">
                      {entry.timestamp}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={voiceLogEndRef} />
          </div>

          {/* Optional Live Session Text-to-Voice Command Input (works when connected) */}
          <form
            onSubmit={handleVoiceTextSubmit}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <label htmlFor="fpo-live-voice-command-input" className="sr-only">
              {copy.supportAgent.liveVoiceTab}
            </label>
            <input
              id="fpo-live-voice-command-input"
              type="text"
              value={voiceDraft}
              onChange={(e) => setVoiceDraft(e.target.value)}
              disabled={!isLiveConnected}
              placeholder={
                isLiveConnected
                  ? copy.supportAgent.voiceInputPlaceholderConnected
                  : copy.supportAgent.voiceInputPlaceholderIdle
              }
              className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 disabled:opacity-60 focus:outline-none focus:border-orange-500"
            />
            <button
              type="submit"
              disabled={!isLiveConnected || !voiceDraft.trim()}
              aria-label="Send"
              className="inline-flex items-center justify-center p-2.5 text-white bg-slate-950 hover:bg-slate-800 disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </aside>
  );
}
