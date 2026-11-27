/**
 * ============================================================================
 * FEATURE: Zero-Dependency High-DPI 3-Slide Pitch Deck Viewer
 * ============================================================================
 * Renders the 3-slide GraminShakti AI architecture & competition pitch deck
 * from pre-rendered, pixel-accurate high-DPI slide PNG captures extracted
 * directly from `/public/assets/aistudio/GraminShakti_AI_3_Slide_Deck_dfc8c0ff.pdf`.
 *
 * Why pre-rendered static slide images instead of `<iframe>` or `pdfjs-dist`:
 * 1. Sandboxed cross-origin preview iframes block browser PDF plugins
 *    ("This page has been blocked by Chrome").
 * 2. Modern `pdfjs-dist` v6+ bundles rely on ES2025/ES2026 runtime APIs
 *    (`Map.prototype.getOrInsertComputed`, `Uint8Array.fromBase64`,
 *    `Float16Array`) and module Web Workers that throw fatal runtime errors in
 *    standard Chrome, Safari, and Firefox browsers, preventing
 *    `ArchitectureBlueprintView` from rendering.
 * 3. Native `<img>` rendering works instantaneously in 100% of browsers and
 *    preview iframes with zero Web Worker overhead and zero bundle bloat,
 *    while preserving direct `Download PDF` and `Open PDF` links to the
 *    original competition PDF deck.
 *
 * Use Cases:
 * 1. Instant interactive slide browsing (Slide 1/2/3 tabs, Prev/Next buttons,
 *    ArrowLeft/ArrowRight keyboard shortcuts, clickable thumbnail strip).
 * 2. One-click "Show All 3 Slides" stacked overview for rapid judge review.
 * 3. Direct offline PDF download or new-tab viewing of the original deck.
 * ============================================================================
 */

import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  LayoutGrid,
  Maximize2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { logFunctionCall } from '../utils/logger';

export interface PitchDeckSlideItem {
  slideNumber: number;
  label: string;
  imagePath: string;
  alt: string;
}

interface PitchDeckPdfViewerProps {
  slides: ReadonlyArray<PitchDeckSlideItem>;
  pdfUrl: string;
  title: string;
  subtitle: string;
}

/**
 * Renders a single high-DPI pitch deck slide image inside a clean, bordered
 * 16:9 presentation frame with a graceful download fallback if the image fails
 * to load.
 *
 * @param props - Slide metadata and fallback PDF download URL.
 * @returns Slide frame JSX element.
 */
function SlideImageFrame({
  slide,
  pdfUrl,
}: {
  slide: PitchDeckSlideItem;
  pdfUrl: string;
}) {
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    setHasError(false);
  }, [slide.imagePath]);

  if (hasError) {
    return (
      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs"
      >
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Unable to display preview image for {slide.label}. Use the direct PDF download to view the deck.
          </span>
        </div>
        <a
          href={pdfUrl}
          download="GraminShakti_AI_3_Slide_Deck.pdf"
          className="inline-flex items-center gap-1.5 font-semibold text-red-800 underline underline-offset-4 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Download PDF directly</span>
        </a>
      </div>
    );
  }

  return (
    <div className="w-full rounded-lg overflow-hidden border border-slate-200 bg-white shadow-xs">
      <img
        src={slide.imagePath}
        alt={slide.alt}
        loading="eager"
        decoding="async"
        onError={() => setHasError(true)}
        className="w-full h-auto block select-none"
      />
    </div>
  );
}

/**
 * Interactive 3-slide viewer for the GraminShakti AI architecture & pitch deck
 * with single-slide navigation, clickable thumbnail strip, all-slides stacked
 * overview, keyboard navigation, and direct PDF download.
 *
 * @param props - Slide assets, source PDF URL, heading title, and subtitle.
 * @returns PitchDeckPdfViewer section JSX element.
 */
