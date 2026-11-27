/**
 * ============================================================================
 * FEATURE: Live Google Search Grounded Mandi & Heatwave Advisory Panel
 * ============================================================================
 * Displays real-time, web-verified operational intelligence grounded via
 * `gemini-4-hydrogen` with the `googleSearch` tool inside the Command Center:
 *   - Regional weather / heatwave alerts affecting cold-room thermal drift
 *   - APMC mandi wholesale price trends for the stored perishable crop
 *   - State DISCOM agricultural feeder and PM-KUSUM solar updates
 *   - Verified clickable web source links extracted from `groundingChunks`
 *
 * Use Cases:
 * 1. Letting FPO managers validate pre-cooling and dispatch decisions against
 *    live weather and mandi pricing before locking in load shedding.
 * 2. Including verified search findings in the offline PDF Field Report.
 * ============================================================================
 */

import { ExternalLink, Globe, Loader2 } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type {
  GroundedAdvisoryResult,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import { getUiCopy } from '../utils/uiTranslations';
import { FormattedTextBlock } from './FormattedTextBlock';

interface SearchGroundingPanelProps {
  telemetry: TelemetrySnapshot;
  language: SupportedLanguage;
  advisory: GroundedAdvisoryResult | null;
  isLoading: boolean;
  onFetchAdvisory: () => void;
}

/**
 * Renders the Command Center Google Search Grounding advisory card with live
 * web citations in the selected UI language.
 *
 * @param props - Active telemetry, language, grounded advisory result, and trigger.
 * @returns Search grounding panel JSX element.
 */
export function SearchGroundingPanel({
  telemetry,
  language,
  advisory,
  isLoading,
  onFetchAdvisory,
}: SearchGroundingPanelProps) {
  const copy = getUiCopy(language);
  const crop = APP_CONFIG.crops[telemetry.cropType];
  const localizedCropName = crop.namesVernacular[language];

  return (
    <section
      aria-label={copy.advisory.title}
      className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-950 tracking-tight">
            {copy.advisory.title}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {advisory
              ? `${telemetry.district} · ${localizedCropName} · ${advisory.sources.length} ${copy.advisory.verifiedSources} (${advisory.durationMs} ms)`
              : `${copy.advisory.subtitleIdle} · ${telemetry.district} (${localizedCropName})`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            logFunctionCall('SearchGroundingPanel.onFetchAdvisory', {
              district: telemetry.district,
              cropType: telemetry.cropType,
              language,
            });
            onFetchAdvisory();
          }}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap cursor-pointer min-h-[38px]"
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Globe className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
          )}
          <span>
            {isLoading ? copy.actions.searchingWeb : copy.actions.fetchLiveAdvisory}
          </span>
        </button>
      </div>

      {!advisory && !isLoading && (
        <p className="text-sm text-slate-600 leading-relaxed">
          {copy.advisory.emptyBodyPrefix}{' '}
          <span className="font-semibold text-slate-900">
            {telemetry.district} ({localizedCropName})
          </span>{' '}
          {copy.advisory.emptyBodySuffix}
        </p>
      )}

      {isLoading && !advisory && (
        <div className="h-20 rounded-xl bg-slate-100 animate-pulse" aria-live="polite" />
      )}

      {advisory && (
        <div className="space-y-4">
          <div className="text-sm text-slate-700 bg-slate-50/80 border border-slate-200/75 rounded-xl p-4">
            <FormattedTextBlock text={advisory.summaryText} />
          </div>

          {advisory.sources.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                {copy.advisory.verifiedSources} ({advisory.sources.length})
              </p>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {advisory.sources.slice(0, 6).map((src) => (
                  <li key={src.uri}>
                    <a
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs text-slate-700 hover:text-orange-700 bg-white border border-slate-200 hover:border-orange-300 rounded-xl transition-colors"
                    >
                      <span className="truncate font-medium">{src.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
