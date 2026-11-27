/**
 * ============================================================================
 * FEATURE: Interactive Self-Explanatory Video Walkthrough Player
 * ============================================================================
 * Plays 4 role-focused, animated, captioned walkthrough chapters explaining
 * how GraminShakti AI works and how operators, FPO managers, and farmers use
 * each capability effectively.
 *
 * Use Cases:
 * 1. Playing and scrubbing smoothly through 4 timed video chapters rendered
 *    over high-resolution generated field reference visuals.
 * 2. Clicking any step cue card to jump directly to that timestamp or jumping
 *    straight into the live workspace tab demonstrated in that chapter.
 * 3. Generating optional spoken narration via the app's existing vernacular
 *    TTS endpoint (`gemini-3.8-flash-lite-tts`) and exporting any chapter as
 *    an offline `.webm` training video file via `MediaRecorder`.
 * ============================================================================
 */

import {
  ArrowUpRight,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import type {
  AudioBriefingResult,
  SupportedLanguage,
  WalkthroughChapter,
  WorkspaceTab,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import {
  formatSecondsToClock,
  getActiveCueForTime,
} from '../utils/operatorGuideContent';
import { GUIDE_VISUAL_ASSETS } from '../utils/operatorGuideMedia';
import { renderWalkthroughFrame } from '../utils/walkthroughCanvasRenderer';

interface OperatorWalkthroughPlayerProps {
  chapters: WalkthroughChapter[];
  language: SupportedLanguage;
  onNavigateToTab: (tab: Exclude<WorkspaceTab, 'guide'>) => void;
  onGenerateVoiceover: (script: string) => Promise<AudioBriefingResult | null>;
}

const PLAYER_WIDTH = 960;
const PLAYER_HEIGHT = 540;

/**
 * Renders the self-explanatory interactive animated video walkthrough player
 * with chapter switcher, step cue panel, vernacular audio narration, and
 * offline `.webm` video export.
 *
 * @param props - Filtered chapters, operator language, navigation, and TTS handler.
 * @returns Video walkthrough section JSX element.
 */
export function OperatorWalkthroughPlayer({
  chapters,
  language,
  onNavigateToTab,
  onGenerateVoiceover,
}: OperatorWalkthroughPlayerProps) {
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    chapters[0]?.id ?? ''
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isExportingWebm, setIsExportingWebm] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [isLoadingVoiceover, setIsLoadingVoiceover] = useState<boolean>(false);
  const [voiceoverAudio, setVoiceoverAudio] = useState<AudioBriefingResult | null>(
    null
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const [imageReadyTick, setImageReadyTick] = useState<number>(0);

  const activeChapter =
    chapters.find((c) => c.id === selectedChapterId) ?? chapters[0];

  // Keep selectedChapterId synced when audience filter narrows the list
  useEffect(() => {
    if (!chapters.some((c) => c.id === selectedChapterId) && chapters[0]) {
      setSelectedChapterId(chapters[0].id);
      setElapsedSec(0);
      setIsPlaying(false);
      setVoiceoverAudio(null);
    }
  }, [chapters, selectedChapterId]);

  // Preload active chapter reference visual onto an offscreen HTMLImageElement
  useEffect(() => {
    if (!activeChapter) return;
    const asset = GUIDE_VISUAL_ASSETS[activeChapter.imageKey];
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImageRef.current = img;
      setImageReadyTick((t) => t + 1);
    };
    img.onerror = () => {
      loadedImageRef.current = null;
      setImageReadyTick((t) => t + 1);
    };
    img.src = asset.src;
  }, [activeChapter?.imageKey]);

  // Smooth requestAnimationFrame clock when playing
  useEffect(() => {
    if (!isPlaying || !activeChapter) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dtSec = ((now - lastTs) / 1000) * playbackSpeed;
      lastTs = now;
      setElapsedSec((prev) => {
        const next = prev + dtSec;
        if (next >= activeChapter.durationSec) {
          setIsPlaying(false);
          return activeChapter.durationSec;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, playbackSpeed, activeChapter]);

  // Paint canvas whenever frame time, chapter, or image changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeChapter) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderWalkthroughFrame(
      ctx,
      PLAYER_WIDTH,
      PLAYER_HEIGHT,
      activeChapter,
      elapsedSec,
      loadedImageRef.current
    );
  }, [activeChapter, elapsedSec, imageReadyTick]);

  if (!activeChapter) {
    return null;
  }

  const activeCue = getActiveCueForTime(activeChapter, elapsedSec);

  const handleTogglePlay = () => {
    logFunctionCall('OperatorWalkthroughPlayer.handleTogglePlay', {
      chapterId: activeChapter.id,
      wasPlaying: isPlaying,
      elapsedSec: Number(elapsedSec.toFixed(1)),
    });
    if (!isPlaying && elapsedSec >= activeChapter.durationSec - 0.1) {
      setElapsedSec(0);
    }
    setIsPlaying((prev) => !prev);
  };

  const handleSelectChapter = (chapterId: string) => {
    logFunctionCall('OperatorWalkthroughPlayer.handleSelectChapter', { chapterId });
    setSelectedChapterId(chapterId);
    setElapsedSec(0);
    setIsPlaying(false);
    setVoiceoverAudio(null);
    setExportStatus('');
  };

  const handleListenVoiceover = async () => {
    logFunctionCall('OperatorWalkthroughPlayer.handleListenVoiceover', {
      chapterId: activeChapter.id,
      language,
    });
    setIsLoadingVoiceover(true);
    try {
      const audio = await onGenerateVoiceover(activeChapter.voiceoverScriptEn);
      if (audio) {
        setVoiceoverAudio(audio);
      }
    } finally {
      setIsLoadingVoiceover(false);
    }
  };

  const handleExportChapterWebm = async () => {
    logFunctionCall('OperatorWalkthroughPlayer.handleExportChapterWebm', {
      chapterId: activeChapter.id,
    });
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setExportStatus(
        'Offline .webm export is not supported in this browser; play directly above.'
      );
      return;
    }

    setIsPlaying(false);
    setIsExportingWebm(true);
    setExportStatus('Rendering chapter video...');

    try {
      const stream = canvas.captureStream(APP_CONFIG.operatorGuide.exportFps);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start();

      // Render a crisp 8-second accelerated export covering all 4 steps
      const exportDurationMs = 8000;
      const startMs = performance.now();
      const ctx = canvas.getContext('2d');

      await new Promise<void>((resolve) => {
        const step = () => {
          const elapsedMs = performance.now() - startMs;
          const fraction = Math.min(1, elapsedMs / exportDurationMs);
          const mappedSec = fraction * activeChapter.durationSec;
          if (ctx) {
            renderWalkthroughFrame(
              ctx,
              PLAYER_WIDTH,
              PLAYER_HEIGHT,
              activeChapter,
              mappedSec,
              loadedImageRef.current
            );
          }
          setElapsedSec(mappedSec);
          if (fraction < 1) {
            window.requestAnimationFrame(step);
          } else {
            resolve();
          }
        };
        window.requestAnimationFrame(step);
      });

      recorder.stop();
      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `graminshakti-${activeChapter.id}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setExportStatus(`Downloaded graminshakti-${activeChapter.id}.webm`);
    } catch {
      setExportStatus('Unable to export .webm video in this browser environment.');
    } finally {
      setIsExportingWebm(false);
    }
  };

  return (
    <section
      aria-label="Interactive Self-Explanatory Video Walkthrough"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
    >
      {/* Header & Chapter Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-orange-700 font-mono">
            Interactive Video Walkthrough · 4 Self-Explanatory Chapters
          </p>
          <h2 className="text-xl font-bold text-slate-950 tracking-tight">
            {activeChapter.title}
          </h2>
          <p className="text-sm text-slate-600 max-w-3xl">
            {activeChapter.summary}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            logFunctionCall('OperatorWalkthroughPlayer.jumpToFeature', {
              targetTab: activeChapter.targetTab,
            });
            onNavigateToTab(activeChapter.targetTab);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          <span>{activeChapter.targetTabLabel}</span>
          <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Chapter Selector Tabs */}
      <div
        role="tablist"
        aria-label="Walkthrough video chapters"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"
      >
        {chapters.map((chapter) => {
          const isSelected = chapter.id === activeChapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleSelectChapter(chapter.id)}
              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-slate-950 border-slate-950 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <p
                className={`text-[11px] font-mono tabular-nums ${
                  isSelected ? 'text-orange-300' : 'text-slate-500'
                }`}
              >
                Chapter 0{chapter.chapterNumber} · 00:{chapter.durationSec}
              </p>
              <p className="text-xs font-semibold mt-0.5 line-clamp-2 leading-snug">
                {chapter.title}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main 16:9 Video Canvas + Synchronized Step Cue Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 16:9 Canvas Video Stage & Playback Controls */}
        <div className="lg:col-span-8 space-y-3">
          <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-200 aspect-video">
            <canvas
              ref={canvasRef}
              width={PLAYER_WIDTH}
              height={PLAYER_HEIGHT}
              data-testid="walkthrough-video-canvas"
              data-chapter={activeChapter.id}
              data-playing={isPlaying ? 'true' : 'false'}
              aria-label={`Self-explanatory walkthrough video for ${activeChapter.title}`}
              className="w-full h-full block"
            />
          </div>

          {/* Transport Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={isExportingWebm}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{elapsedSec > 0 && elapsedSec < activeChapter.durationSec ? 'Resume' : 'Play Walkthrough'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setElapsedSec(0);
                  setIsPlaying(true);
                }}
                aria-label="Restart chapter walkthrough"
                className="p-2 rounded-lg text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer min-h-[38px]"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setPlaybackSpeed((prev) => (prev === 1 ? 1.25 : 1))
                }
                aria-label={`Playback speed ${playbackSpeed}x`}
                className="px-2.5 py-2 rounded-lg text-xs font-mono font-semibold tabular-nums text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer min-h-[38px]"
              >
                {playbackSpeed}x
              </button>
            </div>

            {/* Scrubber */}
            <div className="flex items-center gap-2.5 flex-1">
              <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                {formatSecondsToClock(elapsedSec)}
              </span>
              <input
                type="range"
                aria-label="Walkthrough timeline scrubber"
                min={0}
                max={activeChapter.durationSec}
                step={0.1}
                value={Number(elapsedSec.toFixed(1))}
                onChange={(e) => {
                  setIsPlaying(false);
                  setElapsedSec(Number(e.target.value));
                }}
                className="w-full accent-orange-600 cursor-pointer"
              />
              <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                {formatSecondsToClock(activeChapter.durationSec)}
              </span>
            </div>

            {/* Audio Narration & WebM Export */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleListenVoiceover()}
                disabled={isLoadingVoiceover}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer min-h-[38px]"
              >
                {isLoadingVoiceover ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-600" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                )}
                <span>Voiceover</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExportChapterWebm()}
                disabled={isExportingWebm}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer min-h-[38px]"
              >
                {isExportingWebm ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-600" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
                )}
                <span>{isExportingWebm ? 'Exporting...' : 'Download .webm'}</span>
              </button>
            </div>
          </div>

          {exportStatus && (
            <p role="status" className="text-xs font-mono text-teal-800">
              {exportStatus}
            </p>
          )}

          {voiceoverAudio && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-teal-950">
                <p className="font-semibold">
                  Spoken Chapter Narration Ready ({APP_CONFIG.languages[voiceoverAudio.language].nativeLabel})
                </p>
                <p className="text-[11px] text-teal-800 font-mono">
                  {voiceoverAudio.modelUsed} · Voice {voiceoverAudio.voiceName}
                </p>
              </div>
              <audio
                controls
                src={`data:${voiceoverAudio.mimeType};base64,${voiceoverAudio.audioBase64}`}
                className="h-9 max-w-full"
              />
            </div>
          )}
        </div>

        {/* Right: Synchronized 4-Step Walkthrough Cue Breakdown */}
        <div className="lg:col-span-4 space-y-2.5">
          <p className="text-xs font-semibold text-slate-500">
            Click any step to jump to that moment
          </p>
          <div className="space-y-2">
            {activeChapter.cues.map((cue) => {
              const isActive = cue.stepNumber === activeCue.stepNumber;
              return (
                <button
                  key={`${activeChapter.id}-cue-${cue.stepNumber}`}
                  type="button"
                  onClick={() => {
                    logFunctionCall('OperatorWalkthroughPlayer.seekToCue', {
                      chapterId: activeChapter.id,
                      stepNumber: cue.stepNumber,
                    });
                    setElapsedSec(cue.startSec);
                    setIsPlaying(true);
                  }}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                    isActive
                      ? 'bg-orange-50 border-orange-300 text-slate-950'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-950">
                      0{cue.stepNumber}. {cue.shortTitle}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                      {formatSecondsToClock(cue.startSec)}–{formatSecondsToClock(cue.endSec)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {cue.caption}
                  </p>
                  <p className="text-[11px] font-mono text-teal-800">
                    {cue.uiTargetHint}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
