/**
 * ============================================================================
 * FEATURE: Regional FPO Micro-Grid Energy Efficiency Aggregation Engine
 * ============================================================================
 * Pure deterministic analytics module that evaluates energy efficiency, solar
 * utilization, diesel avoidance, battery reserve protection, and financial/CO2
 * savings across all connected rural FPO micro-grids configured in
 * `APP_CONFIG.fpoPresets`.
 *
 * When an operator tunes sliders or edits live telemetry on the active Command
 * Center site, that live `TelemetrySnapshot` overrides the active site's static
 * preset so the Regional Performance Recharts charts and fleet KPIs update in
 * real time alongside single-site curves.
 *
 * Use Cases:
 * 1. Aggregating energy efficiency and 24-hour fleet solar-vs-load profiles
 *    across all connected FPO micro-grids (Nashik, Mandya, Solapur).
 * 2. Supporting interactive subset filtering and direct head-to-head comparison
 *    deltas between any two connected FPO sites.
 * 3. Enabling fast deterministic `node:test` verification of all weighting,
 *    aggregation, and comparison equations independently of Recharts/React.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig';
import type {
  FpoScenarioPreset,
  RegionalHourlyEfficiencyPoint,
  RegionalPerformanceSummary,
  RegionalSiteComparisonDelta,
  RegionalSitePerformance,
  TelemetrySnapshot,
} from '../types/graminshakti';
import { computeBatteryDegradationForecast } from './batteryDegradationModel';
import { computeFpoDieselVsSolarSavings } from './fpoSavingsComparator';
import { logFunctionCall } from './logger';
import {
  evaluateTariffAndSolarWindow,
  generateLoadSheddingSchedule,
} from './solarTariffModel';
import { computeThermalDecayAndSpoilage, formatHourLabel } from './thermalSpoilageModel';

/**
 * Clamps a numeric value safely into the `[min, max]` interval.
 *
 * @param value - Input value.
 * @param min - Lower bound.
 * @param max - Upper bound.
 * @returns Clamped value.
 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Rounds a number to 1 decimal place cleanly.
 *
 * @param value - Input numeric value.
 * @returns Rounded value to 1 decimal place.
 */
function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Extracts the Indian state name from a `"District, State"` string.
 *
 * @param district - District string (e.g., `"Nashik, Maharashtra"`).
 * @returns State label or full district fallback.
 */
function extractStateFromDistrict(district: string): string {
  const parts = district.split(',').map((p) => p.trim());
  return parts.length > 1 ? parts[parts.length - 1] : district;
}

/**
 * Extracts a compact city/hub name for Recharts X-axis labels so bars stay
 * legible even on narrow mobile viewports.
 *
 * @param district - District string (e.g., `"Mandya, Karnataka"`).
 * @returns Short district name (e.g., `"Mandya"`).
 */
function extractShortHubName(district: string): string {
  return district.split(',')[0].trim() || district;
}

/**
 * Evaluates a single FPO micro-grid site using the app's deterministic thermal,
 * solar/tariff, load-shedding, battery-degradation, and diesel-savings models.
 *
 * @param preset - Configured FPO micro-grid preset.
 * @param telemetry - Active or preset telemetry snapshot for this site.
 * @param isActiveSite - True when this site is currently loaded in Command Center.
 * @returns Computed `RegionalSitePerformance` profile.
 */
