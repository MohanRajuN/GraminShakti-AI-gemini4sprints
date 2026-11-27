/**
 * ============================================================================
 * FEATURE: 24-Hour Thermal Decay, Solar/SOC & Battery Degradation Charts
 * ============================================================================
 * Visualizes the live deterministic outputs of the GraminShakti AI engineering
 * simulation engines as crisp, responsive SVG telemetry graphs paired with a
 * 4-column tabular KPI summary strip:
 *   1. Cold-Room Holdover Gain (hours extended during outage)
 *   2. Post-Harvest Value Protected (INR & kg prevented from spoilage)
 *   3. Diesel Runtime & Fuel Saved (% reduction & liters avoided)
 *   4. Minimum Battery SOC Floor (% optimized vs. baseline)
 *   5. 36-Month LiFePO4 Battery Degradation Trend & Predictive Maintenance
 *      Forecast driven by live daily Depth-of-Discharge (DoD %), equivalent
 *      full cycles (EFC), and ambient heatwave thermal stress.
 *
 * Use Cases:
 * 1. Giving FPO operators and judges instant visual proof of how predictive
 *    pre-cooling flattens cold-room temperature drift during rural outages.
 * 2. Comparing baseline vs. load-shifted battery state-of-charge trajectories
 *    and 24-hour discharge wear trends against midday solar generation.
 * 3. Predicting when LiFePO4 battery cell rebalancing / maintenance will be
 *    required (80% SOH threshold) under current vs. load-shifted patterns.
 * ============================================================================
 */

import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import type {
  BatteryDegradationForecast,
  SupportedLanguage,
  TariffSolarWindowResult,
  ThermalDecayResult,
} from '../types/graminshakti';
import { getUiCopy } from '../utils/uiTranslations';

interface ThermalSolarChartProps {
  thermal: ThermalDecayResult;
  tariffSolar: TariffSolarWindowResult;
  degradation: BatteryDegradationForecast;
  language: SupportedLanguage;
}

const CHART_WIDTH = 560;
const CHART_HEIGHT = 220;
const PAD = { top: 18, right: 16, bottom: 28, left: 42 };
const PLOT_W = CHART_WIDTH - PAD.left - PAD.right;
const PLOT_H = CHART_HEIGHT - PAD.top - PAD.bottom;

/**
 * Maps an hour index (0–23) to its SVG X coordinate within the plot area.
 *
 * @param hour - Hour index 0 to 23.
 * @returns X coordinate in SVG units.
 */
function xForHour(hour: number): number {
  return PAD.left + (hour / 23) * PLOT_W;
}

/**
 * Maps a numeric value within [min, max] to its SVG Y coordinate.
 *
 * @param val - Data value.
 * @param min - Y-axis minimum.
 * @param max - Y-axis maximum.
 * @returns Y coordinate in SVG units.
 */
function yForVal(val: number, min: number, max: number): number {
  const clamped = Math.max(min, Math.min(max, val));
  const ratio = (clamped - min) / Math.max(1, max - min);
  return PAD.top + PLOT_H - ratio * PLOT_H;
}

/**
 * Builds an SVG `<path d="...">` polyline string from an array of (x, y) pairs.
 *
 * @param points - Ordered array of coordinates.
 * @returns SVG path string.
 */
function buildLinePath(points: Array<{ x: number; y: number }>): string {
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
}

const DEG_WIDTH = 1120;
const DEG_HEIGHT = 216;
const DEG_PAD = { top: 20, right: 28, bottom: 28, left: 48 };
const DEG_PLOT_W = DEG_WIDTH - DEG_PAD.left - DEG_PAD.right;
const DEG_PLOT_H = DEG_HEIGHT - DEG_PAD.top - DEG_PAD.bottom;
const SOH_MIN = 65;
const SOH_MAX = 100;

/**
 * Maps a forecast month index (0–horizon) to its SVG X coordinate on the
 * battery degradation chart.
 *
 * @param month - Month offset from now.
 * @param horizonMonths - Total horizontal forecast span in months.
 * @returns X coordinate in SVG units.
 */
function xForMonth(month: number, horizonMonths: number): number {
  return DEG_PAD.left + (month / Math.max(1, horizonMonths)) * DEG_PLOT_W;
}

/**
 * Maps a State-of-Health percentage (SOH %) to its SVG Y coordinate on the
 * battery degradation chart.
 *
 * @param sohPct - Battery State of Health percentage (65–100).
 * @returns Y coordinate in SVG units.
 */
