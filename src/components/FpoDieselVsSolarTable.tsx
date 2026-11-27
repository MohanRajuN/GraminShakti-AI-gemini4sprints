/**
 * ============================================================================
 * FEATURE: FPO Diesel Generator vs. Optimized Solar-Grid Comparative Table
 * ============================================================================
 * Modular comparative table rendered inside `DispatchCardsPanel` that shows
 * FPO managers the exact projected financial, fuel, tariff, spoilage, and
 * carbon savings achieved by switching from conventional diesel generator
 * outage backup to GraminShakti AI's optimized solar-grid load schedule.
 *
 * Use Cases:
 * 1. Letting FPO committees compare side-by-side Diesel Generator Baseline vs.
 *    Optimized Solar-Grid costs directly beneath the live Dispatch Plan and
 *    Outage Power Budget.
 * 2. Switching seamlessly between Per Day, 30-Day Monthly, and 12-Month Annual
 *    savings projections with live recalculation on any telemetry slider move.
 * ============================================================================
 */

import { useMemo, useState } from 'react';
import type {
  LoadScheduleResult,
  SavingsProjectionHorizon,
  SupportedLanguage,
  TariffSolarWindowResult,
  TelemetrySnapshot,
  ThermalDecayResult,
} from '../types/graminshakti';
import {
  computeFpoDieselVsSolarSavings,
  formatInrAmount,
} from '../utils/fpoSavingsComparator';
import { logFunctionCall } from '../utils/logger';
import { getUiCopy } from '../utils/uiTranslations';

interface FpoDieselVsSolarTableProps {
  telemetry: TelemetrySnapshot;
  thermal: ThermalDecayResult;
  tariffSolar: TariffSolarWindowResult;
  loadSchedule: LoadScheduleResult;
  language: SupportedLanguage;
}

/**
 * Renders the comparative table quantifying FPO cost, fuel, tariff, spoilage,
 * and CO2 savings when moving from diesel backup to optimized solar-grid
 * load orchestration, localized in the active UI language.
 *
 * @param props - Active telemetry, thermal, solar/tariff, load schedule, and language.
 * @returns Comparative FPO savings section JSX element.
 */
