/**
 * ============================================================================
 * FEATURE: User, Customer & Operator Self-Explanatory Guide Workspace
 * ============================================================================
 * Dedicated, plain-language learning and visual reference hub showing how
 * GraminShakti AI works and how each persona uses the application effectively:
 *   - Cold-Room Operators (shift telemetry capture, pre-cooling, audio dispatch)
 *   - FPO Managers (15-day battery maintenance alerts, Decision Gate, PDF reports)
 *   - Member Farmers & Mandi Customers (crop shelf-life, APMC routing, savings)
 *
 * Combines:
 * 1. Interactive 4-chapter Self-Explanatory Video Walkthrough Player with
 *    synchronized step cues, optional vernacular audio narration, and `.webm` export.
 * 2. High-resolution illustrated step-by-step Visual Reference Guides with
 *    full-size lightbox inspection and one-click "Try This Now" navigation.
 * 3. Role-Specific Effective Usage Playbooks (3-column structured checklists).
 * 4. Browser-native Field Training Photo-to-Clip Builder (`16:9` / `9:16`).
 *
 * Use Cases:
 * 1. Onboarding new rural FPO operators and cooperative board members in under
 *    5 minutes using clear visuals instead of dense technical documentation.
 * 2. Allowing hackathon judges and customers to jump directly from any visual
 *    guide card into the live interactive workspace feature.
 * ============================================================================
 */

