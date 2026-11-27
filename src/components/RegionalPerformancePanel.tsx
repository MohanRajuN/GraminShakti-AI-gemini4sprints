/**
 * ============================================================================
 * FEATURE: Regional Performance Dashboard Panel (Recharts Multi-Site Analytics)
 * ============================================================================
 * Interactive Recharts dashboard panel visualizing aggregated energy efficiency,
 * solar utilization, 24-hour regional solar-vs-load profiles, and daily diesel
 * & cost savings across all connected rural FPO micro-grids.
 *
 * Synchronizes dynamically with live Command Center telemetry edits on the
 * currently active site, supports multi-site subset filtering, provides a
 * head-to-head Site A vs. Site B delta comparison widget, and lets operators
 * switch directly to any site from the breakdown table.
 *
 * Fully localized in English, Hindi, Kannada, and Marathi via `getUiCopy`, and
 * engineered for zero horizontal overflow across mobile (`390px`), tablet
 * (`768px`), and desktop (`1440px`).
 *
 * Use Cases:
 * 1. Benchmarking energy efficiency and battery reserve floors across connected
 *    FPO micro-grid hubs (Nashik, Mandya, Solapur) via Recharts bar charts.
 * 2. Inspecting the aggregated 24-hour fleet solar generation vs. smart-shifted
 *    load and mean battery SOC via a Recharts composed area/bar/line chart.
 * 3. Comparing any two connected sites head-to-head and jumping straight into
 *    any site's live Command Center controls in one click.
 * ============================================================================
 */