function yForSoh(sohPct: number): number {
  const clamped = Math.max(SOH_MIN, Math.min(SOH_MAX, sohPct));
  const ratio = (clamped - SOH_MIN) / (SOH_MAX - SOH_MIN);
  return DEG_PAD.top + DEG_PLOT_H - ratio * DEG_PLOT_H;
}

/**
 * Renders the 4-column measurable impact KPI strip, dual 24-hour engineering
 * telemetry charts (Thermal Drift & Solar/Battery SOC with 24h wear trend),
 * and the 36-month LiFePO4 Battery Degradation & Predictive Maintenance chart.
 *
 * @param props - Live thermal-decay, solar/tariff, degradation, and language.
 * @returns KPI strip and charts JSX element.
 */
export function ThermalSolarChart({
  thermal,
  tariffSolar,
  degradation,
  language,
}: ThermalSolarChartProps) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [warningsExpanded, setWarningsExpanded] = useState<boolean>(true);
  const copy = getUiCopy(language);
  const localizedCrop =
    Object.values(APP_CONFIG.crops).find((c) => c.nameEn === thermal.cropName)
      ?.namesVernacular[language] ?? thermal.cropName;

  const maxTempY = Math.max(
    thermal.criticalTempC + 6,
    ...thermal.hourlyCurve.map((p) => p.baselineRoomTempC + 2),
    24
  );
  const minTempY = Math.max(0, Math.floor(thermal.recommendedPreCoolTargetC - 2));

  const baselineTempPath = buildLinePath(
    thermal.hourlyCurve.map((p) => ({
      x: xForHour(p.hour),
      y: yForVal(p.baselineRoomTempC, minTempY, maxTempY),
    }))
  );
  const preCooledTempPath = buildLinePath(
    thermal.hourlyCurve.map((p) => ({
      x: xForHour(p.hour),
      y: yForVal(p.preCooledRoomTempC, minTempY, maxTempY),
    }))
  );

  const maxSolarKw = Math.max(10, ...tariffSolar.hourlyProfile.map((p) => p.solarKw));
  const solarAreaPath = [
    `M ${xForHour(0).toFixed(1)} ${(PAD.top + PLOT_H).toFixed(1)}`,
    ...tariffSolar.hourlyProfile.map(
      (p) =>
        `L ${xForHour(p.hour).toFixed(1)} ${yForVal((p.solarKw / maxSolarKw) * 85, 0, 100).toFixed(1)}`
    ),
    `L ${xForHour(23).toFixed(1)} ${(PAD.top + PLOT_H).toFixed(1)} Z`,
  ].join(' ');

  const baselineSocPath = buildLinePath(
    tariffSolar.hourlyProfile.map((p) => ({
      x: xForHour(p.hour),
      y: yForVal(p.baselineSocPct, 0, 100),
    }))
  );
  const optimizedSocPath = buildLinePath(
    tariffSolar.hourlyProfile.map((p) => ({
      x: xForHour(p.hour),
      y: yForVal(p.optimizedSocPct, 0, 100),
    }))
  );

  // Subtle 24-hour discharge health headroom trend line overlaid on the SOC chart
  const dailyWearTrendPath = buildLinePath(
    degradation.hourlyWearIndexBaseline.map((val, hour) => ({
      x: xForHour(hour),
      y: yForVal(val, 0, 100),
    }))
  );

  // 36-Month SOH Degradation Trend Lines & Preserved-Life Shaded Band
  const baselineSohPath = buildLinePath(
    degradation.monthlyCurve.map((pt) => ({
      x: xForMonth(pt.month, degradation.horizonMonths),
      y: yForSoh(pt.baselineSohPct),
    }))
  );
  const optimizedSohPath = buildLinePath(
    degradation.monthlyCurve.map((pt) => ({
      x: xForMonth(pt.month, degradation.horizonMonths),
      y: yForSoh(pt.optimizedSohPct),
    }))
  );

  const longevityBandPath = [
    ...degradation.monthlyCurve.map((pt, idx) =>
      `${idx === 0 ? 'M' : 'L'} ${xForMonth(pt.month, degradation.horizonMonths).toFixed(1)} ${yForSoh(pt.optimizedSohPct).toFixed(1)}`
    ),
    ...[...degradation.monthlyCurve]
      .reverse()
      .map(
        (pt) =>
          `L ${xForMonth(pt.month, degradation.horizonMonths).toFixed(1)} ${yForSoh(pt.baselineSohPct).toFixed(1)}`
      ),
    'Z',
  ].join(' ');

  const selectedThermal =
    hoveredHour !== null ? thermal.hourlyCurve[hoveredHour] : null;
  const selectedEnergy =
    hoveredHour !== null ? tariffSolar.hourlyProfile[hoveredHour] : null;
  const selectedMonthPoint =
    hoveredMonth !== null ? degradation.monthlyCurve[hoveredMonth] : null;

  const riskTextColor =
    thermal.riskSeverity === 'CRITICAL'
      ? 'text-red-700'
      : thermal.riskSeverity === 'WATCH'
        ? 'text-amber-700'
        : 'text-emerald-700';

  const maintenanceStatusColor =
    degradation.maintenanceStatus === 'SERVICE_SOON'
      ? 'text-red-700'
      : degradation.maintenanceStatus === 'PLAN_SERVICE'
        ? 'text-amber-700'
        : 'text-teal-700';

  const maintenanceStatusLabel = degradation.maintenanceDueWithin30Days
    ? `${copy.charts.urgentService} (${degradation.baselineDaysToMaintenance}d)`
    : degradation.maintenanceStatus === 'SERVICE_SOON'
      ? copy.charts.serviceSoon
      : degradation.maintenanceStatus === 'PLAN_SERVICE'
        ? copy.charts.planService
        : copy.charts.healthyHorizon;

  const baselineMaintInHorizon =
    degradation.baselineMonthsToMaintenance <= degradation.horizonMonths;
  const optimizedMaintInHorizon =
    degradation.optimizedMonthsToMaintenance <= degradation.horizonMonths;
  const maintY = yForSoh(degradation.maintenanceThresholdSohPct);

  return (
    <div className="space-y-6">
      {/* 4-Column Responsive Hero Impact KPI Tiles (1-col mobile, 2x2 tablet, 4-col desktop) */}
      <div
        aria-label={copy.kpis.holdoverGain}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
      >
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">{copy.kpis.holdoverGain}</p>
          <p className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-slate-950 tracking-tight">
            +{thermal.holdoverExtensionHours.toFixed(1)} {copy.controls.hrsUnit}
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            {copy.kpis.spoilageHorizon}: {thermal.baselineHoursToSpoilage}h → {thermal.preCooledHoursToSpoilage}h
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">{copy.kpis.cropValueProtected}</p>
          <p className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-teal-700 tracking-tight">
            ₹{thermal.cropValueProtectedInr.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            {thermal.spoilagePreventedKg.toLocaleString('en-IN')} {copy.kpis.savedLabel} · {copy.kpis.lossLabel} {thermal.baselineSpoilageLossPct}% → {thermal.preCooledSpoilageLossPct}%
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">{copy.kpis.dieselAvoided}</p>
          <p className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-slate-950 tracking-tight">
            {tariffSolar.dieselReductionPct}%
            <span className="text-sm font-normal text-slate-500 ml-1.5">
              ({tariffSolar.dieselLitersSaved.toFixed(1)} L)
            </span>
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            {copy.kpis.fuelLabel} ₹{tariffSolar.dieselCostSavedInr.toLocaleString('en-IN')} + {copy.kpis.tariffLabel} ₹{tariffSolar.tariffCostSavedInr.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">{copy.kpis.batteryFloor}</p>
          <p className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-slate-950 tracking-tight">
            {tariffSolar.minBatterySocOptimizedPct.toFixed(0)}%
            <span className="text-sm font-normal text-slate-500 ml-1.5">
              {copy.kpis.vsBase} {tariffSolar.minBatterySocBaselinePct.toFixed(0)}%
            </span>
          </p>
          <p className={`text-xs font-semibold ${riskTextColor}`}>
            {copy.kpis.riskLabel}: {thermal.riskSeverity} ·{' '}
            {tariffSolar.brownoutPrevented
              ? copy.kpis.brownoutPrevented
              : copy.kpis.reserveTight}
          </p>
        </div>
      </div>

      {/* Dual Engineering Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Cold-Room Thermal Decay & Pre-Cooling Trajectory */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-950 tracking-tight">
                {copy.charts.thermalTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {localizedCrop} · {copy.charts.preCoolTarget} {thermal.recommendedPreCoolTargetC}°C · {copy.charts.criticalTemp} {thermal.criticalTempC}°C
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-teal-600 inline-block" /> {copy.charts.preCooledLegend}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-red-600 inline-block" /> {copy.charts.baselineLegend}
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            role="img"
            aria-label={copy.charts.thermalTitle}
            className="w-full h-auto select-none"
            onMouseLeave={() => setHoveredHour(null)}
          >
            {/* Shaded Pre-Cool & Outage Bands */}
            {thermal.hourlyCurve.map((pt) => {
              const x = xForHour(pt.hour);
              const stepW = PLOT_W / 23;
              if (pt.isOutage) {
                return (
                  <rect
                    key={`outage-t-${pt.hour}`}
                    x={x - stepW / 2}
                    y={PAD.top}
                    width={stepW}
                    height={PLOT_H}
                    fill="#FEF2F2"
                  />
                );
              }
              if (pt.isPreCoolWindow) {
                return (
                  <rect
                    key={`precool-t-${pt.hour}`}
                    x={x - stepW / 2}
                    y={PAD.top}
                    width={stepW}
                    height={PLOT_H}
                    fill="#F0FDFA"
                  />
                );
              }
              return null;
            })}

            {/* Horizontal gridlines */}
            {[0, 0.33, 0.66, 1].map((frac) => {
              const val = minTempY + (maxTempY - minTempY) * frac;
              const y = yForVal(val, minTempY, maxTempY);
              return (
                <g key={`ty-${frac}`}>
                  <line
                    x1={PAD.left}
                    y1={y}
                    x2={CHART_WIDTH - PAD.right}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={PAD.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {val.toFixed(0)}°C
                  </text>
                </g>
              );
            })}

            {/* Critical spoilage threshold line */}
            <line
              x1={PAD.left}
              y1={yForVal(thermal.criticalTempC, minTempY, maxTempY)}
              x2={CHART_WIDTH - PAD.right}
              y2={yForVal(thermal.criticalTempC, minTempY, maxTempY)}
              stroke="#F59E0B"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <text
              x={CHART_WIDTH - PAD.right - 4}
              y={yForVal(thermal.criticalTempC, minTempY, maxTempY) - 5}
              textAnchor="end"
              className="fill-amber-700 text-[10px] font-mono"
            >
              {thermal.criticalTempC}°C
            </text>

            {/* Curves */}
            <path
              d={baselineTempPath}
              fill="none"
              stroke="#DC2626"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
            <path
              d={preCooledTempPath}
              fill="none"
              stroke="#0D9488"
              strokeWidth={2.5}
            />

            {/* X-axis ticks */}
            {[0, 4, 8, 12, 16, 20, 23].map((hr) => (
              <text
                key={`tx-${hr}`}
                x={xForHour(hr)}
                y={CHART_HEIGHT - 8}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {hr.toString().padStart(2, '0')}:00
              </text>
            ))}

            {/* Hover vertical guide & invisible hit strips */}
            {hoveredHour !== null && (
              <line
                x1={xForHour(hoveredHour)}
                y1={PAD.top}
                x2={xForHour(hoveredHour)}
                y2={PAD.top + PLOT_H}
                stroke="#64748B"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            )}
            {thermal.hourlyCurve.map((pt) => (
              <rect
                key={`hit-t-${pt.hour}`}
                x={xForHour(pt.hour) - PLOT_W / 46}
                y={PAD.top}
                width={PLOT_W / 23}
                height={PLOT_H}
                fill="transparent"
                onMouseEnter={() => setHoveredHour(pt.hour)}
              />
            ))}
          </svg>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-600 pt-2 border-t border-slate-100 font-mono tabular-nums min-h-[24px]">
            {selectedThermal ? (
              <>
                <span>
                  {selectedThermal.label} · {selectedThermal.isOutage ? 'CUT' : selectedThermal.isPreCoolWindow ? 'PRE-COOL' : 'GRID'}
                </span>
                <span>
                  {copy.charts.preCooledLegend}: {selectedThermal.preCooledRoomTempC}°C / {copy.charts.baselineLegend}: {selectedThermal.baselineRoomTempC}°C
                </span>
              </>
            ) : (
              <>
                <span className="text-slate-400 font-sans">{copy.charts.thermalHint}</span>
                <span className="text-slate-400 font-sans">{copy.charts.hoverInspect}</span>
              </>
            )}
          </div>
        </div>

        {/* Chart 2: Solar Generation & Battery SOC Projection */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-950 tracking-tight">
                  {copy.charts.solarTitle}
                </h3>
                {degradation.maintenanceDueWithin30Days && (
                  <span
                    role="status"
                    aria-label={`${copy.charts.urgentService} (${degradation.baselineDaysToMaintenance}d)`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-semibold font-mono tabular-nums"
                  >
                    <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>&le;30d ({degradation.baselineDaysToMaintenance}d)</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {copy.charts.preCoolWindow} {tariffSolar.recommendedPreCoolStartHour.toString().padStart(2, '0')}:00–{tariffSolar.recommendedPreCoolEndHour.toString().padStart(2, '0')}:00 · {copy.charts.reserveFloor}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-slate-900 inline-block" /> {copy.charts.optimizedSoc}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" /> {copy.charts.baseSoc}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dotted border-violet-600 inline-block" /> {copy.charts.wearTrend}
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            role="img"
            aria-label={copy.charts.solarTitle}
            className="w-full h-auto select-none"
            onMouseLeave={() => setHoveredHour(null)}
          >
            {/* Outage band */}
            {tariffSolar.hourlyProfile.map((pt) => {
              if (!pt.gridAvailable) {
                const x = xForHour(pt.hour);
                const stepW = PLOT_W / 23;
                return (
                  <rect
                    key={`outage-s-${pt.hour}`}
                    x={x - stepW / 2}
                    y={PAD.top}
                    width={stepW}
                    height={PLOT_H}
                    fill="#FEF2F2"
                  />
                );
              }
              return null;
            })}

            {/* Solar irradiance area */}
            <path d={solarAreaPath} fill="#FFEDD5" opacity={0.75} />

            {/* Horizontal gridlines */}
            {[0, 20, 50, 80, 100].map((val) => {
              const y = yForVal(val, 0, 100);
              return (
                <g key={`sy-${val}`}>
                  <line
                    x1={PAD.left}
                    y1={y}
                    x2={CHART_WIDTH - PAD.right}
                    y2={y}
                    stroke={val === 20 ? '#F97316' : '#E2E8F0'}
                    strokeWidth={1}
                    strokeDasharray={val === 20 ? '4 4' : undefined}
                  />
                  <text
                    x={PAD.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    className={`text-[10px] font-mono ${val === 20 ? 'fill-orange-700' : 'fill-slate-400'}`}
                  >
                    {val}%
                  </text>
                </g>
              );
            })}

            {/* SOC trajectories & 24h Discharge Health Trend */}
            <path
              d={baselineSocPath}
              fill="none"
              stroke="#94A3B8"
              strokeWidth={1.8}
              strokeDasharray="5 4"
            />
            <path
              d={optimizedSocPath}
              fill="none"
              stroke="#0F172A"
              strokeWidth={2.5}
            />
            {dailyWearTrendPath && (
              <path
                d={dailyWearTrendPath}
                fill="none"
                stroke="#7C3AED"
                strokeWidth={1.8}
                strokeDasharray="3 3"
              />
            )}

            {/* X-axis ticks */}
            {[0, 4, 8, 12, 16, 20, 23].map((hr) => (
              <text
                key={`sx-${hr}`}
                x={xForHour(hr)}
                y={CHART_HEIGHT - 8}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {hr.toString().padStart(2, '0')}:00
              </text>
            ))}

            {hoveredHour !== null && (
              <line
                x1={xForHour(hoveredHour)}
                y1={PAD.top}
                x2={xForHour(hoveredHour)}
                y2={PAD.top + PLOT_H}
                stroke="#64748B"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            )}
            {tariffSolar.hourlyProfile.map((pt) => (
              <rect
                key={`hit-s-${pt.hour}`}
                x={xForHour(pt.hour) - PLOT_W / 46}
                y={PAD.top}
                width={PLOT_W / 23}
                height={PLOT_H}
                fill="transparent"
                onMouseEnter={() => setHoveredHour(pt.hour)}
              />
            ))}
          </svg>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-600 pt-2 border-t border-slate-100 font-mono tabular-nums min-h-[24px]">
            {selectedEnergy ? (
              <>
                <span>
                  {selectedEnergy.label} · {selectedEnergy.solarKw} kW · ₹{selectedEnergy.tariffInrPerKwh}/kWh
                </span>
                <span>
                  {copy.charts.optimizedSoc}: {selectedEnergy.optimizedSocPct}% / {copy.charts.baseSoc}: {selectedEnergy.baselineSocPct}%
                </span>
              </>
            ) : (
              <>
                <span className="text-slate-400 font-sans">{copy.charts.solarHint}</span>
                <span className="text-slate-400 font-sans">
                  {copy.charts.peakAvoided}: {tariffSolar.peakTariffAvoidedHours}h
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Chart 3: Predictive Battery Degradation Trend & Maintenance Forecast (36 Months) */}
      <section
        id="battery-degradation-chart"
        aria-label={copy.charts.degradationTitle}
        className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5 scroll-mt-20"
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-base font-bold text-slate-950 tracking-tight">
                {copy.charts.degradationTitle}
              </h3>
              {degradation.maintenanceDueWithin30Days && (
                <button
                  type="button"
                  onClick={() => setWarningsExpanded((prev) => !prev)}
                  aria-expanded={warningsExpanded}
                  aria-controls="battery-discharge-warnings-panel"
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 border border-red-300 text-red-900 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                  <span className="font-mono tabular-nums">
                    {degradation.baselineDaysToMaintenance}d
                  </span>
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-sm bg-red-600 text-white text-[10px] font-mono font-bold tabular-nums">
                    {degradation.dischargeThresholdWarnings.length}
                  </span>
                  {warningsExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {copy.charts.degradationSub} ({degradation.baselineDailyDodPct}% → {degradation.optimizedDailyDodPct}% DoD · {degradation.ambientTempC}°C)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 shrink-0 pt-0.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 bg-violet-700 inline-block" /> {copy.charts.loadShiftedSoh}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 border-t-2 border-dashed border-red-600 inline-block" /> {copy.charts.unshiftedSoh}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 border-t-2 border-dashed border-amber-500 inline-block" /> {copy.charts.maintThreshold}
            </span>
          </div>
        </div>

        {/* 30-Day Maintenance Discharge Threshold Warning Breakdown */}
        {degradation.maintenanceDueWithin30Days &&
          warningsExpanded &&
          degradation.dischargeThresholdWarnings.length > 0 && (
            <div
              id="battery-discharge-warnings-panel"
              role="alert"
              className="rounded-xl bg-red-50/80 border border-red-200 p-4 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-red-200/80">
                <div className="flex items-center gap-2 text-xs font-semibold text-red-950">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                  <span>
                    {copy.charts.urgentService} ({degradation.baselineDaysToMaintenance}d)
                  </span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-red-800">
                  {degradation.dischargeThresholdWarnings.length} {copy.maintenanceBanner.thresholdBreaches}
                </span>
              </div>

              <div
                className={`grid grid-cols-1 gap-3 ${
                  degradation.dischargeThresholdWarnings.length === 2 ||
                  degradation.dischargeThresholdWarnings.length === 4
                    ? 'md:grid-cols-2'
                    : 'md:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {degradation.dischargeThresholdWarnings.map((warning) => (
                  <div
                    key={warning.id}
                    className="bg-white border border-red-200/90 rounded-xl p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-950">
                        {warning.title}
                      </p>
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-sm shrink-0 ${
                          warning.severity === 'CRITICAL'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {warning.severity}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono tabular-nums text-red-700 font-medium">
                      {warning.measuredValue}{' '}
                      <span className="text-slate-500 font-normal">
                        ({warning.thresholdLabel})
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {warning.mitigationHint}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* Predictive Maintenance KPI Summary Grid (clean responsive tiles for 1/2/4 columns) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="px-4 py-3.5 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
            <p className="text-[11px] font-medium text-slate-500">
              {copy.charts.unshiftedDue}
            </p>
            <p className="text-base font-bold font-mono tabular-nums text-slate-950">
              {degradation.maintenanceDueWithin30Days ? (
                <>
                  {degradation.baselineDaysToMaintenance}d
                  <span className="text-xs font-normal text-slate-500 ml-1.5">
                    (~{degradation.baselineMonthsToMaintenance}m)
                  </span>
                </>
              ) : (
                <>
                  ~{degradation.baselineMonthsToMaintenance} mos
                  <span className="text-xs font-normal text-slate-500 ml-1.5">
                    ({degradation.baselineMaintenanceDateLabel})
                  </span>
                </>
              )}
            </p>
            <p className={`text-[11px] font-medium ${maintenanceStatusColor}`}>
              {maintenanceStatusLabel}
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
            <p className="text-[11px] font-medium text-slate-500">
              {copy.charts.shiftedDue}
            </p>
            <p className="text-base font-bold font-mono tabular-nums text-violet-700">
              ~{degradation.optimizedMonthsToMaintenance} mos
              <span className="text-xs font-normal text-slate-500 ml-1.5">
                ({degradation.optimizedMaintenanceDateLabel})
              </span>
            </p>
            <p className="text-[11px] font-mono tabular-nums text-teal-700 font-medium">
              {degradation.lifeExtensionMonths > 0
                ? `+${degradation.lifeExtensionMonths} ${copy.charts.serviceIntervalGained}`
                : copy.charts.healthyHorizon}
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
            <p className="text-[11px] font-medium text-slate-500">
              {copy.charts.monthlyFade}
            </p>
            <p className="text-base font-bold font-mono tabular-nums text-slate-950">
              -{degradation.optimizedMonthlyFadePct.toFixed(2)}%
              <span className="text-xs font-normal text-slate-500 ml-1.5">
                vs -{degradation.baselineMonthlyFadePct.toFixed(2)}%/mo
              </span>
            </p>
            <p className="text-[11px] font-mono tabular-nums text-slate-600">
              EFC {degradation.optimizedDailyEfc}/d vs {degradation.baselineDailyEfc}/d
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-xl bg-slate-50/80 border border-slate-200/75 space-y-1">
            <p className="text-[11px] font-medium text-slate-500">
              {copy.charts.recommendedAction}
            </p>
            <p className="text-sm font-semibold text-slate-950">
              {maintenanceStatusLabel}
            </p>
            <p className="text-[11px] text-slate-600">
              {copy.charts.triggerFloor}
            </p>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${DEG_WIDTH} ${DEG_HEIGHT}`}
          role="img"
          aria-label={copy.charts.degradationTitle}
          className="w-full h-auto select-none"
          onMouseLeave={() => setHoveredMonth(null)}
        >
          {/* Maintenance zone shading below 80% SOH */}
          <rect
            x={DEG_PAD.left}
            y={maintY}
            width={DEG_PLOT_W}
            height={DEG_PAD.top + DEG_PLOT_H - maintY}
            fill="#FEF2F2"
          />

          {/* Horizontal SOH gridlines */}
          {[65, 70, 80, 90, 100].map((soh) => {
            const y = yForSoh(soh);
            const isThreshold = soh === degradation.maintenanceThresholdSohPct;
            return (
              <g key={`soh-y-${soh}`}>
                <line
                  x1={DEG_PAD.left}
                  y1={y}
                  x2={DEG_WIDTH - DEG_PAD.right}
                  y2={y}
                  stroke={isThreshold ? '#D97706' : '#E2E8F0'}
                  strokeWidth={isThreshold ? 1.5 : 1}
                  strokeDasharray={isThreshold ? '6 4' : undefined}
                />
                <text
                  x={DEG_PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className={`text-[10px] font-mono ${
                    isThreshold ? 'fill-amber-700 font-semibold' : 'fill-slate-400'
                  }`}
                >
                  {soh}%
                </text>
              </g>
            );
          })}

          <text
            x={DEG_WIDTH - DEG_PAD.right - 6}
            y={maintY - 5}
            textAnchor="end"
            className="fill-amber-700 text-[10px] font-mono font-semibold"
          >
            80% SOH Maintenance Required Threshold
          </text>

          {/* Shaded Battery Life Preserved Band */}
          <path d={longevityBandPath} fill="#EDE9FE" opacity={0.55} />

          {/* Degradation Trend Lines */}
          <path
            d={baselineSohPath}
            fill="none"
            stroke="#DC2626"
            strokeWidth={2.2}
            strokeDasharray="6 4"
          />
          <path
            d={optimizedSohPath}
            fill="none"
            stroke="#6D28D9"
            strokeWidth={2.8}
          />

          {/* Baseline Maintenance Crossing Marker */}
          {baselineMaintInHorizon && (
            <g>
              <line
                x1={xForMonth(degradation.baselineMonthsToMaintenance, degradation.horizonMonths)}
                y1={maintY}
                x2={xForMonth(degradation.baselineMonthsToMaintenance, degradation.horizonMonths)}
                y2={DEG_PAD.top + DEG_PLOT_H}
                stroke="#DC2626"
                strokeWidth={1.2}
                strokeDasharray="3 3"
              />
              <circle
                cx={xForMonth(degradation.baselineMonthsToMaintenance, degradation.horizonMonths)}
                cy={maintY}
                r={5}
                fill="#DC2626"
                stroke="#FFFFFF"
                strokeWidth={2}
              />
              <text
                x={
                  xForMonth(degradation.baselineMonthsToMaintenance, degradation.horizonMonths) >
                  DEG_PAD.left + 195
                    ? xForMonth(degradation.baselineMonthsToMaintenance, degradation.horizonMonths) - 10
                    : xForMonth(degradation.baselineMonthsToMaintenance, degradation.horizonMonths) + 10
                }
                y={maintY + 18}
                textAnchor={
                  xForMonth(degradation.baselineMonthsToMaintenance, degradation.horizonMonths) >
                  DEG_PAD.left + 195
                    ? 'end'
                    : 'start'
                }
                className="fill-red-700 text-[10px] font-mono font-semibold"
              >
                Unshifted Maint: +{degradation.baselineMonthsToMaintenance}m ({degradation.baselineMaintenanceDateLabel})
              </text>
            </g>
          )}

          {/* Optimized Maintenance Crossing Marker */}
          {optimizedMaintInHorizon &&
            degradation.optimizedMonthsToMaintenance !==
              degradation.baselineMonthsToMaintenance && (
              <g>
                <line
                  x1={xForMonth(degradation.optimizedMonthsToMaintenance, degradation.horizonMonths)}
                  y1={maintY}
                  x2={xForMonth(degradation.optimizedMonthsToMaintenance, degradation.horizonMonths)}
                  y2={DEG_PAD.top + DEG_PLOT_H}
                  stroke="#6D28D9"
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                />
                <circle
                  cx={xForMonth(degradation.optimizedMonthsToMaintenance, degradation.horizonMonths)}
                  cy={maintY}
                  r={5}
                  fill="#6D28D9"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <text
                  x={Math.min(
                    DEG_WIDTH - DEG_PAD.right - 72,
                    Math.max(
                      DEG_PAD.left + 72,
                      xForMonth(degradation.optimizedMonthsToMaintenance, degradation.horizonMonths)
                    )
                  )}
                  y={maintY - 18}
                  textAnchor="middle"
                  className="fill-violet-800 text-[10px] font-mono font-semibold"
                >
                  Shifted Maint: +{degradation.optimizedMonthsToMaintenance}m ({degradation.optimizedMaintenanceDateLabel})
                </text>
              </g>
            )}

          {/* X-axis month ticks */}
          {[0, 6, 12, 18, 24, 30, 36].map((m) => (
            <text
              key={`mx-${m}`}
              x={xForMonth(m, degradation.horizonMonths)}
              y={DEG_HEIGHT - 8}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-mono"
            >
              {m === 0 ? 'Now' : `+${m} mos`}
            </text>
          ))}

          {/* Interactive hover guide & invisible monthly hit strips */}
          {hoveredMonth !== null && (
            <>
              <line
                x1={xForMonth(hoveredMonth, degradation.horizonMonths)}
                y1={DEG_PAD.top}
                x2={xForMonth(hoveredMonth, degradation.horizonMonths)}
                y2={DEG_PAD.top + DEG_PLOT_H}
                stroke="#64748B"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              {selectedMonthPoint && (
                <>
                  <circle
                    cx={xForMonth(hoveredMonth, degradation.horizonMonths)}
                    cy={yForSoh(selectedMonthPoint.optimizedSohPct)}
                    r={4}
                    fill="#6D28D9"
                  />
                  <circle
                    cx={xForMonth(hoveredMonth, degradation.horizonMonths)}
                    cy={yForSoh(selectedMonthPoint.baselineSohPct)}
                    r={4}
                    fill="#DC2626"
                  />
                </>
              )}
            </>
          )}
          {degradation.monthlyCurve.map((pt) => {
            const stepW = DEG_PLOT_W / degradation.horizonMonths;
            return (
              <rect
                key={`hit-m-${pt.month}`}
                x={xForMonth(pt.month, degradation.horizonMonths) - stepW / 2}
                y={DEG_PAD.top}
                width={stepW}
                height={DEG_PLOT_H}
                fill="transparent"
                onMouseEnter={() => setHoveredMonth(pt.month)}
              />
            );
          })}
        </svg>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 pt-1 border-t border-slate-100 font-mono tabular-nums min-h-[24px]">
          {selectedMonthPoint ? (
            <>
              <span>
                Horizon {selectedMonthPoint.label} · Opt SOH {selectedMonthPoint.optimizedSohPct}% ({selectedMonthPoint.cumulativeOptimizedCycles} cycles) vs Unshifted {selectedMonthPoint.baselineSohPct}% ({selectedMonthPoint.cumulativeBaselineCycles} cycles)
              </span>
              <span>
                SOH Preserved: +{(selectedMonthPoint.optimizedSohPct - selectedMonthPoint.baselineSohPct).toFixed(1)}%
              </span>
            </>
          ) : (
            <>
              <span className="text-slate-400">
                {copy.charts.degradationHint}
              </span>
              <span className="text-slate-400">{copy.charts.hoverTrend}</span>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