import {
  ArrowUpRight,
  CheckCircle2,
  Maximize2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  AudioBriefingResult,
  GuideAudienceRole,
  GuideImageKey,
  SupportedLanguage,
  WorkspaceTab,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import {
  ROLE_BEST_PRACTICE_PLAYBOOKS,
  filterGuidesByRole,
  filterWalkthroughChaptersByRole,
} from '../utils/operatorGuideContent';
import { GUIDE_VISUAL_ASSETS } from '../utils/operatorGuideMedia';
import { getUiCopy } from '../utils/uiTranslations';
import { OperatorWalkthroughPlayer } from './OperatorWalkthroughPlayer';
import { PhotoWalkthroughClipBuilder } from './PhotoWalkthroughClipBuilder';

interface OperatorGuideViewProps {
  language: SupportedLanguage;
  onNavigateToTab: (tab: Exclude<WorkspaceTab, 'guide'>) => void;
  onGenerateVoiceover: (script: string) => Promise<AudioBriefingResult | null>;
}

const ROLE_IDS: GuideAudienceRole[] = ['all', 'operator', 'manager', 'customer'];

/**
 * Renders the complete self-explanatory User, Customer & Operator Guide view,
 * localized in the active UI language.
 *
 * @param props - Active operator language, navigation callback, and TTS helper.
 * @returns Full OperatorGuideView workspace JSX element.
 */
export function OperatorGuideView({
  language,
  onNavigateToTab,
  onGenerateVoiceover,
}: OperatorGuideViewProps) {
  const [selectedRole, setSelectedRole] = useState<GuideAudienceRole>('all');
  const [lightboxImageKey, setLightboxImageKey] = useState<GuideImageKey | null>(
    null
  );
  const [failedImages, setFailedImages] = useState<Partial<Record<GuideImageKey, boolean>>>(
    {}
  );
  const copy = getUiCopy(language);

  const visibleChapters = useMemo(
    () => filterWalkthroughChaptersByRole(selectedRole),
    [selectedRole]
  );
  const visibleGuides = useMemo(
    () => filterGuidesByRole(selectedRole),
    [selectedRole]
  );
  const visiblePlaybooks = useMemo(
    () =>
      selectedRole === 'all'
        ? ROLE_BEST_PRACTICE_PLAYBOOKS
        : ROLE_BEST_PRACTICE_PLAYBOOKS.filter((pb) => pb.role === selectedRole),
    [selectedRole]
  );

  // Close lightbox on Escape key
  useEffect(() => {
    if (!lightboxImageKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImageKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImageKey]);

  const lightboxAsset = lightboxImageKey
    ? GUIDE_VISUAL_ASSETS[lightboxImageKey]
    : null;

  return (
    <div className="space-y-8">
      {/* Page Header & Role Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
            {copy.guide.pageTitle}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {copy.guide.pageSubtitle}
          </p>
        </div>

        <div className="space-y-1.5 shrink-0">
          <p className="text-xs font-medium text-slate-500">{copy.guide.filterLabel}</p>
          <div
            role="group"
            aria-label={copy.guide.filterLabel}
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80"
          >
            {ROLE_IDS.map((roleId) => {
              const isSelected = selectedRole === roleId;
              return (
                <button
                  key={roleId}
                  type="button"
                  onClick={() => {
                    logFunctionCall('OperatorGuideView.selectRole', {
                      role: roleId,
                    });
                    setSelectedRole(roleId);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {copy.guide.roles[roleId]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 1: Self-Explanatory Interactive Video Walkthrough Player */}
      <OperatorWalkthroughPlayer
        chapters={visibleChapters}
        language={language}
        onNavigateToTab={onNavigateToTab}
        onGenerateVoiceover={onGenerateVoiceover}
      />

      {/* Section 2: Illustrated Visual Reference Guides */}
      <section aria-label={copy.guide.visualSectionTitle} className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-950 tracking-tight">
              {copy.guide.visualSectionTitle}
            </h2>
            <p className="text-sm text-slate-600">
              {copy.guide.visualSectionSubtitle}
            </p>
          </div>
          <p className="text-xs font-mono tabular-nums text-slate-500">
            {visibleGuides.length} / 4
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleGuides.map((guide) => {
            const asset = GUIDE_VISUAL_ASSETS[guide.imageKey];
            const imageFailed = Boolean(failedImages[guide.imageKey]);

            return (
              <article
                key={guide.id}
                data-testid={`visual-guide-card-${guide.id}`}
                className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col"
              >
                {/* 16:9 Reference Visual with Lightbox Zoom & Zero-Broken-Image Fallback */}
                <div className="relative aspect-video bg-slate-100 border-b border-slate-200 overflow-hidden">
                  {imageFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-white">
                      <p className="text-xs font-mono text-orange-300">
                        {guide.stepIndex}
                      </p>
                      <p className="text-base font-semibold mt-1">{asset.shortLabel}</p>
                    </div>
                  ) : (
                    <img
                      src={asset.src}
                      alt={asset.alt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [guide.imageKey]: true }))
                      }
                      className="w-full h-full object-cover block"
                    />
                  )}

                  {!imageFailed && (
                    <button
                      type="button"
                      onClick={() => {
                        logFunctionCall('OperatorGuideView.openLightbox', {
                          imageKey: guide.imageKey,
                        });
                        setLightboxImageKey(guide.imageKey);
                      }}
                      aria-label={`Inspect ${asset.shortLabel}`}
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-950/80 hover:bg-slate-950 text-white transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Guide Body */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-slate-500">
                        {guide.stepIndex}. {guide.audienceSummary}
                      </p>
                      <h3 className="text-base font-bold text-slate-950 leading-snug">
                        {guide.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {guide.subtitle}
                      </p>
                    </div>

                    <ol className="space-y-2.5 pt-1">
                      {guide.steps.map((step, idx) => (
                        <li
                          key={`${guide.id}-step-${idx}`}
                          className="flex items-start gap-2.5 text-xs"
                        >
                          <span className="font-mono font-bold text-orange-700 shrink-0 mt-0.5 tabular-nums">
                            {idx + 1}.
                          </span>
                          <div className="space-y-0.5">
                            <p className="font-semibold text-slate-900">
                              {step.action}
                            </p>
                            <p className="text-slate-600 leading-relaxed">
                              {step.detail}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <p className="text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-xl px-3 py-2 leading-relaxed">
                      {guide.proTip}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        logFunctionCall('OperatorGuideView.tryFeature', {
                          guideId: guide.id,
                          targetTab: guide.targetTab,
                        });
                        onNavigateToTab(guide.targetTab);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer min-h-[38px]"
                    >
                      <span>{copy.guide.tryThisNow} · {copy.nav[guide.targetTab]}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 3: Effective Usage Playbooks by User Perspective */}
      <section
        aria-label={copy.guide.playbooksTitle}
        className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4"
      >
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-950 tracking-tight">
            {copy.guide.playbooksTitle}
          </h2>
          <p className="text-sm text-slate-600">
            {copy.guide.playbooksSubtitle}
          </p>
        </div>

        <div
          className={`grid grid-cols-1 gap-5 pt-2 ${
            visiblePlaybooks.length === 1 ? 'md:grid-cols-1' : 'lg:grid-cols-3'
          }`}
        >
          {visiblePlaybooks.map((playbook) => (
            <div
              key={playbook.role}
              className="rounded-xl border border-slate-200/80 bg-slate-50/75 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-slate-950">
                    {playbook.roleTitle}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {playbook.personaSubtitle}
                  </p>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  {playbook.whenToUse}
                </p>

                <ul className="space-y-2">
                  {playbook.checklist.map((item, idx) => (
                    <li
                      key={`${playbook.role}-item-${idx}`}
                      className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed"
                    >
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-xs font-mono font-semibold text-orange-800 pt-3 border-t border-slate-200">
                {playbook.outcomeMetric}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: Browser-Native Photo-to-Video Field Training Clip Builder */}
      <PhotoWalkthroughClipBuilder />

      {/* Full-Size Reference Visual Lightbox Modal */}
      {lightboxAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxImageKey(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Full-size visual reference: ${lightboxAsset.shortLabel}`}
            className="w-full max-w-5xl bg-white rounded-xl overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200">
              <p className="text-sm font-bold text-slate-950">
                {lightboxAsset.shortLabel}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImageKey(null)}
                aria-label="Close image preview"
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="bg-slate-950">
              <img
                src={lightboxAsset.src}
                alt={lightboxAsset.alt}
                referrerPolicy="no-referrer"
                className="w-full max-h-[75vh] object-contain mx-auto block"
              />
            </div>
            <p className="px-5 py-3 text-xs text-slate-600 bg-slate-50 border-t border-slate-200">
              {lightboxAsset.alt}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
