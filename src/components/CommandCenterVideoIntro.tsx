/**
 * ============================================================================
 * FEATURE: Command Center Inline User Guide Walkthrough Video
 * ============================================================================
 * Embeds a clean, self-explanatory interactive walkthrough video card directly
 * below the Command Center heading so new operators, FPO managers, and farmers
 * can watch how GraminShakti AI works immediately upon arrival.
 *
 * Fully localized in English, Hindi, Kannada, and Marathi via `getUiCopy`, and
 * engineered for seamless responsive layout on mobile (`390px`), tablet
 * (`768px`), and desktop (`1440px`).
 *
 * Use Cases:
 * 1. Playing the 4-chapter narrated walkthrough directly on Command Center.
 * 2. Switching chapters or jumping to the full User Guide workspace in 1 tap.
 * 3. Collapsing/expanding the walkthrough card to focus solely on live charts.
 * ============================================================================
 */

import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import type {
  AudioBriefingResult,
  SupportedLanguage,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import {
  WALKTHROUGH_CHAPTERS,
  formatSecondsToClock,
  getActiveCueForTime,
} from '../utils/operatorGuideContent';
import { GUIDE_VISUAL_ASSETS } from '../utils/operatorGuideMedia';
import { getUiCopy } from '../utils/uiTranslations';
import { renderWalkthroughFrame } from '../utils/walkthroughCanvasRenderer';

interface CommandCenterVideoIntroProps {
  language: SupportedLanguage;
  onOpenFullGuide: () => void;
  onGenerateVoiceover: (script: string) => Promise<AudioBriefingResult | null>;
}

const COMPACT_PLAYER_WIDTH = 960;
const COMPACT_PLAYER_HEIGHT = 540;

/**
 * Renders the compact, fully localized interactive Quick-Start Walkthrough
 * Video card placed directly below the Command Center heading.
 *
 * @param props - Active language, full-guide navigation callback, and TTS helper.
 * @returns Responsive walkthrough video section JSX element.
 */
export function CommandCenterVideoIntro({
  language,
  onOpenFullGuide,
  onGenerateVoiceover,
}: CommandCenterVideoIntroProps) {
  const copy = getUiCopy(language);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    WALKTHROUGH_CHAPTERS[0].id
  );
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoadingVoiceover, setIsLoadingVoiceover] = useState<boolean>(false);
  const [voiceoverAudio, setVoiceoverAudio] = useState<AudioBriefingResult | null>(
    null
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const [imageReadyTick, setImageReadyTick] = useState<number>(0);
  const lastFrameTsRef = useRef<number | null>(null);

  const activeChapter = useMemo(
    () =>
      WALKTHROUGH_CHAPTERS.find((c) => c.id === selectedChapterId) ??
      WALKTHROUGH_CHAPTERS[0],
    [selectedChapterId]
  );

  const localizedChapter =
    copy.videoIntro.chapters[activeChapter.id] ??
    copy.videoIntro.chapters['ch-how-it-works'];

  const renderableChapter = useMemo(
    () => ({
      ...activeChapter,
      title: localizedChapter.title,
      summary: localizedChapter.summary,
      cues: activeChapter.cues.map((cue, idx) => ({
        ...cue,
        shortTitle: localizedChapter.steps[idx]?.title ?? cue.shortTitle,
        caption: localizedChapter.steps[idx]?.caption ?? cue.caption,
      })),
    }),
    [activeChapter, localizedChapter]
  );

  const totalDurationSec = activeChapter.durationSec;

  const activeCue = useMemo(
    () => getActiveCueForTime(renderableChapter, elapsedSec),
    [renderableChapter, elapsedSec]
  );

  // Preload active chapter reference visual onto an offscreen HTMLImageElement
  useEffect(() => {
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
  }, [activeChapter.imageKey]);

  const renderCanvasFrame = useCallback(
    (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      renderWalkthroughFrame(
        ctx,
        COMPACT_PLAYER_WIDTH,
        COMPACT_PLAYER_HEIGHT,
        renderableChapter,
        timeSec,
        loadedImageRef.current
      );
    },
    [renderableChapter]
  );

  useEffect(() => {
    if (isExpanded) {
      renderCanvasFrame(elapsedSec);
    }
  }, [renderCanvasFrame, elapsedSec, isExpanded, imageReadyTick]);

  // Smooth playback clock while playing
  useEffect(() => {
    if (!isPlaying || !isExpanded) {
      lastFrameTsRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (ts: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = ts;
      }
      const dtSec = Math.min(0.1, (ts - lastFrameTsRef.current) / 1000);
      lastFrameTsRef.current = ts;

      setElapsedSec((prev) => {
        const next = prev + dtSec;
        if (next >= totalDurationSec) {
          setIsPlaying(false);
          return totalDurationSec;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, isExpanded, totalDurationSec]);

  const handleSelectChapter = (chapterId: string) => {
    logFunctionCall('CommandCenterVideoIntro.selectChapter', { chapterId });
    setSelectedChapterId(chapterId);
    setElapsedSec(0);
    setIsPlaying(false);
    setVoiceoverAudio(null);
  };

  const handleTogglePlay = () => {
    logFunctionCall('CommandCenterVideoIntro.togglePlay', {
      chapterId: activeChapter.id,
      nextPlaying: !isPlaying,
    });
    if (elapsedSec >= totalDurationSec - 0.1) {
      setElapsedSec(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleListenVoiceover = async () => {
    logFunctionCall('CommandCenterVideoIntro.listenVoiceover', {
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

  return (
    <section
      aria-label={copy.videoIntro.heading}
      className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden"
    >
      {/* Clean Header Bar */}
      <div className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-sm sm:text-base font-bold text-slate-950 tracking-tight">
            {copy.videoIntro.heading}
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {copy.videoIntro.subheading}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              logFunctionCall('CommandCenterVideoIntro.openFullGuide', {});
              onOpenFullGuide();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:text-orange-800 hover:bg-orange-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[36px]"
          >
            <span>{copy.videoIntro.openFullGuide}</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              logFunctionCall('CommandCenterVideoIntro.toggleExpanded', {
                nextExpanded: !isExpanded,
              });
              setIsExpanded((prev) => !prev);
            }}
            aria-expanded={isExpanded}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[36px]"
          >
            <span>{isExpanded ? copy.videoIntro.hideVideo : copy.videoIntro.watchVideo}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Left 5 cols: 16:9 Interactive Video Canvas & Transport */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-200/80 aspect-video">
              <canvas
                ref={canvasRef}
                width={COMPACT_PLAYER_WIDTH}
                height={COMPACT_PLAYER_HEIGHT}
                data-testid="command-center-guide-video"
                data-chapter={activeChapter.id}
                data-playing={isPlaying ? 'true' : 'false'}
                aria-label={`${copy.videoIntro.heading}: ${localizedChapter.title}`}
                className="w-full h-full block"
              />
              {!isPlaying && elapsedSec === 0 && (
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={copy.videoIntro.playWalkthrough}
                  className="absolute inset-0 flex items-center justify-center bg-slate-950/20 hover:bg-slate-950/35 transition-colors cursor-pointer group"
                >
                  <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 group-hover:bg-orange-700 text-white text-xs sm:text-sm font-semibold shadow-lg transition-colors">
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>{copy.videoIntro.playWalkthrough}</span>
                  </span>
                </button>
              )}
            </div>

            {/* Clean Transport Bar */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copy.videoIntro.pause}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>{copy.videoIntro.play}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setElapsedSec(0);
                  setIsPlaying(true);
                }}
                aria-label="Restart walkthrough video"
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-950 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <span className="text-[11px] font-mono tabular-nums text-slate-600 whitespace-nowrap shrink-0">
                {formatSecondsToClock(elapsedSec)}
              </span>

              <input
                type="range"
                min={0}
                max={totalDurationSec}
                step={0.1}
                value={elapsedSec}
                onChange={(e) => {
                  setIsPlaying(false);
                  setElapsedSec(Number(e.target.value));
                }}
                aria-label="Walkthrough video timeline"
                className="flex-1 min-w-[60px] cursor-pointer"
              />

              <button
                type="button"
                onClick={() => void handleListenVoiceover()}
                disabled={isLoadingVoiceover}
                aria-label={`${copy.videoIntro.voice} (${APP_CONFIG.languages[language].nativeLabel})`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer min-h-[34px]"
              >
                {isLoadingVoiceover ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-600" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                )}
                <span>{copy.videoIntro.voice}</span>
              </button>
            </div>

            {voiceoverAudio && (
              <audio
                controls
                src={`data:${voiceoverAudio.mimeType};base64,${voiceoverAudio.audioBase64}`}
                className="w-full h-9"
              />
            )}
          </div>

          {/* Right 7 cols: Chapter Selector + Clean 2x2 Step Grid */}
          <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
            <div className="space-y-3">
              <div
                role="tablist"
                aria-label="Walkthrough video chapters"
                className="flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 rounded-xl w-full sm:w-fit"
              >
                {WALKTHROUGH_CHAPTERS.map((chapter) => {
                  const isSelected = chapter.id === activeChapter.id;
                  const label =
                    copy.videoIntro.chapters[chapter.id]?.shortTab ?? chapter.title;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => handleSelectChapter(chapter.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-bold text-slate-950 tracking-tight">
                  {localizedChapter.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {localizedChapter.summary}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {renderableChapter.cues.map((cue) => {
                const isActiveCue = cue.stepNumber === activeCue.stepNumber;
                return (
                  <button
                    key={`${activeChapter.id}-step-${cue.stepNumber}`}
                    type="button"
                    onClick={() => {
                      setElapsedSec(cue.startSec);
                      setIsPlaying(true);
                    }}
                    className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                      isActiveCue
                        ? 'bg-orange-50/70 border-orange-200 text-slate-950'
                        : 'bg-slate-50/70 border-slate-200/70 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-950 leading-snug">
                        {cue.shortTitle}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {formatSecondsToClock(cue.startSec)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {cue.caption}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