import { ArrowUpRight, Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { APP_CONFIG } from '../config/appConfig';
import type {
  RegionalChartViewMode,
  RegionalSitePerformance,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti';
import { formatInrAmount } from '../utils/fpoSavingsComparator';
import { logFunctionCall } from '../utils/logger';
import {
  computeRegionalPerformanceSummary,
  computeSiteComparisonDelta,
} from '../utils/regionalPerformanceModel';
import { getUiCopy } from '../utils/uiTranslations';

interface RegionalPerformancePanelProps {
  activePresetId: string;
  activeTelemetry: TelemetrySnapshot;
  language: SupportedLanguage;
  onSelectSite: (presetId: string) => void;
}

/**
 * Formats a signed numeric delta with an explicit `+` or `-` prefix so state
 * differences are immediately readable without relying on color alone.
 *
 * @param value - Delta value.
 * @param suffix - Unit suffix (e.g., `"%"`, `"h"`).
 * @returns Signed formatted delta string.
 */
function formatSignedDelta(value: number, suffix: string): string {
  const rounded = Math.round(value * 10) / 10;
  if (Math.abs(rounded) < 0.05) return `0${suffix}`;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded}${suffix}`;
}

/**
 * Formats a signed INR delta cleanly (e.g., `+₹4,250` or `-₹1,800`).
 *
 * @param value - INR difference.
 * @returns Signed formatted INR string.
 */
function formatSignedInrDelta(value: number): string {
  const rounded = Math.round(value);
  if (rounded === 0) return '₹0';
  return `${rounded > 0 ? '+' : ''}${formatInrAmount(rounded)}`;
}

/**
 * Renders the Recharts-powered Regional Performance dashboard panel comparing
 * aggregated energy efficiency across all connected FPO micro-grids.
 *
 * @param props - Active site preset ID, live telemetry snapshot, active language, and site selector.
 * @returns Regional Performance section JSX element.
 */
export function RegionalPerformancePanel({
  activePresetId,
  activeTelemetry,
  language,
  onSelectSite,
}: RegionalPerformancePanelProps) {
  const copy = getUiCopy(language);
  const rp = copy.regionalPerformance;
  const chartColors = APP_CONFIG.regionalPerformance.chartColors;

  const allPresetIds = useMemo(
    () => APP_CONFIG.fpoPresets.map((p) => p.id),
    []
  );

  const [viewMode, setViewMode] = useState<RegionalChartViewMode>('efficiency');
  const [selectedSiteIds, setSelectedSiteIds] = useState<string[]>(allPresetIds);
  const [compareSiteAId, setCompareSiteAId] = useState<string>(activePresetId);
  const [compareSiteBId, setCompareSiteBId] = useState<string>(
    APP_CONFIG.fpoPresets[1]?.id ?? activePresetId
  );

  const summary = useMemo(
    () =>
      computeRegionalPerformanceSummary({
        activePresetId,
        activeTelemetry,
        selectedSiteIds,
      }),
    [activePresetId, activeTelemetry, selectedSiteIds]
  );

  const siteDelta = useMemo(
    () =>
      computeSiteComparisonDelta(summary.allSites, compareSiteAId, compareSiteBId),
    [summary.allSites, compareSiteAId, compareSiteBId]
  );

  const getLocalizedSiteName = (site: RegionalSitePerformance): string =>
    copy.controls.presetNames[site.siteId] ?? site.siteLabel;

  const efficiencyChartData = useMemo(
    () =>
      summary.selectedSites.map((site) => ({
        siteId: site.siteId,
        name: site.shortName,
        fullName: getLocalizedSiteName(site),
        efficiency: site.energyEfficiencyScorePct,
        solarUtil: site.solarUtilizationPct,
        batteryFloor: site.batteryReservePct,
      })),
    [summary.selectedSites, language]
  );

  const savingsChartData = useMemo(
    () =>
      summary.selectedSites.map((site) => ({
        siteId: site.siteId,
        name: site.shortName,
        fullName: getLocalizedSiteName(site),
        dailySavingsInr: site.dailyTotalSavingsInr,
        dieselLiters: site.dieselLitersSaved,
        co2Kg: site.co2AvoidedKg,
      })),
    [summary.selectedSites, language]
  );

  /**
   * Toggles a connected micro-grid site in or out of the regional comparison
   * while guaranteeing at least one site remains active.
   *
   * @param siteId - Preset identifier to toggle.
   */
  const handleToggleSiteFilter = (siteId: string) => {
    logFunctionCall('RegionalPerformancePanel.toggleSiteFilter', { siteId });
    setSelectedSiteIds((prev) => {
      if (prev.includes(siteId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== siteId);
      }
      return [...prev, siteId];
    });
  };

  /**
   * Restores all connected FPO micro-grids into the active comparison view.
   */
  const handleSelectAllSites = () => {
    logFunctionCall('RegionalPerformancePanel.selectAllSites', {
      count: allPresetIds.length,
    });
    setSelectedSiteIds(allPresetIds);
  };

  const chartMeta: Record<
    RegionalChartViewMode,
    { heading: string; sub: string }
  > = {
    efficiency: {
      heading: rp.chartEfficiencyHeading,
      sub: rp.chartEfficiencySub,
    },
    hourly: {
      heading: rp.chartHourlyHeading,
      sub: rp.chartHourlySub,
    },
    savings: {
      heading: rp.chartSavingsHeading,
      sub: rp.chartSavingsSub,
    },
  };

  const viewTabs: Array<{ id: RegionalChartViewMode; label: string }> = [
    { id: 'efficiency', label: rp.tabEfficiency },
    { id: 'hourly', label: rp.tabHourly },
    { id: 'savings', label: rp.tabSavings },
  ];

  const isFiltered = selectedSiteIds.length < summary.connectedSitesCount;

  return (
    <section
      aria-label={rp.title}
      data-testid="regional-performance-panel"
      className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-6 space-y-5"
    >
      {/* Panel Header + View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-950 tracking-tight">
              {rp.title}
            </h2>
            <span className="text-xs text-slate-500">
              {summary.selectedSitesCount}/{summary.connectedSitesCount}{' '}
              {rp.connectedSitesSuffix} · {rp.liveSyncedNote}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
            {rp.subtitle}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={rp.title}
          className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-fit shrink-0"
        >
          {viewTabs.map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`regional-tab-${tab.id}`}
                aria-selected={active}
                onClick={() => {
                  logFunctionCall('RegionalPerformancePanel.setViewMode', {
                    viewMode: tab.id,
                  });
                  setViewMode(tab.id);
                }}
                className={`px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors text-center truncate cursor-pointer min-h-[34px] ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Site Comparison Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">
            {rp.compareSitesLabel}:
          </span>
          {summary.allSites.map((site) => {
            const isSelected = selectedSiteIds.includes(site.siteId);
            const localizedName = getLocalizedSiteName(site);
            return (
              <button
                key={site.siteId}
                type="button"
                data-testid={`regional-filter-${site.siteId}`}
                aria-pressed={isSelected}
                onClick={() => handleToggleSiteFilter(site.siteId)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer min-h-[34px] ${
                  isSelected
                    ? 'bg-slate-950 text-white border-slate-950'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-950'
                }`}
              >
                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
                )}
                <span>{localizedName}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    isSelected ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {site.energyEfficiencyScorePct}%
                </span>
              </button>
            );
          })}
        </div>

        {isFiltered && (
          <button
            type="button"
            data-testid="regional-compare-all"
            onClick={handleSelectAllSites}
            className="text-xs font-semibold text-orange-700 hover:text-orange-800 hover:underline cursor-pointer whitespace-nowrap"
          >
            {rp.compareAllBtn}
          </button>
        )}
      </div>

      {/* 4-Column Aggregated Regional KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-slate-50/75 border border-slate-200/70 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {rp.kpiFleetEfficiency}
          </p>
          <p
            data-testid="regional-kpi-efficiency"
            className="text-2xl font-bold font-mono tabular-nums text-teal-800 tracking-tight"
          >
            {summary.avgEnergyEfficiencyPct}%
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums truncate">
            {rp.kpiTargetPrefix} {summary.targetEfficiencyPct}% ·{' '}
            {rp.kpiTopSitePrefix}{' '}
            {summary.topPerformer
              ? getLocalizedSiteName(summary.topPerformer)
              : '—'}
          </p>
        </div>

        <div className="bg-slate-50/75 border border-slate-200/70 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {rp.kpiCombinedSolar}
          </p>
          <p
            data-testid="regional-kpi-solar"
            className="text-2xl font-bold font-mono tabular-nums text-slate-950 tracking-tight"
          >
            {summary.totalSolarGenerationKw}
            <span className="text-sm font-medium text-slate-500">
              {' '}
              / {summary.totalSolarCapacityKw} kW
            </span>
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {summary.fleetSolarCapacityFactorPct}% {rp.kpiCapacityFactorSuffix}
          </p>
        </div>

        <div className="bg-slate-50/75 border border-slate-200/70 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {rp.kpiDailySavings}
          </p>
          <p
            data-testid="regional-kpi-savings"
            className="text-2xl font-bold font-mono tabular-nums text-slate-950 tracking-tight"
          >
            {formatInrAmount(summary.totalDailySavingsInr)}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums truncate">
            {rp.kpiSpoilageProtectedPrefix}:{' '}
            {formatInrAmount(summary.totalSpoilageProtectedInr)}
          </p>
        </div>

        <div className="bg-slate-50/75 border border-slate-200/70 rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {rp.kpiDieselCo2}
          </p>
          <p
            data-testid="regional-kpi-diesel"
            className="text-2xl font-bold font-mono tabular-nums text-slate-950 tracking-tight"
          >
            {summary.totalDieselSavedLiters} L
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {summary.totalCo2AvoidedKg} kg {rp.kpiCo2AvoidedSuffix}
          </p>
        </div>
      </div>

      {/* Main Recharts Canvas + Head-to-Head Site Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 8 cols: Recharts Interactive Visualization */}
        <div className="lg:col-span-8 bg-slate-50/50 border border-slate-200/70 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-slate-950 tracking-tight">
              {chartMeta[viewMode].heading}
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {chartMeta[viewMode].sub}
            </p>
          </div>

          <div
            data-testid="regional-recharts-container"
            className="w-full h-[290px] sm:h-[310px]"
          >
            <ResponsiveContainer width="100%" height="100%">
              {viewMode === 'efficiency' ? (
                <BarChart
                  data={efficiencyChartData}
                  margin={{ top: 14, right: 14, left: -12, bottom: 4 }}
                  barGap={6}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      boxShadow: '0 4px 14px rgba(15,23,42,0.08)',
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value ?? 0)}%`,
                      String(name ?? ''),
                    ]}
                    labelFormatter={(_label, payload) =>
                      String(payload?.[0]?.payload?.fullName ?? _label)
                    }
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                    iconType="circle"
                  />
                  <ReferenceLine
                    y={summary.targetEfficiencyPct}
                    stroke={chartColors.target}
                    strokeDasharray="4 4"
                    label={{
                      value: rp.targetBenchmarkLabel,
                      position: 'insideTopRight',
                      fill: '#64748B',
                      fontSize: 11,
                    }}
                  />
                  <Bar
                    dataKey="efficiency"
                    name={rp.seriesEfficiency}
                    fill={chartColors.efficiency}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="solarUtil"
                    name={rp.seriesSolarUtil}
                    fill={chartColors.solar}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="batteryFloor"
                    name={rp.seriesBatteryFloor}
                    fill={chartColors.battery}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                </BarChart>
              ) : viewMode === 'hourly' ? (
                <ComposedChart
                  data={summary.aggregatedHourlySeries}
                  margin={{ top: 14, right: 8, left: -12, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                  />
                  <XAxis
                    dataKey="label"
                    interval={3}
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="kw"
                    unit=" kW"
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="pct"
                    orientation="right"
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      boxShadow: '0 4px 14px rgba(15,23,42,0.08)',
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                    iconType="circle"
                  />
                  <Area
                    yAxisId="kw"
                    type="monotone"
                    dataKey="totalSolarKw"
                    name={rp.seriesFleetSolarKw}
                    fill="#FED7AA"
                    fillOpacity={0.55}
                    stroke={chartColors.solar}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Bar
                    yAxisId="kw"
                    dataKey="totalOptimizedLoadKw"
                    name={rp.seriesFleetLoadKw}
                    fill="#94A3B8"
                    radius={[4, 4, 0, 0]}
                    barSize={12}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="pct"
                    type="monotone"
                    dataKey="avgBatterySocPct"
                    name={rp.seriesAvgSocPct}
                    stroke={chartColors.efficiency}
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              ) : (
                <BarChart
                  data={savingsChartData}
                  margin={{ top: 14, right: 8, left: 4, bottom: 4 }}
                  barGap={8}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="inr"
                    tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="liters"
                    orientation="right"
                    unit=" L"
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      boxShadow: '0 4px 14px rgba(15,23,42,0.08)',
                    }}
                    formatter={(value: unknown, name: unknown) => {
                      const num = Number(value ?? 0);
                      const label = String(name ?? '');
                      if (label === rp.seriesDailySavingsInr) {
                        return [formatInrAmount(num), label];
                      }
                      return [`${num} L`, label];
                    }}
                    labelFormatter={(_label, payload) =>
                      String(payload?.[0]?.payload?.fullName ?? _label)
                    }
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                    iconType="circle"
                  />
                  <Bar
                    yAxisId="inr"
                    dataKey="dailySavingsInr"
                    name={rp.seriesDailySavingsInr}
                    fill={chartColors.savings}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />
                  <Bar
                    yAxisId="liters"
                    dataKey="dieselLiters"
                    name={rp.seriesDieselLiters}
                    fill={chartColors.co2}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right 4 cols: Direct Head-to-Head Site Comparison */}
        <div className="lg:col-span-4 bg-slate-50/75 border border-slate-200/70 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-3">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-slate-950 tracking-tight">
                {rp.headToHeadTitle}
              </h3>
              <p className="text-xs text-slate-500">{rp.headToHeadSub}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  {rp.siteALabel}
                </span>
                <select
                  aria-label={rp.siteALabel}
                  data-testid="regional-compare-site-a"
                  value={compareSiteAId}
                  onChange={(e) => {
                    logFunctionCall('RegionalPerformancePanel.setCompareSiteA', {
                      siteId: e.target.value,
                    });
                    setCompareSiteAId(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/30 cursor-pointer"
                >
                  {summary.allSites.map((site) => (
                    <option key={site.siteId} value={site.siteId}>
                      {getLocalizedSiteName(site)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  {rp.siteBLabel}
                </span>
                <select
                  aria-label={rp.siteBLabel}
                  data-testid="regional-compare-site-b"
                  value={compareSiteBId}
                  onChange={(e) => {
                    logFunctionCall('RegionalPerformancePanel.setCompareSiteB', {
                      siteId: e.target.value,
                    });
                    setCompareSiteBId(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/30 cursor-pointer"
                >
                  {summary.allSites.map((site) => (
                    <option key={site.siteId} value={site.siteId}>
                      {getLocalizedSiteName(site)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {siteDelta && (
              <dl className="divide-y divide-slate-200/80 border-t border-slate-200/80 pt-1 text-xs">
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-600">{rp.deltaEfficiency}</dt>
                  <dd className="font-mono tabular-nums font-semibold text-right">
                    <span className="text-slate-900">
                      {siteDelta.siteA.energyEfficiencyScorePct}%
                    </span>{' '}
                    <span
                      className={
                        siteDelta.efficiencyDeltaPct >= 0
                          ? 'text-teal-700'
                          : 'text-red-700'
                      }
                    >
                      ({formatSignedDelta(siteDelta.efficiencyDeltaPct, '%')})
                    </span>
                  </dd>
                </div>

                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-600">{rp.deltaSolarUtil}</dt>
                  <dd className="font-mono tabular-nums font-semibold text-right">
                    <span className="text-slate-900">
                      {siteDelta.siteA.solarUtilizationPct}%
                    </span>{' '}
                    <span
                      className={
                        siteDelta.solarUtilizationDeltaPct >= 0
                          ? 'text-teal-700'
                          : 'text-amber-700'
                      }
                    >
                      ({formatSignedDelta(siteDelta.solarUtilizationDeltaPct, '%')})
                    </span>
                  </dd>
                </div>

                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-600">{rp.deltaBatteryFloor}</dt>
                  <dd className="font-mono tabular-nums font-semibold text-right">
                    <span className="text-slate-900">
                      {siteDelta.siteA.batteryReservePct}%
                    </span>{' '}
                    <span
                      className={
                        siteDelta.batteryReserveDeltaPct >= 0
                          ? 'text-teal-700'
                          : 'text-red-700'
                      }
                    >
                      ({formatSignedDelta(siteDelta.batteryReserveDeltaPct, '%')})
                    </span>
                  </dd>
                </div>

                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-600">{rp.deltaDailySavings}</dt>
                  <dd className="font-mono tabular-nums font-semibold text-right">
                    <span className="text-slate-900">
                      {formatInrAmount(siteDelta.siteA.dailyTotalSavingsInr)}
                    </span>{' '}
                    <span
                      className={
                        siteDelta.dailySavingsDeltaInr >= 0
                          ? 'text-teal-700'
                          : 'text-slate-600'
                      }
                    >
                      ({formatSignedInrDelta(siteDelta.dailySavingsDeltaInr)})
                    </span>
                  </dd>
                </div>

                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-600">{rp.deltaHoldover}</dt>
                  <dd className="font-mono tabular-nums font-semibold text-right">
                    <span className="text-slate-900">
                      +{siteDelta.siteA.holdoverGainHours}h
                    </span>{' '}
                    <span
                      className={
                        siteDelta.holdoverDeltaHours >= 0
                          ? 'text-teal-700'
                          : 'text-amber-700'
                      }
                    >
                      ({formatSignedDelta(siteDelta.holdoverDeltaHours, 'h')})
                    </span>
                  </dd>
                </div>
              </dl>
            )}
          </div>

          {siteDelta && siteDelta.siteA.siteId !== activePresetId && (
            <button
              type="button"
              onClick={() => {
                logFunctionCall('RegionalPerformancePanel.switchFromCompare', {
                  siteId: siteDelta.siteA.siteId,
                });
                onSelectSite(siteDelta.siteA.siteId);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-950 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[38px]"
            >
              <span>{rp.switchToSiteBtn}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Connected Sites Breakdown Comparison Table */}
      <div className="space-y-2.5 pt-1">
        <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
          {rp.tableTitle}
        </h3>
        <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
          <table className="w-full min-w-[640px] text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200/80 text-slate-500 font-semibold">
                <th className="py-2.5 px-3.5">{rp.colSite}</th>
                <th className="py-2.5 px-3">{rp.colCrop}</th>
                <th className="py-2.5 px-3 text-right">{rp.colEfficiency}</th>
                <th className="py-2.5 px-3 text-right">{rp.colSolarOutput}</th>
                <th className="py-2.5 px-3 text-right">{rp.colBatteryFloor}</th>
                <th className="py-2.5 px-3 text-right">{rp.colDailySavings}</th>
                <th className="py-2.5 px-3.5 text-right">{rp.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.allSites.map((site) => {
                const cropConfig = APP_CONFIG.crops[site.cropType];
                const cropName =
                  cropConfig.namesVernacular[language] ?? cropConfig.nameEn;
                const isSelectedInChart = selectedSiteIds.includes(site.siteId);
                return (
                  <tr
                    key={site.siteId}
                    className={`transition-colors ${
                      site.isActiveSite
                        ? 'bg-orange-50/40'
                        : isSelectedInChart
                        ? 'bg-white hover:bg-slate-50/80'
                        : 'bg-slate-50/40 text-slate-400'
                    }`}
                  >
                    <td className="py-3 px-3.5">
                      <p className="font-semibold text-slate-950">
                        {getLocalizedSiteName(site)}
                        {site.isActiveSite && (
                          <span className="ml-2 text-[11px] font-semibold text-orange-700">
                            · {rp.activeSiteTag}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {site.district} · {site.batteryCapacityKwh} kWh
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {cropName}{' '}
                      <span className="font-mono tabular-nums text-slate-500">
                        ({site.tonnageMt} MT)
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold">
                      <span
                        className={
                          site.energyEfficiencyScorePct >=
                          summary.targetEfficiencyPct
                            ? 'text-teal-700'
                            : site.energyEfficiencyScorePct >= 65
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }
                      >
                        {site.energyEfficiencyScorePct}%
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      {site.solarGenerationKw} / {site.solarCapacityKw} kW
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      {site.batteryReservePct}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatInrAmount(site.dailyTotalSavingsInr)}
                    </td>
                    <td className="py-3 px-3.5 text-right">
                      {site.isActiveSite ? (
                        <span className="text-[11px] font-semibold text-slate-500">
                          {rp.currentlyActiveLabel}
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid={`regional-inspect-${site.siteId}`}
                          onClick={() => {
                            logFunctionCall('RegionalPerformancePanel.inspectSite', {
                              siteId: site.siteId,
                            });
                            onSelectSite(site.siteId);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-orange-700 hover:text-orange-800 hover:bg-orange-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <span>{rp.inspectSiteBtn}</span>
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
