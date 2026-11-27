/**
 * ============================================================================
 * FEATURE: Field Training Photo-to-Video Clip Builder (16:9 & 9:16)
 * ============================================================================
 * Allows FPO managers and cold-room operators to upload a real photo of their
 * inverter, cold storage, or produce crates (or select one of the built-in
 * field reference visuals), write a clear instructional headline and caption,
 * choose `16:9` (Landscape) or `9:16` (Portrait) aspect ratio, preview the
 * smoothly animated clip live, and download a shareable `.webm` video file for
 * offline WhatsApp or village staff training — running 100% locally in the
 * browser without requiring a paid cloud video generation API key.
 *
 * Use Cases:
 * 1. Turning a smartphone photo of a specific FPO breaker panel or thermostat
 *    into a 9:16 vertical training clip for new night-shift operators.
 * 2. Exporting a 16:9 landscape visual SOP clip from field visuals for FPO
 *    cooperative meetings.
 * ============================================================================
 */

import { Download, Film, ImagePlus, Loader2, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import type { ClipAspectRatio, GuideImageKey } from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import {
  validatePhotoClipBuilderInput,
  validateUploadedGuidePhoto,
} from '../utils/operatorGuideContent';
import { GUIDE_VISUAL_ASSETS } from '../utils/operatorGuideMedia';
import { renderPhotoClipFrame } from '../utils/walkthroughCanvasRenderer';

const PRESET_IMAGE_KEYS: GuideImageKey[] = [
  'command_center',
  'multimodal_intake',
  'thermal_microgrid',
  'mandi_dispatch',
];

/**
 * Renders the browser-native Photo-to-Clip Field Explainer Builder with live
 * animated preview and `.webm` download in `16:9` or `9:16`.
 *
 * @returns Field training clip builder section JSX element.
 */
export function PhotoWalkthroughClipBuilder() {
  const [selectedPresetKey, setSelectedPresetKey] =
    useState<GuideImageKey>('multimodal_intake');
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [uploadedPhotoName, setUploadedPhotoName] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');

  const [aspectRatio, setAspectRatio] = useState<ClipAspectRatio>('16:9');
  const [roleLabel, setRoleLabel] = useState<string>('Cold-Room Operator SOP');
  const [title, setTitle] = useState<string>(
    'Snap Solar Inverter LCD Before 14:00 Feeder Cut'
  );
  const [caption, setCaption] = useState<string>(
    'Open Intake, photograph the inverter SOC % readout, tap Extract & Apply, and verify midday solar pre-cooling starts at 12:00.'
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'title' | 'caption' | 'aspectRatio' | 'image', string>>
  >({});

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportMessage, setExportMessage] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgTick, setImgTick] = useState<number>(0);

  const activePhotoSrc =
    uploadedPhotoUrl ?? GUIDE_VISUAL_ASSETS[selectedPresetKey].src;
  const dims = APP_CONFIG.operatorGuide.aspectRatios[aspectRatio];
  const previewScale = aspectRatio === '16:9' ? 0.5 : 0.42;
  const canvasW = Math.round(dims.width * previewScale);
  const canvasH = Math.round(dims.height * previewScale);

  // Clean up object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (uploadedPhotoUrl) {
        URL.revokeObjectURL(uploadedPhotoUrl);
      }
    };
  }, [uploadedPhotoUrl]);

  // Load current photo into an HTMLImageElement for canvas drawing
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setImgTick((t) => t + 1);
    };
    img.onerror = () => {
      imgRef.current = null;
      setImgTick((t) => t + 1);
    };
    img.src = activePhotoSrc;
  }, [activePhotoSrc]);

  // Animate preview progress when playing
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    const durationSec = APP_CONFIG.operatorGuide.photoClipDurationSec;

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setProgress((prev) => {
        const next = prev + dt / durationSec;
        if (next >= 1) {
          setIsPlaying(false);
          return 1;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Repaint frame on state change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderPhotoClipFrame(ctx, canvasW, canvasH, {
      image: imgRef.current,
      title: title.trim() || 'Field Training Clip',
      caption: caption.trim() || 'Add operator guidance caption.',
      roleLabel,
      aspectRatio,
      progress,
    });
  }, [canvasW, canvasH, title, caption, roleLabel, aspectRatio, progress, imgTick]);

  const handlePhotoUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    logFunctionCall('PhotoWalkthroughClipBuilder.handlePhotoUpload', {
      mimeType: file.type,
      sizeBytes: file.size,
    });

    const validationError = validateUploadedGuidePhoto(file.type, file.size);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    setUploadError('');
    setExportMessage('');
    if (uploadedPhotoUrl) {
      URL.revokeObjectURL(uploadedPhotoUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setUploadedPhotoUrl(nextUrl);
    setUploadedPhotoName(file.name);
    setProgress(0);
  };

  const handleExportClip = async () => {
    logFunctionCall('PhotoWalkthroughClipBuilder.handleExportClip', {
      aspectRatio,
      hasUploadedPhoto: Boolean(uploadedPhotoUrl),
    });

    const validation = validatePhotoClipBuilderInput({
      title,
      caption,
      aspectRatio,
      hasImage: Boolean(activePhotoSrc),
    });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});

    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setExportMessage(
        'Direct .webm export is unavailable in this browser; use live preview above.'
      );
      return;
    }

    setIsPlaying(false);
    setIsExporting(true);
    setExportMessage('Encoding animated training clip...');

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
      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start();
      const ctx = canvas.getContext('2d');
      const totalMs = 5000;
      const startMs = performance.now();

      await new Promise<void>((resolve) => {
        const step = () => {
          const frac = Math.min(1, (performance.now() - startMs) / totalMs);
          if (ctx) {
            renderPhotoClipFrame(ctx, canvasW, canvasH, {
              image: imgRef.current,
              title: title.trim(),
              caption: caption.trim(),
              roleLabel,
              aspectRatio,
              progress: frac,
            });
          }
          setProgress(frac);
          if (frac < 1) {
            window.requestAnimationFrame(step);
          } else {
            resolve();
          }
        };
        window.requestAnimationFrame(step);
      });

      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `graminshakti-sop-${aspectRatio.replace(':', 'x')}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setExportMessage(
        `Saved graminshakti-sop-${aspectRatio.replace(':', 'x')}.webm for offline staff sharing.`
      );
    } catch {
      setExportMessage('Could not export .webm clip in this browser.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section
      aria-label="Animate Site Photo into Field Training Clip"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
    >
      <div className="space-y-1 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-bold text-slate-950 tracking-tight">
            Create Custom Field Training Clip (16:9 / 9:16)
          </h2>
        </div>
        <p className="text-sm text-slate-600">
          Upload any cold-room, solar inverter, or produce crate photo from your FPO site—or pick a reference visual—to animate a captioned offline training clip (.webm) for WhatsApp or shift handovers.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-6 space-y-4">
          {/* Upload Photo or Choose Reference Visual */}
          <div className="space-y-2">
            <label
              htmlFor="clip-photo-upload"
              className="block text-xs font-semibold text-slate-700"
            >
              1. Site Photo or Built-In Reference Visual
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="clip-photo-upload"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer min-h-[38px]"
              >
                <ImagePlus className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                <span>Upload Site Photo</span>
              </label>
              <input
                id="clip-photo-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
              {uploadedPhotoName && (
                <span className="text-xs font-mono text-teal-800 truncate max-w-[240px]">
                  Loaded: {uploadedPhotoName}
                </span>
              )}
            </div>
            {uploadError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {uploadError}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {PRESET_IMAGE_KEYS.map((key) => {
                const asset = GUIDE_VISUAL_ASSETS[key];
                const isSelected = !uploadedPhotoUrl && selectedPresetKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      if (uploadedPhotoUrl) {
                        URL.revokeObjectURL(uploadedPhotoUrl);
                        setUploadedPhotoUrl(null);
                        setUploadedPhotoName('');
                      }
                      setSelectedPresetKey(key);
                      setProgress(0);
                    }}
                    className={`rounded-lg overflow-hidden border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-orange-600 ring-2 ring-orange-200'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <img
                      src={asset.src}
                      alt={asset.shortLabel}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-video object-cover block"
                    />
                    <span className="block px-2 py-1 text-[10px] font-medium text-slate-700 truncate bg-slate-50">
                      {asset.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aspect Ratio Switcher */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">
              2. Video Aspect Ratio
            </p>
            <div
              role="group"
              aria-label="Training clip aspect ratio"
              className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit"
            >
              {(['16:9', '9:16'] as ClipAspectRatio[]).map((ratio) => {
                const active = aspectRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => {
                      logFunctionCall('PhotoWalkthroughClipBuilder.setAspectRatio', {
                        ratio,
                      });
                      setAspectRatio(ratio);
                      setProgress(0);
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {APP_CONFIG.operatorGuide.aspectRatios[ratio].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Role Label & Headline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="clip-role-select"
                className="block text-xs font-semibold text-slate-700"
              >
                Audience Tag
              </label>
              <select
                id="clip-role-select"
                value={roleLabel}
                onChange={(e) => setRoleLabel(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-orange-600 cursor-pointer"
              >
                <option value="Cold-Room Operator SOP">Cold-Room Operator SOP</option>
                <option value="FPO Manager Checklist">FPO Manager Checklist</option>
                <option value="Farmer & Mandi Guide">Farmer &amp; Mandi Guide</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="clip-headline-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Clip Headline
              </label>
              <input
                id="clip-headline-input"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }}
                className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-orange-600"
              />
              {fieldErrors.title && (
                <p role="alert" className="text-[11px] font-medium text-red-700">
                  {fieldErrors.title}
                </p>
              )}
            </div>
          </div>

          {/* Instructional Caption */}
          <div className="space-y-1">
            <label
              htmlFor="clip-caption-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Step-by-Step Operator Instruction
            </label>
            <textarea
              id="clip-caption-input"
              rows={3}
              value={caption}
              onChange={(e) => {
                setCaption(e.target.value);
                setFieldErrors((prev) => ({ ...prev, caption: undefined }));
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-orange-600"
            />
            {fieldErrors.caption && (
              <p role="alert" className="text-[11px] font-medium text-red-700">
                {fieldErrors.caption}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                if (!isPlaying && progress >= 0.99) setProgress(0);
                setIsPlaying((prev) => !prev);
              }}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-slate-950 hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer min-h-[38px]"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause Preview</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Preview Animated Clip</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleExportClip()}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer min-h-[38px]"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {isExporting ? 'Exporting Clip...' : `Export ${aspectRatio} Video (.webm)`}
              </span>
            </button>
          </div>

          {exportMessage && (
            <p role="status" className="text-xs font-mono text-teal-800">
              {exportMessage}
            </p>
          )}
        </div>

        {/* Live Preview Canvas Column */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center p-4 rounded-xl bg-slate-50 border border-slate-200 min-h-[320px]">
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            data-testid="photo-clip-canvas"
            data-aspect-ratio={aspectRatio}
            aria-label={`Animated ${aspectRatio} field training clip preview`}
            className={`rounded-lg shadow-sm border border-slate-300 bg-slate-950 ${
              aspectRatio === '9:16' ? 'max-h-[420px] w-auto' : 'w-full h-auto'
            }`}
          />
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-2.5">
            Preview ({aspectRatio}) · {Math.round(progress * 100)}% progress · Offline browser-native .webm renderer
          </p>
        </div>
      </div>
    </section>
  );
}