export function evaluateRegionalSitePerformance(
  preset: FpoScenarioPreset,
  telemetry: TelemetrySnapshot,
  isActiveSite: boolean
): RegionalSitePerformance {
  logFunctionCall('evaluateRegionalSitePerformance', {
    siteId: preset.id,
    fpoName: telemetry.fpoName,
    isActiveSite,
    batterySocPct: telemetry.batterySocPct,
    solarGenerationKw: telemetry.solarGenerationKw,
  });

  const tariffSolar = evaluateTariffAndSolarWindow({
    batterySocPct: telemetry.batterySocPct,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
    solarCapacityKw: telemetry.solarCapacityKw,
    solarGenerationKw: telemetry.solarGenerationKw,
    outageStartHour: telemetry.outageStartHour,
    outageDurationHours: telemetry.outageDurationHours,
    irrigationPumpKw: telemetry.irrigationPumpKw,
    grainMillKw: telemetry.grainMillKw,
    dieselCostPerLiterInr: telemetry.dieselCostPerLiterInr,
    currentHour: telemetry.currentHour,
  });

  const preCoolDurationHours = Math.max(
    1,
    (tariffSolar.recommendedPreCoolEndHour -
      tariffSolar.recommendedPreCoolStartHour +
      24) %
      24
  );

  const thermal = computeThermalDecayAndSpoilage({
    cropType: telemetry.cropType,
    tonnageMt: telemetry.tonnageMt,
    coldRoomTempC: telemetry.coldRoomTempC,
    ambientTempC: telemetry.ambientTempC,
    outageStartHour: telemetry.outageStartHour,
    outageDurationHours: telemetry.outageDurationHours,
    batterySocPct: telemetry.batterySocPct,
    preCoolStartHour: tariffSolar.recommendedPreCoolStartHour,
    preCoolDurationHours,
  });

  const loadSchedule = generateLoadSheddingSchedule({
    batterySocPct: telemetry.batterySocPct,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
    solarGenerationKw: telemetry.solarGenerationKw,
    outageStartHour: telemetry.outageStartHour,
    outageDurationHours: telemetry.outageDurationHours,
    irrigationPumpKw: telemetry.irrigationPumpKw,
    grainMillKw: telemetry.grainMillKw,
    preCoolStartHour: tariffSolar.recommendedPreCoolStartHour,
    preCoolEndHour: tariffSolar.recommendedPreCoolEndHour,
  });

  const degradation = computeBatteryDegradationForecast({
    hourlyProfile: tariffSolar.hourlyProfile,
    ambientTempC: telemetry.ambientTempC,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
  });

  const dailySavings = computeFpoDieselVsSolarSavings({
    telemetry,
    thermal,
    tariffSolar,
    loadSchedule,
    horizon: 'daily',
  });

  const defaults = APP_CONFIG.microGridDefaults;
  const preCoolStart = tariffSolar.recommendedPreCoolStartHour;
  const preCoolEnd = tariffSolar.recommendedPreCoolEndHour;

  const hourlySolarKw = tariffSolar.hourlyProfile.map((p) => round1(p.solarKw));
  const hourlyOptimizedLoadKw = tariffSolar.hourlyProfile.map((p) => {
    const isPreCoolHour =
      preCoolStart <= preCoolEnd
        ? p.hour >= preCoolStart && p.hour < preCoolEnd
        : p.hour >= preCoolStart || p.hour < preCoolEnd;

    if (isPreCoolHour) {
      return round1(
        defaults.coldRoomCompressorRatedKw +
          defaults.preCoolBoosterExtraKw +
          defaults.villageEssentialLoadKw
      );
    }
    if (!p.gridAvailable) {
      return round1(loadSchedule.optimizedDemandKw);
    }
    if (p.hour >= 9 && p.hour < 12) {
      return round1(
        defaults.coldRoomCompressorRatedKw * 0.65 +
          defaults.villageEssentialLoadKw +
          telemetry.grainMillKw * 0.6 +
          telemetry.irrigationPumpKw * 0.4
      );
    }
    if (p.tariffTier === 'PEAK') {
      return round1(
        defaults.coldRoomCompressorRatedKw * 0.45 + defaults.villageEssentialLoadKw
      );
    }
    return round1(
      defaults.coldRoomCompressorRatedKw * 0.58 + defaults.villageEssentialLoadKw
    );
  });
  const hourlyOptimizedSocPct = tariffSolar.hourlyProfile.map((p) =>
    round1(p.optimizedSocPct)
  );

  const totalDailySolarKwh = hourlySolarKw.reduce((sum, kw) => sum + kw, 0);
  const totalDailyOptimizedLoadKwh = Math.max(
    1,
    hourlyOptimizedLoadKw.reduce((sum, kw) => sum + kw, 0)
  );
  const solarUtilizationPct = round1(
    clamp((totalDailySolarKwh / totalDailyOptimizedLoadKwh) * 100, 0, 100)
  );

  const dieselAvoidedPct = round1(clamp(tariffSolar.dieselReductionPct, 0, 100));
  const batteryReservePct = round1(
    clamp(tariffSolar.minBatterySocOptimizedPct, 0, 100)
  );
  // Normalize battery preservation relative to a 20% safety floor -> 65%+ target
  const batteryPreservationIndexPct = clamp(
    ((batteryReservePct - defaults.batteryReserveFloorPct) / 45) * 100,
    0,
    100
  );

  const peakLoadShedPct =
    loadSchedule.baselineDemandKw > 0.1
      ? round1(
          clamp(
            ((loadSchedule.baselineDemandKw - loadSchedule.optimizedDemandKw) /
              loadSchedule.baselineDemandKw) *
              100,
            0,
            100
          )
        )
      : 0;

  const weights = APP_CONFIG.regionalPerformance.efficiencyWeights;
  const energyEfficiencyScorePct = round1(
    clamp(
      solarUtilizationPct * weights.solarUtilization +
        dieselAvoidedPct * weights.dieselAvoidance +
        batteryPreservationIndexPct * weights.batteryPreservation +
        peakLoadShedPct * weights.peakLoadShedding,
      0,
      100
    )
  );

  const solarCapacityFactorPct =
    telemetry.solarCapacityKw > 0
      ? round1(
          clamp(
            (telemetry.solarGenerationKw / telemetry.solarCapacityKw) * 100,
            0,
            100
          )
        )
      : 0;

  return {
    siteId: preset.id,
    siteLabel: preset.label,
    shortName: extractShortHubName(telemetry.district),
    fpoName: telemetry.fpoName,
    district: telemetry.district,
    state: extractStateFromDistrict(telemetry.district),
    cropType: telemetry.cropType,
    tonnageMt: telemetry.tonnageMt,
    isActiveSite,
    energyEfficiencyScorePct,
    solarUtilizationPct,
    dieselAvoidedPct,
    batteryReservePct,
    peakLoadShedPct,
    solarGenerationKw: round1(telemetry.solarGenerationKw),
    solarCapacityKw: round1(telemetry.solarCapacityKw),
    solarCapacityFactorPct,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
    dieselLitersSaved: round1(dailySavings.dieselLitersSaved),
    co2AvoidedKg: round1(dailySavings.co2AvoidedKg),
    dailyEnergySavingsInr: Math.round(dailySavings.energyOnlySavingsInr),
    dailyTotalSavingsInr: Math.round(dailySavings.totalNetSavingsInr),
    spoilageValueProtectedInr: Math.round(thermal.cropValueProtectedInr),
    holdoverGainHours: round1(thermal.holdoverExtensionHours),
    batteryMonthsToMaintenance: degradation.optimizedMonthsToMaintenance,
    spoilageRiskLevel: thermal.riskSeverity,
    hourlySolarKw,
    hourlyOptimizedLoadKw,
    hourlyOptimizedSocPct,
  };
}