export function PitchDeckPdfViewer({
  slides,
  pdfUrl,
  title,
  subtitle,
}: PitchDeckPdfViewerProps) {
  const totalSlides = slides.length;
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');

  const safeIndex = Math.max(0, Math.min(Math.max(0, totalSlides - 1), activeIndex));
  const currentSlide = slides[safeIndex];

  /**
   * Selects a specific slide index clamped to valid deck bounds and logs the
   * navigation event.
   *
   * @param nextIndex - Zero-based slide index to activate.
   */
  const handleSelectSlideIndex = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(Math.max(0, totalSlides - 1), nextIndex));
    logFunctionCall('PitchDeckPdfViewer.selectSlide', {
      slideNumber: clamped + 1,
      totalSlides,
    });
    setActiveIndex(clamped);
  };

  /**
   * Switches between single-slide interactive view and all-slides stacked view.
   */
  const handleToggleViewMode = () => {
    const nextMode = viewMode === 'single' ? 'all' : 'single';
    logFunctionCall('PitchDeckPdfViewer.toggleViewMode', { viewMode: nextMode });
    setViewMode(nextMode);
  };

  return (
    <section
      aria-label="GraminShakti AI 3-Slide Architecture and Pitch Deck"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (viewMode !== 'single') return;
        if (event.key === 'ArrowRight' && safeIndex < totalSlides - 1) {
          event.preventDefault();
          handleSelectSlideIndex(safeIndex + 1);
        } else if (event.key === 'ArrowLeft' && safeIndex > 0) {
          event.preventDefault();
          handleSelectSlideIndex(safeIndex - 1);
        }
      }}
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 focus:outline-none"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-slate-950">{title}</h2>
          <p className="text-xs text-slate-500">
            {subtitle}
            {totalSlides > 0 ? ` · ${totalSlides} slides` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {totalSlides > 1 && (
            <button
              type="button"
              onClick={handleToggleViewMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {viewMode === 'single' ? (
                <>
                  <LayoutGrid className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Show All {totalSlides} Slides</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Single Slide View</span>
                </>
              )}
            </button>
          )}

          <a
            href={pdfUrl}
            download="GraminShakti_AI_3_Slide_Deck.pdf"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
            <span>Download PDF</span>
          </a>

          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-orange-700 hover:text-orange-800 underline underline-offset-4 whitespace-nowrap"
          >
            <span>Open PDF</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Empty Guard */}
      {totalSlides === 0 || !currentSlide ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-xs"
        >
          <span>No pitch deck slides configured.</span>
          <a
            href={pdfUrl}
            download="GraminShakti_AI_3_Slide_Deck.pdf"
            className="font-semibold text-orange-700 underline underline-offset-4"
          >
            Download PDF
          </a>
        </div>
      ) : viewMode === 'single' ? (
        <div className="space-y-4">
          {/* Slide Selector Tabs & Prev/Next Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Pitch deck slide selector"
              className="flex flex-wrap items-center gap-1.5"
            >
              {slides.map((slide, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={`slide-tab-${slide.slideNumber}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectSlideIndex(idx)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {slide.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSelectSlideIndex(safeIndex - 1)}
                disabled={safeIndex <= 0}
                aria-label="Previous slide"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <span className="text-xs font-mono tabular-nums text-slate-600 px-1.5">
                {safeIndex + 1} / {totalSlides}
              </span>
              <button
                type="button"
                onClick={() => handleSelectSlideIndex(safeIndex + 1)}
                disabled={safeIndex >= totalSlides - 1}
                aria-label="Next slide"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Primary Active Slide */}
          <div role="tabpanel" aria-label={currentSlide.label}>
            <SlideImageFrame slide={currentSlide} pdfUrl={pdfUrl} />
          </div>

          {/* Clickable 3-Slide Thumbnail Strip */}
          {totalSlides > 1 && (
            <div
              aria-label="Pitch deck slide thumbnails"
              className="grid grid-cols-3 gap-3 pt-1"
            >
              {slides.map((slide, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={`slide-thumb-${slide.slideNumber}`}
                    type="button"
                    onClick={() => handleSelectSlideIndex(idx)}
                    aria-label={`Jump to ${slide.label}`}
                    aria-pressed={isActive}
                    className={`group text-left rounded-lg overflow-hidden border transition-all cursor-pointer bg-white ${
                      isActive
                        ? 'border-orange-600 ring-2 ring-orange-600/20'
                        : 'border-slate-200 hover:border-slate-400 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="aspect-video w-full bg-slate-100 overflow-hidden">
                      <img
                        src={slide.imagePath}
                        alt={`Thumbnail for ${slide.label}`}
                        loading="lazy"
                        className="w-full h-full object-cover block"
                      />
                    </div>
                    <div className="px-2.5 py-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-medium truncate ${
                          isActive ? 'text-slate-950' : 'text-slate-600'
                        }`}
                      >
                        {slide.label}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {slide.slideNumber}/{totalSlides}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Stacked All-Slides Overview */
        <div className="space-y-5">
          {slides.map((slide) => (
            <div key={`all-slide-${slide.slideNumber}`} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800">{slide.label}</p>
                <span className="text-[11px] font-mono text-slate-400">
                  Slide {slide.slideNumber} of {totalSlides}
                </span>
              </div>
              <SlideImageFrame slide={slide} pdfUrl={pdfUrl} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