export function FpoDieselVsSolarTable({
  telemetry,
  thermal,
  tariffSolar,
  loadSchedule,
  language,
}: FpoDieselVsSolarTableProps) {
  const [horizon, setHorizon] = useState<SavingsProjectionHorizon>('daily');
  const copy = getUiCopy(language);

  const horizonOptions: ReadonlyArray<{
    id: SavingsProjectionHorizon;
    shortLabel: string;
  }> = [
    { id: 'daily', shortLabel: copy.savingsTable.perDay },
    { id: 'monthly', shortLabel: copy.savingsTable.monthly },
    { id: 'annual', shortLabel: copy.savingsTable.annual },
  ];

  const comparison = useMemo(
    () =>
      computeFpoDieselVsSolarSavings({
        telemetry,
        thermal,
        tariffSolar,
        loadSchedule,
        horizon,
      }),
    [telemetry, thermal, tariffSolar, loadSchedule, horizon]
  );

  /**
   * Switches the active projection horizon (daily, monthly, or annual) and
   * logs the interaction for session auditability.
   *
   * @param nextHorizon - Target SavingsProjectionHorizon value.
   */
  const handleSelectHorizon = (nextHorizon: SavingsProjectionHorizon) => {
    logFunctionCall('FpoDieselVsSolarTable.selectHorizon', {
      fpoName: telemetry.fpoName,
      horizon: nextHorizon,
    });
    setHorizon(nextHorizon);
  };

  const activeHorizonLabel =
    horizonOptions.find((h) => h.id === horizon)?.shortLabel ??
    comparison.horizonLabel;

  return (
    <section
      aria-label={copy.savingsTable.title}
      className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5"
    >
      {/* Header & Horizon Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="space-y-0.5">
          <h3 className="text-base sm:text-lg font-bold text-slate-950 tracking-tight">
            {copy.savingsTable.title}
          </h3>
          <p className="text-xs text-slate-500">
            {telemetry.fpoName} · {telemetry.outageDurationHours}h {copy.savingsTable.feederCut} · {activeHorizonLabel} · {copy.controls.dieselLabel} ₹{telemetry.dieselCostPerLiterInr}/L
          </p>
        </div>

        <div
          role="tablist"
          aria-label={copy.savingsTable.title}
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl self-start md:self-auto"
        >
          {horizonOptions.map((opt) => {
            const isActive = opt.id === horizon;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectHorizon(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive 3-Metric Executive Summary Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-xl bg-teal-50/50 border border-teal-200/70 space-y-1">
          <p className="text-xs font-medium text-slate-600">
            {copy.savingsTable.totalSavings}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-teal-800">
            {formatInrAmount(comparison.totalNetSavingsInr)}
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            -{comparison.totalCostReductionPct}% {copy.savingsTable.totalReductionSuffix}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
          <p className="text-xs font-medium text-slate-600">
            {copy.savingsTable.directEnergySavings}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950">
            {formatInrAmount(comparison.energyOnlySavingsInr)}
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            {formatInrAmount(comparison.energyOnlyBaselineCostInr)} → {formatInrAmount(comparison.energyOnlyOptimizedCostInr)} ({copy.savingsTable.directEnergySub})
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
          <p className="text-xs font-medium text-slate-600">
            {copy.savingsTable.dieselCarbonAvoided}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950">
            {comparison.dieselLitersSaved.toLocaleString('en-IN')} L
            <span className="text-sm font-semibold text-teal-700 ml-1.5">
              (-{comparison.dieselReductionPct}%)
            </span>
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            {comparison.co2AvoidedKg.toLocaleString('en-IN')} {copy.savingsTable.co2PreventedSuffix}
          </p>
        </div>
      </div>

      {/* Side-by-Side Comparative Breakdown Table */}
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full min-w-[540px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
              <th scope="col" className="py-2.5 pr-4">
                {copy.savingsTable.colMetric}
              </th>
              <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">
                {copy.savingsTable.colDieselBaseline}
              </th>
              <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">
                {copy.savingsTable.colOptimizedSolar}
              </th>
              <th scope="col" className="py-2.5 pl-3 text-right whitespace-nowrap">
                {copy.savingsTable.colProjectedSavings}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
            {comparison.rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 pr-4 align-top">
                  <p className="font-semibold text-slate-900">{row.metricLabel}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{row.assumptionDetail}</p>
                </td>
                <td className="py-3 px-3 text-right align-top font-mono tabular-nums text-slate-600 whitespace-nowrap">
                  {row.dieselBaselineDisplay}
                </td>
                <td className="py-3 px-3 text-right align-top font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                  {row.solarOptimizedDisplay}
                </td>
                <td className="py-3 pl-3 text-right align-top font-mono tabular-nums whitespace-nowrap">
                  <span className="font-semibold text-teal-800">
                    {row.savingsDisplay}
                  </span>
                  {row.reductionPct !== null && (
                    <span className="block text-[11px] text-teal-700 font-medium">
                      -{row.reductionPct}%
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>

          <tfoot className="border-t-2 border-slate-200 text-xs sm:text-sm">
            <tr className="bg-slate-50/70">
              <td className="py-2.5 pr-4 font-medium text-slate-700">
                {copy.savingsTable.subtotalEnergy}
              </td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                {formatInrAmount(comparison.energyOnlyBaselineCostInr)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                {formatInrAmount(comparison.energyOnlyOptimizedCostInr)}
              </td>
              <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                {formatInrAmount(comparison.energyOnlySavingsInr)}
              </td>
            </tr>
            <tr className="bg-teal-50/60 border-t border-teal-200">
              <td className="py-3.5 pr-4 font-bold text-slate-950">
                {copy.savingsTable.totalImpact} ({activeHorizonLabel})
              </td>
              <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-700 whitespace-nowrap">
                {formatInrAmount(comparison.totalBaselineCostInr)}
              </td>
              <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-slate-950 whitespace-nowrap">
                {formatInrAmount(comparison.totalOptimizedCostInr)}
              </td>
              <td className="py-3.5 pl-3 text-right font-mono tabular-nums whitespace-nowrap">
                <span className="font-bold text-teal-900 text-sm sm:text-base">
                  {formatInrAmount(comparison.totalNetSavingsInr)}
                </span>
                <span className="block text-[11px] font-semibold text-teal-800">
                  -{comparison.totalCostReductionPct}% {copy.savingsTable.netReduction}
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