/**
 * Computes the complete aggregated Regional Performance summary across all
 * connected FPO micro-grids, applying live telemetry overrides to the currently
 * active site and aggregating KPIs + 24-hour curves across `selectedSiteIds`.
 *
 * @param params - Active preset ID, live Command Center telemetry, and optional site filter IDs.
 * @returns Aggregated `RegionalPerformanceSummary`.
 */
export function computeRegionalPerformanceSummary(params: {
  activePresetId: string;
  activeTelemetry: TelemetrySnapshot;
  selectedSiteIds?: string[];
  presets?: ReadonlyArray<FpoScenarioPreset>;
}): RegionalPerformanceSummary {
  const presets = params.presets ?? APP_CONFIG.fpoPresets;
  logFunctionCall('computeRegionalPerformanceSummary', {
    activePresetId: params.activePresetId,
    selectedCount: params.selectedSiteIds?.length ?? presets.length,
    totalPresets: presets.length,
  });

  const allSites: RegionalSitePerformance[] = presets.map((preset) => {
    const isActive = preset.id === params.activePresetId;
    const siteTelemetry = isActive ? params.activeTelemetry : preset.telemetry;
    return evaluateRegionalSitePerformance(preset, siteTelemetry, isActive);
  });

  const selectedSet =
    params.selectedSiteIds && params.selectedSiteIds.length > 0
      ? new Set(params.selectedSiteIds)
      : null;

  const selectedSites = selectedSet
    ? allSites.filter((s) => selectedSet.has(s.siteId))
    : allSites;

  const effectiveSites = selectedSites.length > 0 ? selectedSites : allSites;
  const count = effectiveSites.length;

  const totalSolarGenerationKw = round1(
    effectiveSites.reduce((sum, s) => sum + s.solarGenerationKw, 0)
  );
  const totalSolarCapacityKw = round1(
    effectiveSites.reduce((sum, s) => sum + s.solarCapacityKw, 0)
  );
  const totalBatteryCapacityKwh = Math.round(
    effectiveSites.reduce((sum, s) => sum + s.batteryCapacityKwh, 0)
  );

  // Capacity-weighted energy efficiency across connected micro-grids
  const totalWeightKw = Math.max(1, totalSolarCapacityKw);
  const avgEnergyEfficiencyPct = round1(
    effectiveSites.reduce(
      (sum, s) => sum + s.energyEfficiencyScorePct * s.solarCapacityKw,
      0
    ) / totalWeightKw
  );

  const avgSolarUtilizationPct = round1(
    effectiveSites.reduce((sum, s) => sum + s.solarUtilizationPct, 0) /
      Math.max(1, count)
  );
  const avgBatteryReservePct = round1(
    effectiveSites.reduce((sum, s) => sum + s.batteryReservePct, 0) /
      Math.max(1, count)
  );

  const fleetSolarCapacityFactorPct =
    totalSolarCapacityKw > 0
      ? round1(clamp((totalSolarGenerationKw / totalSolarCapacityKw) * 100, 0, 100))
      : 0;

  const totalDailyEnergySavingsInr = Math.round(
    effectiveSites.reduce((sum, s) => sum + s.dailyEnergySavingsInr, 0)
  );
  const totalDailySavingsInr = Math.round(
    effectiveSites.reduce((sum, s) => sum + s.dailyTotalSavingsInr, 0)
  );
  const totalSpoilageProtectedInr = Math.round(
    effectiveSites.reduce((sum, s) => sum + s.spoilageValueProtectedInr, 0)
  );
  const totalDieselSavedLiters = round1(
    effectiveSites.reduce((sum, s) => sum + s.dieselLitersSaved, 0)
  );
  const totalCo2AvoidedKg = round1(
    effectiveSites.reduce((sum, s) => sum + s.co2AvoidedKg, 0)
  );

  const sortedByEfficiency = [...effectiveSites].sort(
    (a, b) => b.energyEfficiencyScorePct - a.energyEfficiencyScorePct
  );
  const topPerformer = sortedByEfficiency[0] ?? null;
  const needsAttentionSite =
    sortedByEfficiency.length > 1
      ? sortedByEfficiency[sortedByEfficiency.length - 1]
      : topPerformer;

  const aggregatedHourlySeries: RegionalHourlyEfficiencyPoint[] = Array.from(
    { length: 24 },
    (_, hour) => {
      const totalSolar = round1(
        effectiveSites.reduce((sum, s) => sum + (s.hourlySolarKw[hour] ?? 0), 0)
      );
      const totalLoad = round1(
        effectiveSites.reduce(
          (sum, s) => sum + (s.hourlyOptimizedLoadKw[hour] ?? 0),
          0
        )
      );
      const avgSoc = round1(
        effectiveSites.reduce(
          (sum, s) => sum + (s.hourlyOptimizedSocPct[hour] ?? 0),
          0
        ) / Math.max(1, count)
      );
      const renewableSharePct =
        totalLoad > 0.1
          ? round1(clamp((totalSolar / totalLoad) * 100, 0, 100))
          : 100;

      return {
        hour,
        label: formatHourLabel(hour),
        totalSolarKw: totalSolar,
        totalOptimizedLoadKw: totalLoad,
        avgBatterySocPct: avgSoc,
        renewableSharePct,
      };
    }
  );

  return {
    connectedSitesCount: allSites.length,
    selectedSitesCount: effectiveSites.length,
    targetEfficiencyPct: APP_CONFIG.regionalPerformance.targetEfficiencyPct,
    allSites,
    selectedSites: effectiveSites,
    avgEnergyEfficiencyPct,
    avgSolarUtilizationPct,
    avgBatteryReservePct,
    totalSolarGenerationKw,
    totalSolarCapacityKw,
    fleetSolarCapacityFactorPct,
    totalBatteryCapacityKwh,
    totalDailyEnergySavingsInr,
    totalDailySavingsInr,
    totalSpoilageProtectedInr,
    totalDieselSavedLiters,
    totalCo2AvoidedKg,
    topPerformer,
    needsAttentionSite,
    aggregatedHourlySeries,
  };
}

