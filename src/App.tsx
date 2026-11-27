/**
 * ============================================================================
 * FEATURE: GraminShakti AI Main Application Workspace
 * ============================================================================
 * Root React component coordinating the 5 primary operator and customer views:
 *   1. Command Center (Quick-Start Walkthrough Video, Automated 15-Day Battery
 *      Alerts, Live Telemetry Controls, Offline PDF Report, 24h Engineering
 *      Charts, Calibrated Decision Gate, Dispatch Cards, TTS Audio, Grounding)
 *   2. User Guide (Self-explanatory interactive video walkthroughs, illustrated
 *      field references, role playbooks, and local photo-to-clip builder)
 *   3. Mandi Map (Live Google Maps Platform APMC & Cold-Storage Explorer + Routes)
 *   4. 3D Micro-Grid (Full-viewport Three.js PBR Solar Micro-Grid Digital Twin)
 *   5. Multimodal Intake (Inverter/Mandi Photo + Voice Capture -> Gemini Vision JSON)
 *
 * Also hosts the global collapsible FPO Support Agent drawer supporting both
 * Multi-Turn Text Chat and real-time Gemini Live API (`gemini-3.8-live`)
 * hands-free voice commands.
 *
 * Use Cases:
 * 1. Instant deterministic chart updates whenever telemetry sliders move.
 * 2. One-click offline PDF snapshot export (`Download Report`) for rural FPO managers.
 * 3. Real-time end-to-end orchestration and hands-free Live API voice control
 *    via server-side `/api/*` Gemini routes with transparent error reporting.
 * ============================================================================
 */

import { AlertCircle, Check, Download, Globe, Loader2, Mic, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BatteryMaintenanceAlertBanner } from './components/BatteryMaintenanceAlertBanner';
import { CommandCenterVideoIntro } from './components/CommandCenterVideoIntro';
import {
  AppMotionProvider,
  DashboardPanelReveal,
  WorkspaceTabTransition,
} from './components/DashboardMotion';
import { DecisionGatePanel } from './components/DecisionGatePanel';
import { DispatchCardsPanel } from './components/DispatchCardsPanel';
import { FpoAdvisorChatDrawer } from './components/FpoAdvisorChatDrawer';
import { MandiMapView } from './components/MandiMapView';
import { MicroGrid3DView } from './components/MicroGrid3DView';
import { MultimodalIntakeView } from './components/MultimodalIntakeView';
import { OperatorGuideView } from './components/OperatorGuideView';
import { RegionalPerformancePanel } from './components/RegionalPerformancePanel';
import { SearchGroundingPanel } from './components/SearchGroundingPanel';
import { TechnicianVisitSchedulerModal } from './components/TechnicianVisitSchedulerModal';
import { TelemetryControlPanel } from './components/TelemetryControlPanel';
import { TopNavBar } from './components/TopNavBar';
import { ThermalSolarChart } from './components/ThermalSolarChart';
import { APP_CONFIG } from './config/appConfig';
import {
  requestAdvisorChatTurn,
  requestDecisionGate,
  requestGroundedAdvisory,
  requestIntakeExtraction,
  requestLoadOrchestration,
  requestShelfLifeAiSuggestions,
  requestTelemetryTriage,
  requestVernacularAudioBriefing,
  requestVoiceTranscription,
} from './services/apiClient';
import type {
  AgentOrchestrationResult,
  AudioBriefingResult,
  ChatModelChoice,
  ChatTurnMessage,
  DecisionGateResult,
  ExtractedTelemetryResult,
  GroundedAdvisoryResult,
  LiveVoiceCommandEvent,
  OperatorApprovalState,
  ScheduledTechnicianVisit,
  SupportedLanguage,
  TelemetrySnapshot,
  TelemetryTriageResult,
  WorkspaceTab,
} from './types/graminshakti';
import { logFunctionCall } from './utils/logger';
import { computeBatteryDegradationForecast } from './utils/batteryDegradationModel';
import { evaluateCommandCenterMaintenanceAlert } from './utils/batteryMaintenanceAlert';
import { downloadFpoSnapshotPdf } from './utils/pdfReportGenerator';
import {
  evaluateTariffAndSolarWindow,
  generateLoadSheddingSchedule,
} from './utils/solarTariffModel';
import { computeThermalDecayAndSpoilage } from './utils/thermalSpoilageModel';
import { getUiCopy } from './utils/uiTranslations';

