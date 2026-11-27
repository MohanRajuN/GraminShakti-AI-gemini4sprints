/**
 * ============================================================================
 * FEATURE: Calibrated Decisions Gate & Human-in-the-Loop Approval Panel
 * ============================================================================
 * Renders the calibrated `gemini-decision-1` Decisions API evaluation
 * (`noul` yes/no probabilities, `choice` multi-class route distribution, and
 * `score` ordered risk rubric with zero generated output tokens) paired with
 * explicit Human-in-the-Loop FPO Operator approval controls.
 *
 * Use Cases:
 * 1. Demonstrating sub-second calibrated gating (`~200 ms · 0 output tokens`)
 *    from the Build with Gemini 4 Hackathon Builder Guide before shedding
 *    rural community loads or starting diesel backup.
 * 2. Keeping human FPO operators in explicit control (`Approve & Dispatch Plan`
 *    or `Hold for Manual Review`) whenever load shedding affects irrigation
 *    pumps, grain mills, or high-value perishable cargo.
 * ============================================================================
 */

import { CheckCircle2, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import type {
  DecisionGateResult,
  DecisionRouteKey,
  OperatorApprovalState,
  SupportedLanguage,
} from '../types/graminshakti';
import { formatDecisionRouteLabel } from '../utils/decisionGatePolicy';
import { logFunctionCall } from '../utils/logger';
import { getUiCopy } from '../utils/uiTranslations';

interface DecisionGatePanelProps {
  decisionGate: DecisionGateResult | null;
  approvalState: OperatorApprovalState;
  isRunningGate: boolean;
  language: SupportedLanguage;
  onRunDecisionGate: () => void;
  onApproveDispatch: () => void;
  onHoldDispatch: () => void;
}

/**
 * Renders the calibrated Gemini Decisions API readout and human-in-the-loop
 * operator dispatch approval controls in the active user language.
 *
 * @param props - Calibrated gate output, approval state, language, and handlers.
 * @returns Decision gate panel JSX element.
 */
export function DecisionGatePanel({
  decisionGate,
  approvalState,
  isRunningGate,
  language,
  onRunDecisionGate,
  onApproveDispatch,
  onHoldDispatch,
}: DecisionGatePanelProps) {
  const copy = getUiCopy(language);
  const sortedRoutes = decisionGate
    ? Object.entries(decisionGate.dispatchRoute.probabilities).sort(
        ([, a], [, b]) => b - a
      )
    : [];

  return (
    <section
      aria-label={copy.decisionGate.title}
      className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-950 tracking-tight">
            {copy.decisionGate.title}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {decisionGate
              ? `${copy.decisionGate.subtitleIdle} (${decisionGate.durationMs} ms)`
              : copy.decisionGate.subtitleIdle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            logFunctionCall('DecisionGatePanel.onRunDecisionGate', {});
            onRunDecisionGate();
          }}
          disabled={isRunningGate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap cursor-pointer min-h-[38px]"
        >
          {isRunningGate ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
          )}
          <span>
            {isRunningGate ? copy.actions.scoringGate : copy.actions.runDecisionGate}
          </span>
        </button>
      </div>

      {!decisionGate && !isRunningGate && (
        <div className="text-sm text-slate-600 leading-relaxed">
          <p>{copy.decisionGate.emptyBody}</p>
        </div>
      )}

      {isRunningGate && !decisionGate && (
        <div className="h-24 rounded-xl bg-slate-100 animate-pulse" aria-live="polite" />
      )}

      {decisionGate && (
        <div className="space-y-5">
          {/* 4 Responsive Decision Metric Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
              <p className="text-[11px] font-medium text-slate-500">
                {copy.decisionGate.immediatePreCool}
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-950">
                {(decisionGate.requiresImmediatePreCool.probability * 100).toFixed(1)}%
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-600">
                {decisionGate.requiresImmediatePreCool.triggered
                  ? copy.decisionGate.triggered
                  : copy.decisionGate.standby}{' '}
                · {(decisionGate.requiresImmediatePreCool.confidence * 100).toFixed(0)}%
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
              <p className="text-[11px] font-medium text-slate-500">
                {copy.decisionGate.calibratedRoute}
              </p>
              <p className="text-sm font-bold text-slate-950 leading-snug">
                {formatDecisionRouteLabel(decisionGate.dispatchRoute.choice)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-600">
                {(decisionGate.dispatchRoute.confidence * 100).toFixed(0)}%
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
              <p className="text-[11px] font-medium text-slate-500">
                {copy.decisionGate.spoilageRisk}
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-950">
                {decisionGate.spoilageBrownoutRisk.score.toFixed(2)}
                <span className="text-xs font-normal text-slate-500">
                  {' '}/ {decisionGate.spoilageBrownoutRisk.maxScore}.00
                </span>
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-600">
                {decisionGate.spoilageBrownoutRisk.normalizedPct}%
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
              <p className="text-[11px] font-medium text-slate-500">
                {copy.decisionGate.operatorSignOff}
              </p>
              <p
                className={`text-sm font-bold ${
                  decisionGate.requiresHumanApproval.triggered
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              >
                {decisionGate.requiresHumanApproval.triggered
                  ? copy.decisionGate.approvalRequired
                  : copy.decisionGate.safeAuto}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-600">
                {(decisionGate.requiresHumanApproval.probability * 100).toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Probability Distribution Bar + Human-in-the-Loop Sign-Off Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-6 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                {copy.decisionGate.routeProbTitle}
              </p>
              <div className="space-y-2">
                {sortedRoutes.slice(0, 4).map(([key, prob]) => (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-slate-700">
                        {formatDecisionRouteLabel(key as DecisionRouteKey)}
                      </span>
                      <span className="text-slate-950 font-semibold">
                        {(prob * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          key === decisionGate.dispatchRoute.choice
                            ? 'bg-teal-600'
                            : 'bg-slate-300'
                        }`}
                        style={{ width: `${Math.max(2, Math.round(prob * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 p-4 rounded-xl border border-slate-200/80 bg-slate-50/80 space-y-3">
              <div className="flex items-start gap-2.5">
                {approvalState.status === 'APPROVED' ? (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                )}
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-slate-950">
                    {copy.decisionGate.hitlControl} · {copy.decisionGate.statusLabel}:{' '}
                    {approvalState.status.replace('_', ' ')}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {approvalState.status === 'APPROVED'
                      ? `${copy.actions.approvedForDispatch} (${approvalState.updatedAt ?? ''})`
                      : approvalState.status === 'HELD'
                        ? `${copy.actions.holdManualReview} (${approvalState.updatedAt ?? ''})`
                        : decisionGate.requiresHumanApproval.reasons[0] ||
                          copy.decisionGate.subtitleIdle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    logFunctionCall('DecisionGatePanel.onApproveDispatch', {
                      route: decisionGate.dispatchRoute.choice,
                    });
                    onApproveDispatch();
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
                    approvalState.status === 'APPROVED'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  {approvalState.status === 'APPROVED'
                    ? copy.actions.approvedForDispatch
                    : copy.actions.approveDispatch}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logFunctionCall('DecisionGatePanel.onHoldDispatch', {
                      route: decisionGate.dispatchRoute.choice,
                    });
                    onHoldDispatch();
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
                    approvalState.status === 'HELD'
                      ? 'bg-amber-100 border-amber-300 text-amber-950'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {copy.actions.holdManualReview}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