/**
 * Computes direct head-to-head comparison deltas (`siteA - siteB`) between any
 * two connected FPO micro-grid sites.
 *
 * @param allSites - Evaluated regional site list.
 * @param siteAId - Primary comparison site ID.
 * @param siteBId - Secondary benchmark site ID.
 * @returns Structured `RegionalSiteComparisonDelta` or `null` if sites missing.
 */
export function computeSiteComparisonDelta(
  allSites: ReadonlyArray<RegionalSitePerformance>,
  siteAId: string,
  siteBId: string
): RegionalSiteComparisonDelta | null {
  logFunctionCall('computeSiteComparisonDelta', { siteAId, siteBId });
  if (allSites.length === 0) return null;

  const siteA = allSites.find((s) => s.siteId === siteAId) ?? allSites[0];
  const siteB =
    allSites.find((s) => s.siteId === siteBId) ??
    allSites.find((s) => s.siteId !== siteA.siteId) ??
    siteA;

  return {
    siteA,
    siteB,
    efficiencyDeltaPct: round1(
      siteA.energyEfficiencyScorePct - siteB.energyEfficiencyScorePct
    ),
    solarUtilizationDeltaPct: round1(
      siteA.solarUtilizationPct - siteB.solarUtilizationPct
    ),
    batteryReserveDeltaPct: round1(
      siteA.batteryReservePct - siteB.batteryReservePct
    ),
    dailySavingsDeltaInr: Math.round(
      siteA.dailyTotalSavingsInr - siteB.dailyTotalSavingsInr
    ),
    dieselSavedDeltaLiters: round1(
      siteA.dieselLitersSaved - siteB.dieselLitersSaved
    ),
    holdoverDeltaHours: round1(siteA.holdoverGainHours - siteB.holdoverGainHours),
  };
}