const INITIAL_PRESET = APP_CONFIG.fpoPresets[0];
const LANGUAGE_CODES: SupportedLanguage[] = ['en', 'hi', 'kn', 'mr'];

/**
 * Root workspace component for GraminShakti AI.
 *
 * @returns Full application layout with TopNavBar and active view panel.
 */
export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('command');
  const [activePresetId, setActivePresetId] = useState<string>(INITIAL_PRESET.id);
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    ...INITIAL_PRESET.telemetry,
  });
  const copy = getUiCopy(language);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const [agentResult, setAgentResult] = useState<AgentOrchestrationResult | null>(null);
  const [decisionGate, setDecisionGate] = useState<DecisionGateResult | null>(null);
  const [approvalState, setApprovalState] = useState<OperatorApprovalState>({
    status: 'PENDING_REVIEW',
  });
  const [triageResult, setTriageResult] = useState<TelemetryTriageResult | null>(null);
  const [audioBriefing, setAudioBriefing] = useState<AudioBriefingResult | null>(null);
  const [lastExtraction, setLastExtraction] = useState<ExtractedTelemetryResult | null>(null);
  const [groundedAdvisory, setGroundedAdvisory] = useState<GroundedAdvisoryResult | null>(null);

  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatTurnMessage[]>([]);
  const [chatModelChoice, setChatModelChoice] = useState<ChatModelChoice>('gemini-4-hydrogen');
  const [chatUseSearch, setChatUseSearch] = useState<boolean>(false);
  const [reportNotice, setReportNotice] = useState<string>('');
  const [voiceCommandNotice, setVoiceCommandNotice] = useState<string>('');

  const [isRunningAgent, setIsRunningAgent] = useState<boolean>(false);
  const [isRunningGate, setIsRunningGate] = useState<boolean>(false);
  const [isTriaging, setIsTriaging] = useState<boolean>(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState<boolean>(false);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [isFetchingAdvisory, setIsFetchingAdvisory] = useState<boolean>(false);
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string>('');
  const [isTechSchedulerOpen, setIsTechSchedulerOpen] = useState<boolean>(false);
  const [scheduledVisitsByFpo, setScheduledVisitsByFpo] = useState<
    Record<string, ScheduledTechnicianVisit>
  >({});

  // Live deterministic engineering curves update immediately on slider adjustments
  const liveTariffSolar = useMemo(
    () =>
      evaluateTariffAndSolarWindow({
        batterySocPct: telemetry.batterySocPct,
        batteryCapacityKwh: telemetry.batteryCapacityKwh,
        solarCapacityKw: telemetry.solarCapacityKw,
        solarGenerationKw: telemetry.solarGenerationKw,
        outageStartHour: telemetry.outageStartHour,
        outageDurationHours: telemetry.outageDurationHours,
        irrigationPumpKw: telemetry.irrigationPumpKw,
        grainMillKw: telemetry.grainMillKw,
        dieselCostPerLiterInr: telemetry.dieselCostPerLiterInr,
        currentHour: telemetry.currentHour,
      }),
    [telemetry]
  );

  const liveThermal = useMemo(
    () =>
      computeThermalDecayAndSpoilage({
        cropType: telemetry.cropType,
        tonnageMt: telemetry.tonnageMt,
        coldRoomTempC: telemetry.coldRoomTempC,
        ambientTempC: telemetry.ambientTempC,
        outageStartHour: telemetry.outageStartHour,
        outageDurationHours: telemetry.outageDurationHours,
        batterySocPct: telemetry.batterySocPct,
        preCoolStartHour: liveTariffSolar.recommendedPreCoolStartHour,
        preCoolDurationHours: Math.max(
          1,
          (liveTariffSolar.recommendedPreCoolEndHour -
            liveTariffSolar.recommendedPreCoolStartHour +
            24) %
            24
        ),
      }),
    [telemetry, liveTariffSolar]
  );

  const liveLoadSchedule = useMemo(
    () =>
      generateLoadSheddingSchedule({
        batterySocPct: telemetry.batterySocPct,
        batteryCapacityKwh: telemetry.batteryCapacityKwh,
        solarGenerationKw: telemetry.solarGenerationKw,
        outageStartHour: telemetry.outageStartHour,
        outageDurationHours: telemetry.outageDurationHours,
        irrigationPumpKw: telemetry.irrigationPumpKw,
        grainMillKw: telemetry.grainMillKw,
        preCoolStartHour: liveTariffSolar.recommendedPreCoolStartHour,
        preCoolEndHour: liveTariffSolar.recommendedPreCoolEndHour,
      }),
    [telemetry, liveTariffSolar]
  );

  const liveBatteryDegradation = useMemo(
    () =>
      computeBatteryDegradationForecast({
        hourlyProfile: liveTariffSolar.hourlyProfile,
        ambientTempC: telemetry.ambientTempC,
        batteryCapacityKwh: telemetry.batteryCapacityKwh,
      }),
    [liveTariffSolar, telemetry.ambientTempC, telemetry.batteryCapacityKwh]
  );

  const liveMaintenanceAlert = useMemo(
    () => evaluateCommandCenterMaintenanceAlert(liveBatteryDegradation, telemetry),
    [liveBatteryDegradation, telemetry]
  );

  const activeScheduledVisit = scheduledVisitsByFpo[telemetry.fpoName] ?? null;

  /**
   * Loads a curated rural Indian FPO scenario preset into live telemetry state.
   *
   * @param presetId - Identifier matching an entry in APP_CONFIG.fpoPresets.
   */
  const handleSelectPreset = (presetId: string) => {
    logFunctionCall('App.handleSelectPreset', { presetId });
    const preset = APP_CONFIG.fpoPresets.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setTelemetry({ ...preset.telemetry });
    setDecisionGate(null);
    setApprovalState({ status: 'PENDING_REVIEW' });
    setTriageResult(null);
    setAudioBriefing(null);
    setGroundedAdvisory(null);
    setReportNotice('');
    setApiError('');
  };

  /**
   * Merges partial live telemetry slider or input updates into current state.
   *
   * @param patch - Partial TelemetrySnapshot fields to apply.
   */
  const handleUpdateTelemetry = (patch: Partial<TelemetrySnapshot>) => {
    logFunctionCall('App.handleUpdateTelemetry', { patch });
    setTelemetry((prev) => ({ ...prev, ...patch }));
  };

  /**
   * Executes the live multi-step Gemini API load orchestration agent against
   * the provided (or current) telemetry snapshot and updates Dispatch Cards
   * and the Reasoning Trace.
   *
   * @param overrideTelemetry - Optional freshly extracted telemetry to use immediately.
   * @param overrideLanguage - Optional language code to use immediately.
   */
  const handleRunLoadAgent = async (
    overrideTelemetry?: TelemetrySnapshot,
    overrideLanguage?: SupportedLanguage
  ) => {
    const activeTelemetry = overrideTelemetry ?? telemetry;
    const activeLang = overrideLanguage ?? language;
    logFunctionCall('App.handleRunLoadAgent', {
      fpoName: activeTelemetry.fpoName,
      batterySocPct: activeTelemetry.batterySocPct,
      language: activeLang,
    });

    setApiError('');
    setIsRunningAgent(true);
    setAudioBriefing(null);

    try {
      const result = await requestLoadOrchestration(activeTelemetry, activeLang);
      setAgentResult(result);
      if (result.decisionGate) {
        setDecisionGate(result.decisionGate);
      }
      setApprovalState({ status: 'PENDING_REVIEW' });
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'Failed to execute load orchestration agent.'
      );
    } finally {
      setIsRunningAgent(false);
    }
  };

  /**
   * Executes the sub-second calibrated `gemini-decision-1` Decisions API gate
   * directly on live FPO telemetry (zero output tokens).
   */
  const handleRunDecisionGate = async () => {
    logFunctionCall('App.handleRunDecisionGate', {
      fpoName: telemetry.fpoName,
      batterySocPct: telemetry.batterySocPct,
    });
    setApiError('');
    setIsRunningGate(true);
    try {
      const result = await requestDecisionGate(telemetry);
      setDecisionGate(result);
      setApprovalState({ status: 'PENDING_REVIEW' });
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'Calibrated Decisions API gate failed.'
      );
    } finally {
      setIsRunningGate(false);
    }
  };

  /**
   * Calls the low-latency `gemini-3.1-flash-lite` telemetry triage route.
   */
  const handleRunFastTriage = async () => {
    logFunctionCall('App.handleRunFastTriage', {
      fpoName: telemetry.fpoName,
      language,
    });
    setApiError('');
    setIsTriaging(true);
    try {
      const result = await requestTelemetryTriage(telemetry, language);
      setTriageResult(result);
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'Telemetry triage failed.'
      );
    } finally {
      setIsTriaging(false);
    }
  };

  /**
   * Synthesizes a spoken vernacular WAV audio briefing using
   * `gemini-3.8-flash-lite-tts`.
   *
   * @param script - Operator briefing text in the selected language.
   */
  const handleGenerateAudio = async (script: string) => {
    logFunctionCall('App.handleGenerateAudio', {
      language,
      scriptLength: script.length,
    });
    setApiError('');
    setIsGeneratingAudio(true);
    try {
      const result = await requestVernacularAudioBriefing(script, language);
      setAudioBriefing(result);
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'Failed to synthesize vernacular audio.'
      );
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  /**
   * Synthesizes optional spoken vernacular chapter narration for the
   * Self-Explanatory Operator Guide walkthrough player using
   * `gemini-3.8-flash-lite-tts`.
   *
   * @param script - Walkthrough chapter narration script.
   * @returns AudioBriefingResult or null if synthesis fails.
   */
  const handleGenerateGuideVoiceover = async (
    script: string
  ): Promise<AudioBriefingResult | null> => {
    logFunctionCall('App.handleGenerateGuideVoiceover', {
      language,
      scriptLength: script.length,
    });
    setApiError('');
    try {
      const result = await requestVernacularAudioBriefing(script, language);
      return result;
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : 'Failed to synthesize walkthrough chapter voiceover.'
      );
      return null;
    }
  };

  /**
   * Calls `/api/intake/extract` to parse a meter/receipt photo and/or operator
   * note into strict JSON telemetry via `gemini-4-hydrogen`.
   *
   * @param params - Photo data URL, vernacular note, and preferred language.
   * @returns ExtractedTelemetryResult or null on failure.
   */
  const handleExtractTelemetry = async (params: {
    imageDataUrl?: string;
    operatorNote?: string;
    preferredLanguage: SupportedLanguage;
  }): Promise<ExtractedTelemetryResult | null> => {
    logFunctionCall('App.handleExtractTelemetry', {
      hasImage: Boolean(params.imageDataUrl),
      noteLength: params.operatorNote?.length ?? 0,
    });
    setApiError('');
    setIsExtracting(true);
    try {
      const result = await requestIntakeExtraction(params);
      setLastExtraction(result);
      return result;
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'Multimodal extraction failed.'
      );
      return null;
    } finally {
      setIsExtracting(false);
    }
  };

  /**
   * Calls `/api/intake/transcribe` to transcribe an operator's recorded voice
   * note via `gemini-3.5-transcribe`.
   *
   * @param audioDataUrl - Base64 audio recording from MediaRecorder.
   * @param preferredLanguage - Language hint.
   * @returns Transcribed string or null on failure.
   */
  const handleTranscribeVoice = async (
    audioDataUrl: string,
    preferredLanguage: SupportedLanguage
  ): Promise<string | null> => {
    logFunctionCall('App.handleTranscribeVoice', { preferredLanguage });
    setApiError('');
    setIsTranscribing(true);
    try {
      const result = await requestVoiceTranscription(audioDataUrl, preferredLanguage);
      return result.transcript;
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'Voice transcription failed.'
      );
      return null;
    } finally {
      setIsTranscribing(false);
    }
  };

  /**
   * Applies extracted multimodal fields onto the live telemetry state, switches
   * to the Command Center, and immediately triggers the live load orchestrator.
   *
   * @param extracted - Extracted partial TelemetrySnapshot fields.
   */
  const handleApplyExtractedAndRun = (extracted: Partial<TelemetrySnapshot>) => {
    logFunctionCall('App.handleApplyExtractedAndRun', { extracted });
    const merged: TelemetrySnapshot = {
      ...telemetry,
      ...extracted,
    };
    setTelemetry(merged);
    setActiveTab('command');
    void handleRunLoadAgent(merged, language);
  };

  /**
   * Fetches genuine live Gemini AI crop harvest shelf-life suggestions from
   * `/api/report/shelf-life-suggestions`, records the call in the Reasoning
   * Trace, and downloads the enriched print-ready A4 PDF snapshot containing
   * suggested shelf-life extension parameters, genuine AI guidance, visual
   * battery degradation forecast, load schedule, and Decision Gate summary.
   */
  const handleDownloadReport = async () => {
    logFunctionCall('App.handleDownloadReport', {
      fpoName: telemetry.fpoName,
      cropType: telemetry.cropType,
      hasDecisionGate: Boolean(decisionGate),
      hasAgentResult: Boolean(agentResult),
    });

    setIsGeneratingReport(true);
    setReportNotice('');

    let shelfLifeAiAdvisory = null;
    let shelfLifeAiError: string | undefined;

    try {
      shelfLifeAiAdvisory = await requestShelfLifeAiSuggestions(
        telemetry,
        language,
        groundedAdvisory
      );
    } catch (error) {
      shelfLifeAiError =
        error instanceof Error
          ? error.message
          : 'Live Gemini AI shelf-life service was unavailable.';
      setApiError(
        `Live AI shelf-life suggestions could not be fetched (${shelfLifeAiError}). Exporting offline PDF with deterministic shelf-life parameters.`
      );
    }

    try {
      const snapshot = downloadFpoSnapshotPdf({
        telemetry,
        thermal: liveThermal,
        tariffSolar: liveTariffSolar,
        loadSchedule: liveLoadSchedule,
        batteryDegradation: liveBatteryDegradation,
        decisionGate,
        approvalState,
        agentResult,
        groundedAdvisory,
        shelfLifeAiAdvisory,
        shelfLifeAiError,
        language,
      });

      const noticeMsg = shelfLifeAiAdvisory
        ? `Downloaded ${snapshot.filename} (includes ${shelfLifeAiAdvisory.suggestions.length} live ${shelfLifeAiAdvisory.modelUsed} shelf-life suggestions)`
        : `Downloaded ${snapshot.filename} (offline deterministic shelf-life parameters)`;
      setReportNotice(noticeMsg);
      window.setTimeout(() => {
        setReportNotice((current) => (current === noticeMsg ? '' : current));
      }, 8000);
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : 'Unable to generate offline PDF snapshot.'
      );
    } finally {
      setIsGeneratingReport(false);
    }
  };

  /**
   * Calls `/api/grounding/advisory` to fetch live Google Search grounded
   * regional mandi prices, heatwave alerts, and feeder news via `gemini-4-hydrogen`.
   */
  const handleFetchGroundedAdvisory = async () => {
    logFunctionCall('App.handleFetchGroundedAdvisory', {
      district: telemetry.district,
      cropType: telemetry.cropType,
      language,
    });
    setApiError('');
    setIsFetchingAdvisory(true);
    try {
      const result = await requestGroundedAdvisory(telemetry, language);
      setGroundedAdvisory(result);
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : 'Live Google Search grounding advisory failed.'
      );
    } finally {
      setIsFetchingAdvisory(false);
    }
  };

  /**
   * Executes a verified hands-free voice command dispatched by the Gemini Live
   * API Support Agent (`gemini-3.8-live`) directly against live application state.
   *
   * @param command - Sanitized LiveVoiceCommandEvent emitted from server bridge.
   */
  const handleExecuteVoiceCommand = (command: LiveVoiceCommandEvent) => {
    logFunctionCall('App.handleExecuteVoiceCommand', {
      name: command.name,
      args: command.args,
    });

    setVoiceCommandNotice(command.humanSummary);
    window.setTimeout(() => {
      setVoiceCommandNotice((current) =>
        current === command.humanSummary ? '' : current
      );
    }, 6000);

    switch (command.name) {
      case 'navigate_workspace_tab': {
        const tab = command.args.tab as WorkspaceTab;
        setActiveTab(tab);
        break;
      }
      case 'select_fpo_preset': {
        const presetId = String(command.args.presetId ?? '');
        handleSelectPreset(presetId);
        break;
      }
      case 'update_telemetry_parameter': {
        const patch = command.args.patch as Partial<TelemetrySnapshot>;
        if (patch) {
          handleUpdateTelemetry(patch);
        }
        break;
      }
      case 'set_operator_language': {
        const nextLang = command.args.language as SupportedLanguage;
        setLanguage(nextLang);
        break;
      }
      case 'run_load_agent': {
        setActiveTab('command');
        void handleRunLoadAgent();
        break;
      }
      case 'run_decision_gate': {
        setActiveTab('command');
        void handleRunDecisionGate();
        break;
      }
      case 'download_fpo_report': {
        void handleDownloadReport();
        break;
      }
      case 'open_technician_scheduler': {
        setActiveTab('command');
        setIsTechSchedulerOpen(true);
        break;
      }
    }
  };

  /**
   * Sends one user message through the multi-turn Gemini FPO Operations Advisor
   * chat route (`/api/chat`) while preserving full conversation history.
   *
   * @param text - User message text.
   */
  const handleSendChatMessage = async (text: string) => {
    logFunctionCall('App.handleSendChatMessage', {
      length: text.length,
      modelChoice: chatModelChoice,
      useSearch: chatUseSearch,
    });
    setApiError('');

    const priorHistory = chatMessages.map((msg) => ({
      role: msg.role,
      text: msg.text,
    }));

    const userMsg: ChatTurnMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setIsSendingChat(true);

    try {
      const reply = await requestAdvisorChatTurn({
        message: text,
        history: priorHistory,
        telemetry,
        loadSchedule: liveLoadSchedule,
        decisionGate,
        language,
        modelChoice: chatModelChoice,
        useSearchGrounding:
          chatUseSearch && chatModelChoice === 'gemini-4-hydrogen',
      });

      const assistantMsg: ChatTurnMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: reply.reply,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        modelUsed: reply.modelUsed,
        durationMs: reply.durationMs,
        sources: reply.sources,
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'FPO Advisor chat turn failed.'
      );
    } finally {
      setIsSendingChat(false);
    }
  };

  return (
    <AppMotionProvider>
      <div className="min-h-screen flex flex-col bg-[#f6f7f9] text-slate-900">
      <TopNavBar
        activeTab={activeTab}
        language={language}
        onSelectTab={(tab) => {
          logFunctionCall('App.setActiveTab', { tab });
          setActiveTab(tab);
        }}
        onRunAgent={() => {
          if (activeTab !== 'command') {
            setActiveTab('command');
          }
          void handleRunLoadAgent();
        }}
        isRunningAgent={isRunningAgent}
      />

      {activeTab === 'twin3d' ? (
        <main className="flex-1 w-full relative">
          {apiError && (
            <div
              role="alert"
              className="absolute top-3 left-3 sm:top-4 sm:left-4 z-30 max-w-md flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-950 shadow-lg"
            >
              <div className="flex items-start gap-2 text-xs sm:text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" aria-hidden="true" />
                <span>{apiError}</span>
              </div>
              <button
                type="button"
                onClick={() => setApiError('')}
                aria-label="Dismiss error banner"
                className="p-1 text-red-700 hover:text-red-950 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <div
            role="group"
            aria-label={copy.commandCenter.languageLabel}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 inline-flex items-center gap-1 p-1 rounded-xl border border-slate-700/80 shadow-lg"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
          >
            {LANGUAGE_CODES.map((code) => {
              const active = language === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    logFunctionCall('App.setLanguage', { lang: code });
                    setLanguage(code);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {APP_CONFIG.languages[code].nativeLabel}
                </button>
              );
            })}
          </div>
          <MicroGrid3DView
            telemetry={telemetry}
            thermal={liveThermal}
            loadSchedule={liveLoadSchedule}
            language={language}
          />
        </main>
      ) : (
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6">
          {/* Clean Global Workspace Bar: Active FPO Site + Instant Full-Page Language Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] px-4 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-orange-600 shrink-0" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                {copy.controls.presetNames[activePresetId] ?? telemetry.fpoName}
                <span className="font-normal text-slate-500"> · {telemetry.district}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto max-w-full">
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 shrink-0">
                <Globe className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>{copy.commandCenter.languageLabel}:</span>
              </span>
              <div
                role="group"
                aria-label={copy.commandCenter.languageLabel}
                data-testid="global-language-switcher"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl overflow-x-auto no-scrollbar max-w-full"
              >
                {LANGUAGE_CODES.map((code) => {
                  const active = language === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      data-testid={`lang-btn-${code}`}
                      aria-pressed={active}
                      onClick={() => {
                        logFunctionCall('App.setLanguage', { lang: code });
                        setLanguage(code);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer min-h-[32px] ${
                        active
                          ? 'bg-slate-950 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-950 hover:bg-white/70'
                      }`}
                    >
                      {APP_CONFIG.languages[code].nativeLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Global API Error Banner */}
          {apiError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-950"
            >
              <div className="flex items-start gap-2.5 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" aria-hidden="true" />
                <span>{apiError}</span>
              </div>
              <button
                type="button"
                onClick={() => setApiError('')}
                aria-label="Dismiss error banner"
                className="p-1 text-red-700 hover:text-red-950 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Live Voice Command Execution Confirmation Strip */}
          {voiceCommandNotice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-slate-950 text-white text-xs font-medium shadow-xs"
            >
              <div className="flex items-center gap-2">
                <Mic className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
                <span>
                  {copy.commandCenter.liveVoiceCommandPrefix}: {voiceCommandNotice}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setVoiceCommandNotice('')}
                aria-label="Dismiss voice command notice"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <WorkspaceTabTransition
            tabKey={activeTab}
            delegatesToPanels={activeTab === 'command'}
          >
            {activeTab === 'command' && (
              <div className="space-y-6">
                {/* Command Center Title & Primary Export Action */}
                <DashboardPanelReveal order={0} panelId="command-hero">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-1">
                    <div className="space-y-1.5">
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight leading-tight">
                        {copy.commandCenter.title}
                      </h1>
                      <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                        {copy.commandCenter.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDownloadReport()}
                        disabled={isGeneratingReport}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-white hover:bg-slate-50 disabled:opacity-60 disabled:cursor-wait border border-slate-200/90 rounded-xl transition-colors whitespace-nowrap cursor-pointer min-h-[42px] shadow-[0_1px_2px_rgba(15,23,42,0.05)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                      >
                        {isGeneratingReport ? (
                          <Loader2 className="w-4 h-4 animate-spin text-orange-600" aria-hidden="true" />
                        ) : reportNotice ? (
                          <Check className="w-4 h-4 text-teal-700" aria-hidden="true" />
                        ) : (
                          <Download className="w-4 h-4 text-orange-600" aria-hidden="true" />
                        )}
                        <span>
                          {isGeneratingReport
                            ? copy.actions.generatingReport
                            : copy.actions.downloadReport}
                        </span>
                      </button>
                    </div>
                  </div>
                </DashboardPanelReveal>

                {reportNotice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-teal-50 border border-teal-200 text-xs font-medium text-teal-900"
                  >
                    <span>
                      {copy.commandCenter.reportReadyPrefix}: {reportNotice}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReportNotice('')}
                      aria-label="Dismiss download confirmation"
                      className="text-teal-700 hover:text-teal-950 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {/* User Guide Walkthrough Video directly below Command Center heading */}
                <DashboardPanelReveal order={1} panelId="command-video-intro">
                  <CommandCenterVideoIntro
                    language={language}
                    onOpenFullGuide={() => {
                      logFunctionCall('App.openGuideFromCommandCenter', {});
                      setActiveTab('guide');
                    }}
                    onGenerateVoiceover={handleGenerateGuideVoiceover}
                  />
                </DashboardPanelReveal>

                <DashboardPanelReveal order={2} panelId="command-maintenance-alert">
                  <BatteryMaintenanceAlertBanner
                    alert={liveMaintenanceAlert}
                    degradation={liveBatteryDegradation}
                    telemetry={telemetry}
                    scheduledVisit={activeScheduledVisit}
                    language={language}
                    onOpenScheduler={() => {
                      logFunctionCall('App.openTechnicianScheduler', {
                        fpoName: telemetry.fpoName,
                        daysToMaintenance: liveMaintenanceAlert.daysToMaintenance,
                      });
                      setIsTechSchedulerOpen(true);
                    }}
                  />
                </DashboardPanelReveal>

                <DashboardPanelReveal order={3} panelId="command-telemetry-controls">
                  <TelemetryControlPanel
                    telemetry={telemetry}
                    activePresetId={activePresetId}
                    language={language}
                    onSelectPreset={handleSelectPreset}
                    onUpdateTelemetry={handleUpdateTelemetry}
                    onRunFastTriage={() => void handleRunFastTriage()}
                    isTriaging={isTriaging}
                    triageResult={triageResult}
                  />
                </DashboardPanelReveal>

                <DashboardPanelReveal order={4} panelId="command-thermal-solar-charts">
                  <ThermalSolarChart
                    thermal={liveThermal}
                    tariffSolar={liveTariffSolar}
                    degradation={liveBatteryDegradation}
                    language={language}
                  />
                </DashboardPanelReveal>

                <DashboardPanelReveal order={5} panelId="command-regional-performance">
                  <RegionalPerformancePanel
                    activePresetId={activePresetId}
                    activeTelemetry={telemetry}
                    language={language}
                    onSelectSite={handleSelectPreset}
                  />
                </DashboardPanelReveal>

                <DashboardPanelReveal order={6} panelId="command-decision-gate">
                  <DecisionGatePanel
                    decisionGate={decisionGate}
                    approvalState={approvalState}
                    isRunningGate={isRunningGate}
                    language={language}
                    onRunDecisionGate={() => void handleRunDecisionGate()}
                    onApproveDispatch={() => {
                      logFunctionCall('App.approveDispatch', { fpoName: telemetry.fpoName });
                      setApprovalState({
                        status: 'APPROVED',
                        updatedAt: new Date().toLocaleTimeString(),
                      });
                    }}
                    onHoldDispatch={() => {
                      logFunctionCall('App.holdDispatch', { fpoName: telemetry.fpoName });
                      setApprovalState({
                        status: 'HELD',
                        updatedAt: new Date().toLocaleTimeString(),
                      });
                    }}
                  />
                </DashboardPanelReveal>

                <DashboardPanelReveal order={7} panelId="command-dispatch-cards">
                  <DispatchCardsPanel
                    agentResult={agentResult}
                    telemetry={telemetry}
                    liveThermal={liveThermal}
                    liveTariffSolar={liveTariffSolar}
                    liveLoadSchedule={liveLoadSchedule}
                    language={language}
                    isRunningAgent={isRunningAgent}
                    onRunAgent={() => void handleRunLoadAgent()}
                    onGenerateAudio={(script) => void handleGenerateAudio(script)}
                    isGeneratingAudio={isGeneratingAudio}
                    audioBriefing={audioBriefing}
                  />
                </DashboardPanelReveal>

                <DashboardPanelReveal order={8} panelId="command-search-grounding">
                  <SearchGroundingPanel
                    telemetry={telemetry}
                    language={language}
                    advisory={groundedAdvisory}
                    isLoading={isFetchingAdvisory}
                    onFetchAdvisory={() => void handleFetchGroundedAdvisory()}
                  />
                </DashboardPanelReveal>
              </div>
            )}

            {activeTab === 'guide' && (
              <OperatorGuideView
                language={language}
                onNavigateToTab={(tab) => {
                  logFunctionCall('App.navigateFromGuide', { tab });
                  setActiveTab(tab);
                }}
                onGenerateVoiceover={handleGenerateGuideVoiceover}
              />
            )}

            {activeTab === 'map' && (
              <MandiMapView telemetry={telemetry} language={language} />
            )}

            {activeTab === 'intake' && (
              <MultimodalIntakeView
                language={language}
                onExtractTelemetry={handleExtractTelemetry}
                onTranscribeVoice={handleTranscribeVoice}
                onApplyExtractedAndRun={handleApplyExtractedAndRun}
                isExtracting={isExtracting}
                isTranscribing={isTranscribing}
                lastExtraction={lastExtraction}
              />
            )}
          </WorkspaceTabTransition>
        </main>
      )}

      {activeTab !== 'twin3d' && (
        <footer className="border-t border-slate-200/80 bg-white mt-12">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 lg:pr-64 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 text-center sm:text-left">
            <span className="font-semibold text-slate-700">{copy.footer.left}</span>
            <span>{copy.footer.right}</span>
          </div>
        </footer>
      )}

      <FpoAdvisorChatDrawer
        isOpen={chatOpen}
        onToggleOpen={setChatOpen}
        messages={chatMessages}
        isSending={isSendingChat}
        modelChoice={chatModelChoice}
        useSearchGrounding={chatUseSearch}
        onChangeModel={setChatModelChoice}
        onToggleSearchGrounding={setChatUseSearch}
        onSendMessage={(text) => void handleSendChatMessage(text)}
        onClearHistory={() => setChatMessages([])}
        onExecuteVoiceCommand={handleExecuteVoiceCommand}
        telemetry={telemetry}
        language={language}
      />

      <TechnicianVisitSchedulerModal
        isOpen={isTechSchedulerOpen}
        alert={liveMaintenanceAlert}
        degradation={liveBatteryDegradation}
        telemetry={telemetry}
        existingVisit={activeScheduledVisit}
        onClose={() => setIsTechSchedulerOpen(false)}
        onConfirmVisit={(visit) => {
          logFunctionCall('App.confirmTechnicianVisit', {
            ticketId: visit.ticketId,
            fpoName: visit.fpoName,
            preferredDateIso: visit.preferredDateIso,
            timeSlot: visit.timeSlot,
          });
          setScheduledVisitsByFpo((prev) => ({
            ...prev,
            [visit.fpoName]: visit,
          }));
          setIsTechSchedulerOpen(false);
        }}
      />
      </div>
    </AppMotionProvider>
  );
}
