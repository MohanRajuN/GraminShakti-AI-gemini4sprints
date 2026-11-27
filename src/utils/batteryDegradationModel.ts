/**
 * ============================================================================
 * FEATURE: Predictive LiFePO4 Battery Degradation & Maintenance Engine
 * ============================================================================
 * Computes a deterministic multi-month State-of-Health (SOH %) degradation
 * trend, exact days-to-maintenance countdown, and specific BMS discharge
 * threshold warnings for rural FPO solar micro-grid LiFePO4 battery banks
 * based on live 24-hour discharge patterns, depth of discharge (DoD %),
 * deep-floor cycling stress, and ambient heatwave exposure.
 *
 * Physics Model:
 *   1. Equivalent Full Cycles (EFC/day): summed from negative hourly SOC
 *      transitions across the 24-hour trajectory.
 *   2. Depth-of-Discharge Stress Factor: power-law stress multiplier
 *      `(DoD / refDoD)^exponent`, amplified when SOC drops below the 25%
 *      reserve floor where cell voltage knee wear accelerates.
 *   3. Thermal Arrhenius Factor: rural battery sheds exposed to heatwaves
 *      above 25°C experience accelerated SEI growth (`thermalStressPer10C`).
 *   4. Maintenance Prediction & 30-Day Discharge Alert Engine: solves both the
 *      long-horizon 80% SOH crossing month/day and urgent preventive BMS cell
 *      rebalancing windows (<=30 days) whenever severe discharge thresholds
 *      (hard <20% SOC floor breach, >70% daily DoD, sustained <25% cycling,
 *      high EFC, or imminent SOH floor) are triggered.
 *
 * Use Cases:
 * 1. Rendering live battery degradation trend lines on `ThermalSolarChart`
 *    comparing unshifted vs. load-shifted battery longevity.
 * 2. Surfacing a high-visibility 30-day maintenance notification badge on
 *    `ThermalSolarChart` detailing exact breached discharge thresholds.
 * 3. Giving rural FPO managers an actionable maintenance date forecast that
 *    reacts immediately when outage duration, heatwave temperature, or pump
 *    loads change.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  BatteryDegradationForecast,
  BatteryDegradationPoint,
  BatteryDischargeWarning,
  BatteryMaintenanceStatus,
  HourlyEnergyPoint,
} from '../types/graminshakti.ts';
import { logFunctionCall } from './logger.ts';

export interface BatteryDegradationInput {
  hourlyProfile: HourlyEnergyPoint[];
  ambientTempC: number;
  batteryCapacityKwh: number;
  currentSohPct?: number;
  referenceDate?: Date;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DAYS_PER_MONTH = 30.4;

/**
 * Computes the thermal acceleration multiplier for outdoor/shed LiFePO4 packs
 * exposed to elevated ambient temperatures relative to 25°C reference.
 *
 * @param ambientTempC - Peak ambient temperature in degrees Celsius.
 * @returns Dimensionless thermal stress multiplier (>= 0.85).
 */
export function computeThermalStressMultiplier(ambientTempC: number): number {
  const { thermalStressPer10C, referenceAmbientTempC } =
    APP_CONFIG.batteryDegradation;
  const deltaC = ambientTempC - referenceAmbientTempC;
  const raw = Math.pow(thermalStressPer10C, deltaC / 10);
  return Number(Math.max(0.85, Math.min(3.2, raw)).toFixed(2));
}

/**
 * Extracts daily discharge metrics (equivalent full cycles, max depth of
 * discharge, deep-discharge hours, and normalized 24-hour cumulative wear
 * trajectory) from an array of 24 hourly SOC percentages.
 *
 * @param socSeries - Ordered 24-element array of hourly battery SOC (%).
 * @returns Discharge intensity statistics and hourly cumulative wear indices.
 */
export function analyzeDailyDischargePattern(socSeries: number[]): {
  dailyEfc: number;
  dailyDodPct: number;
  minSocPct: number;
  deepDischargeHours: number;
  hourlyWearIndex: number[];
} {
  if (socSeries.length === 0) {
    return {
      dailyEfc: 0,
      dailyDodPct: 0,
      minSocPct: 100,
      deepDischargeHours: 0,
      hourlyWearIndex: [],
    };
  }

  const { deepDischargePenaltyBelowPct } = APP_CONFIG.batteryDegradation;
  const maxSoc = Math.max(...socSeries);
  const minSoc = Math.min(...socSeries);
  const dailyDodPct = Math.max(8, Number((maxSoc - minSoc).toFixed(1)));

  let totalDischargePct = 0;
  let deepDischargeHours = 0;
  let cumulativeWearUnits = 0;
  const hourlyWearRaw: number[] = [];

  for (let i = 0; i < socSeries.length; i += 1) {
    const curr = socSeries[i];
    const prev = i === 0 ? curr : socSeries[i - 1];
    const dischargeDrop = Math.max(0, prev - curr);
    totalDischargePct += dischargeDrop;

    const isDeep = curr < deepDischargePenaltyBelowPct;
    if (isDeep) {
      deepDischargeHours += 1;
    }

    // Hourly wear rises during active discharge and spikes under deep SOC floor violations
    const deepWeight = isDeep ? 1.85 : 1.0;
    const stepWear = 0.25 + dischargeDrop * 0.45 * deepWeight + (isDeep ? 2.2 : 0);
    cumulativeWearUnits += stepWear;
    hourlyWearRaw.push(cumulativeWearUnits);
  }

  const dailyEfc = Number(Math.max(0.18, totalDischargePct / 100).toFixed(2));
  const peakWear = Math.max(1, hourlyWearRaw[hourlyWearRaw.length - 1] ?? 1);
  // Map hourly wear into a subtle 0–100 scale representing remaining daily health headroom
  const hourlyWearIndex = hourlyWearRaw.map((w) =>
    Number((100 - (w / peakWear) * 18).toFixed(1))
  );

  return {
    dailyEfc,
    dailyDodPct,
    minSocPct: Number(minSoc.toFixed(1)),
    deepDischargeHours,
    hourlyWearIndex,
  };
}

/**
 * Formats a projected maintenance calendar date (`MMM YYYY`) given an offset
 * in whole months from the reference date.
 *
 * @param monthsFromNow - Projected months until 80% SOH maintenance threshold.
 * @param referenceDate - Base date for calendar projection.
 * @returns Human-readable target month/year label (e.g., `Feb 2028` or `>6 yrs`).
 */
export function formatMaintenanceTargetDate(
  monthsFromNow: number,
  referenceDate: Date = new Date()
): string {
  if (!Number.isFinite(monthsFromNow) || monthsFromNow > 72) {
    return '>6 yrs';
  }
  const rounded = Math.max(1, Math.round(monthsFromNow));
  const target = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth() + rounded,
      1
    )
  );
  return `${MONTH_NAMES[target.getUTCMonth()]} ${target.getUTCFullYear()}`;
}

/**
 * Computes monthly SOH fade percentage from daily discharge metrics and
 * ambient thermal stress.
 *
 * @param params - Daily EFC, DoD %, deep-discharge hours, and thermal stress factor.
 * @returns Monthly State-of-Health fade percentage (%/month).
 */
function computeMonthlySohFadePct(params: {
  dailyEfc: number;
  dailyDodPct: number;
  deepDischargeHours: number;
  thermalStressMultiplier: number;
  capacityFactor: number;
}): number {
  const {
    calendarFadePctPerMonthAt25C,
    cyclicFadePctPer100EfcAtRefDod,
    referenceDodPct,
    dodStressExponent,
  } = APP_CONFIG.batteryDegradation;

  const dodRatio = Math.max(0.25, params.dailyDodPct / referenceDodPct);
  const dodStress = Math.pow(dodRatio, dodStressExponent);
  const deepPenalty = 1 + params.deepDischargeHours * 0.16;

  const calendarFade =
    calendarFadePctPerMonthAt25C *
    (0.75 + 0.25 * params.thermalStressMultiplier);

  const monthlyCycles = params.dailyEfc * DAYS_PER_MONTH;
  const cyclicFade =
    (monthlyCycles / 100) *
    cyclicFadePctPer100EfcAtRefDod *
    dodStress *
    deepPenalty *
    params.thermalStressMultiplier *
    params.capacityFactor;

  return Number(Math.max(0.18, Math.min(2.8, calendarFade + cyclicFade)).toFixed(3));
}

/**
 * Evaluates specific BMS discharge threshold breaches and determines whether
 * preventive battery maintenance / cell balancing is predicted within the
 * 30-day alert horizon.
 *
 * @param params - Daily discharge statistics, thermal state, and SOH horizon metrics.
 * @returns Predicted days to maintenance, 30-day alert flag, and structured threshold warnings.
 */
export function evaluateDischargeThresholdWarnings(params: {
  baselineMinSocPct: number;
  optimizedMinSocPct: number;
  baselineDailyDodPct: number;
  optimizedDailyDodPct: number;
  baselineDeepDischargeHours: number;
  optimizedDeepDischargeHours: number;
  baselineDailyEfc: number;
  optimizedDailyEfc: number;
  ambientTempC: number;
  thermalStressMultiplier: number;
  startingSohPct: number;
  maintenanceThresholdSohPct: number;
  baselineSohFloorDays: number;
  optimizedSohFloorDays: number;
}): {
  baselineDaysToMaintenance: number;
  optimizedDaysToMaintenance: number;
  maintenanceDueWithin30Days: boolean;
  warnings: BatteryDischargeWarning[];
} {
  const cfg = APP_CONFIG.batteryDegradation;
  const warnings: BatteryDischargeWarning[] = [];

  // 1. Imminent SOH floor crossing within 30 days
  if (params.baselineSohFloorDays <= cfg.maintenanceAlertDaysThreshold) {
    warnings.push({
      id: 'warn-soh-floor',
      code: 'IMMINENT_SOH_FLOOR',
      severity: 'CRITICAL',
      title: 'Pack SOH Approaching 80% Service Floor',
      measuredValue: `${params.startingSohPct.toFixed(1)}% SOH (~${params.baselineSohFloorDays}d left)`,
      thresholdLabel: `${cfg.maintenanceThresholdSohPct}% SOH floor`,
      mitigationHint:
        'Schedule BMS capacity audit and cell-bank balancing immediately before usable holdover drops below cold-room outage safety margins.',
    });
  }

  // 2. Hard SOC Reserve Floor Breach (<20% SOC)
  const reserveFloorBreached = params.baselineMinSocPct < cfg.criticalMinSocPct;
  if (reserveFloorBreached) {
    warnings.push({
      id: 'warn-reserve-floor',
      code: 'RESERVE_FLOOR_BREACH',
      severity: 'CRITICAL',
      title: 'Hard Reserve Floor Breach',
      measuredValue: `${params.baselineMinSocPct.toFixed(0)}% min SOC`,
      thresholdLabel: `< ${cfg.criticalMinSocPct}% cutoff floor`,
      mitigationHint: `Load-shifting lifts outage floor to ${params.optimizedMinSocPct.toFixed(0)}% SOC and prevents low-voltage BMS cutoff wear.`,
    });
  }

  // 3. Excessive Daily Depth-of-Discharge (>=70% DoD)
  const highDodBreached = params.baselineDailyDodPct >= cfg.highDodWarningPct;
  if (highDodBreached) {
    warnings.push({
      id: 'warn-excessive-dod',
      code: 'EXCESSIVE_DOD',
      severity: params.baselineDailyDodPct >= 80 ? 'CRITICAL' : 'WARNING',
      title: 'Excessive Depth-of-Discharge',
      measuredValue: `${params.baselineDailyDodPct.toFixed(1)}% daily DoD`,
      thresholdLabel: `>= ${cfg.highDodWarningPct}% DoD limit`,
      mitigationHint: `Shifting pumps and pre-cooling reduces daily swing to ${params.optimizedDailyDodPct.toFixed(1)}% DoD.`,
    });
  }

  // 4. Sustained Deep Cycling below 25% SOC knee
  const deepCyclingBreached =
    params.baselineDeepDischargeHours >= cfg.deepDischargeHoursWarning;
  if (deepCyclingBreached) {
    warnings.push({
      id: 'warn-deep-cycling',
      code: 'SUSTAINED_DEEP_CYCLING',
      severity: params.baselineDeepDischargeHours >= 5 ? 'CRITICAL' : 'WARNING',
      title: 'Sustained Deep-Knee Cycling',
      measuredValue: `${params.baselineDeepDischargeHours} hrs/day < ${cfg.deepDischargePenaltyBelowPct}%`,
      thresholdLabel: `>= ${cfg.deepDischargeHoursWarning} hrs/day limit`,
      mitigationHint: `Active load deferral cuts deep-knee dwell time to ${params.optimizedDeepDischargeHours} hrs/day.`,
    });
  }

  // 5. High Daily Cycle Rate (EFC/day)
  if (params.baselineDailyEfc >= cfg.highEfcWarningPerDay) {
    warnings.push({
      id: 'warn-high-efc',
      code: 'HIGH_CYCLE_RATE',
      severity: 'WARNING',
      title: 'Elevated Daily Cycle Throughput',
      measuredValue: `${params.baselineDailyEfc.toFixed(2)} EFC/day`,
      thresholdLabel: `>= ${cfg.highEfcWarningPerDay.toFixed(2)} EFC/day`,
      mitigationHint: `Solar pre-cooling trims daily cycle throughput to ${params.optimizedDailyEfc.toFixed(2)} EFC/day.`,
    });
  }

  // 6. Compound Heatwave + Deep Discharge Thermal Stress
  if (
    params.ambientTempC >= cfg.highThermalStressTempC &&
    (highDodBreached || reserveFloorBreached)
  ) {
    warnings.push({
      id: 'warn-thermal-discharge',
      code: 'THERMAL_DISCHARGE_STRESS',
      severity: 'WARNING',
      title: 'Heatwave Thermal Cycling Stress',
      measuredValue: `${params.ambientTempC.toFixed(1)}°C (${params.thermalStressMultiplier}× stress)`,
      thresholdLabel: `>= ${cfg.highThermalStressTempC}°C under deep DoD`,
      mitigationHint:
        'Inspect battery shed louver ventilation and inverter intake filters while capping outage discharge.',
    });
  }

  // Urgent BMS preventive maintenance interval when severe discharge thresholds are violated
  // (e.g., hard <20% SOC cutoff breach or compound >70% DoD + deep cycling / extreme heat).
  let urgentBaselineBmsDays = params.baselineSohFloorDays;
  if (reserveFloorBreached) {
    const deficitBelowFloor = Math.max(1, cfg.criticalMinSocPct - params.baselineMinSocPct);
    const computedUrgentDays = Math.round(
      26 - deficitBelowFloor * 0.7 - params.baselineDeepDischargeHours * 1.1
    );
    urgentBaselineBmsDays = Math.min(
      urgentBaselineBmsDays,
      Math.max(7, Math.min(cfg.maintenanceAlertDaysThreshold, computedUrgentDays))
    );
  } else if (
    highDodBreached &&
    (deepCyclingBreached || params.ambientTempC >= cfg.highThermalStressTempC)
  ) {
    const dodExcess = Math.max(0, params.baselineDailyDodPct - cfg.highDodWarningPct);
    const computedUrgentDays = Math.round(28 - dodExcess * 0.45);
    urgentBaselineBmsDays = Math.min(
      urgentBaselineBmsDays,
      Math.max(12, Math.min(cfg.maintenanceAlertDaysThreshold, computedUrgentDays))
    );
  }

  let urgentOptimizedBmsDays = params.optimizedSohFloorDays;
  if (params.optimizedMinSocPct < cfg.criticalMinSocPct) {
    const optDeficit = Math.max(1, cfg.criticalMinSocPct - params.optimizedMinSocPct);
    urgentOptimizedBmsDays = Math.min(
      urgentOptimizedBmsDays,
      Math.max(10, Math.min(cfg.maintenanceAlertDaysThreshold, Math.round(28 - optDeficit * 0.6)))
    );
  }

  const baselineDaysToMaintenance = Math.max(1, Math.round(urgentBaselineBmsDays));
  const optimizedDaysToMaintenance = Math.max(
    baselineDaysToMaintenance,
    Math.round(urgentOptimizedBmsDays)
  );
  const maintenanceDueWithin30Days =
    baselineDaysToMaintenance <= cfg.maintenanceAlertDaysThreshold;

  return {
    baselineDaysToMaintenance,
    optimizedDaysToMaintenance,
    maintenanceDueWithin30Days,
    warnings: maintenanceDueWithin30Days ? warnings : [],
  };
}

/**
 * Evaluates the 36-month battery State-of-Health (SOH %) degradation trend,
 * predicts when preventive maintenance / cell balancing will be required under
 * both the current unshifted discharge pattern and the load-shifted pattern,
 * and flags specific discharge threshold warnings whenever maintenance is
 * predicted within 30 days.
 *
 * @param input - 24-hour energy profile, ambient heatwave temperature, and battery kWh.
 * @returns Structured BatteryDegradationForecast for charting and alerts.
 */
export function computeBatteryDegradationForecast(
  input: BatteryDegradationInput
): BatteryDegradationForecast {
  logFunctionCall('computeBatteryDegradationForecast', {
    hours: input.hourlyProfile.length,
    ambientTempC: input.ambientTempC,
    batteryCapacityKwh: input.batteryCapacityKwh,
  });

  const {
    startingSohPct: defaultStartingSohPct,
    maintenanceThresholdSohPct,
    horizonMonths,
    serviceSoonMonthsThreshold,
    planServiceMonthsThreshold,
  } = APP_CONFIG.batteryDegradation;

  const startingSohPct =
    typeof input.currentSohPct === 'number' && Number.isFinite(input.currentSohPct)
      ? Math.max(65, Math.min(100, input.currentSohPct))
      : defaultStartingSohPct;

  const referenceDate = input.referenceDate ?? new Date();
  const thermalStressMultiplier = computeThermalStressMultiplier(input.ambientTempC);

  // Smaller battery packs experience slightly higher C-rate stress for the same FPO load
  const capacityFactor = Number(
    Math.max(0.88, Math.min(1.22, 80 / Math.max(30, input.batteryCapacityKwh))).toFixed(2)
  );

  const baselineSocSeries = input.hourlyProfile.map((p) => p.baselineSocPct);
  const optimizedSocSeries = input.hourlyProfile.map((p) => p.optimizedSocPct);

  const baselineStats = analyzeDailyDischargePattern(baselineSocSeries);
  const optimizedStats = analyzeDailyDischargePattern(optimizedSocSeries);

  const baselineMonthlyFadePct = computeMonthlySohFadePct({
    dailyEfc: baselineStats.dailyEfc,
    dailyDodPct: baselineStats.dailyDodPct,
    deepDischargeHours: baselineStats.deepDischargeHours,
    thermalStressMultiplier,
    capacityFactor,
  });

  const optimizedMonthlyFadePct = computeMonthlySohFadePct({
    dailyEfc: optimizedStats.dailyEfc,
    dailyDodPct: optimizedStats.dailyDodPct,
    deepDischargeHours: optimizedStats.deepDischargeHours,
    thermalStressMultiplier,
    capacityFactor,
  });

  const sohHeadroom = Math.max(0, startingSohPct - maintenanceThresholdSohPct);

  // Continuous solver for exact days/months until 80% SOH floor
  const solveContinuousMonthsToSohFloor = (monthlyRate: number): number => {
    if (sohHeadroom <= 0) return 0.1;
    // Solve monthlyRate * m * (1 + 0.0028 * m) = sohHeadroom via quadratic formula
    const a = 0.0028 * monthlyRate;
    const b = monthlyRate;
    const c = -sohHeadroom;
    const disc = b * b - 4 * a * c;
    const exactMonths = (-b + Math.sqrt(Math.max(0, disc))) / (2 * a);
    return Math.max(0.1, Math.min(96, exactMonths));
  };

  const baselineExactMonths = solveContinuousMonthsToSohFloor(baselineMonthlyFadePct);
  const optimizedExactMonths = Math.max(
    baselineExactMonths,
    solveContinuousMonthsToSohFloor(optimizedMonthlyFadePct)
  );

  const baselineSohFloorDays = Math.max(1, Math.round(baselineExactMonths * DAYS_PER_MONTH));
  const optimizedSohFloorDays = Math.max(
    baselineSohFloorDays,
    Math.round(optimizedExactMonths * DAYS_PER_MONTH)
  );

  const baselineMonthsToMaintenance = Math.max(1, Math.ceil(baselineExactMonths));
  const optimizedMonthsToMaintenance = Math.max(
    baselineMonthsToMaintenance,
    Math.ceil(optimizedExactMonths)
  );
  const lifeExtensionMonths = Math.max(
    0,
    optimizedMonthsToMaintenance - baselineMonthsToMaintenance
  );

  const thresholdEvaluation = evaluateDischargeThresholdWarnings({
    baselineMinSocPct: baselineStats.minSocPct,
    optimizedMinSocPct: optimizedStats.minSocPct,
    baselineDailyDodPct: baselineStats.dailyDodPct,
    optimizedDailyDodPct: optimizedStats.dailyDodPct,
    baselineDeepDischargeHours: baselineStats.deepDischargeHours,
    optimizedDeepDischargeHours: optimizedStats.deepDischargeHours,
    baselineDailyEfc: baselineStats.dailyEfc,
    optimizedDailyEfc: optimizedStats.dailyEfc,
    ambientTempC: input.ambientTempC,
    thermalStressMultiplier,
    startingSohPct,
    maintenanceThresholdSohPct,
    baselineSohFloorDays,
    optimizedSohFloorDays,
  });

  const monthlyCurve: BatteryDegradationPoint[] = [];
  for (let month = 0; month <= horizonMonths; month += 1) {
    const kneeFactor = 1 + 0.0028 * month;
    const baseSoh = Math.max(
      62,
      Number((startingSohPct - baselineMonthlyFadePct * month * kneeFactor).toFixed(1))
    );
    const optSoh = Math.max(
      62,
      Number((startingSohPct - optimizedMonthlyFadePct * month * kneeFactor).toFixed(1))
    );

    monthlyCurve.push({
      month,
      label: month === 0 ? 'Now' : `+${month}m`,
      baselineSohPct: baseSoh,
      optimizedSohPct: optSoh,
      cumulativeBaselineCycles: Math.round(baselineStats.dailyEfc * DAYS_PER_MONTH * month),
      cumulativeOptimizedCycles: Math.round(optimizedStats.dailyEfc * DAYS_PER_MONTH * month),
    });
  }

  // Maintenance urgency reflects 30-day discharge alerts first, then SOH horizon bands
  let maintenanceStatus: BatteryMaintenanceStatus = 'OPTIMAL';
  if (
    thresholdEvaluation.maintenanceDueWithin30Days ||
    baselineMonthsToMaintenance <= serviceSoonMonthsThreshold
  ) {
    maintenanceStatus = 'SERVICE_SOON';
  } else if (baselineMonthsToMaintenance <= planServiceMonthsThreshold) {
    maintenanceStatus = 'PLAN_SERVICE';
  }

  const maintenanceDueWithin15Days =
    thresholdEvaluation.baselineDaysToMaintenance <=
    APP_CONFIG.batteryDegradation.criticalMaintenanceBannerDaysThreshold;

  return {
    startingSohPct,
    maintenanceThresholdSohPct,
    horizonMonths,
    ambientTempC: input.ambientTempC,
    thermalStressMultiplier,
    baselineMinSocPct: baselineStats.minSocPct,
    optimizedMinSocPct: optimizedStats.minSocPct,
    baselineDeepDischargeHours: baselineStats.deepDischargeHours,
    optimizedDeepDischargeHours: optimizedStats.deepDischargeHours,
    baselineDailyDodPct: baselineStats.dailyDodPct,
    optimizedDailyDodPct: optimizedStats.dailyDodPct,
    baselineDailyEfc: baselineStats.dailyEfc,
    optimizedDailyEfc: optimizedStats.dailyEfc,
    baselineMonthlyFadePct,
    optimizedMonthlyFadePct,
    baselineMonthsToMaintenance,
    optimizedMonthsToMaintenance,
    baselineDaysToMaintenance: thresholdEvaluation.baselineDaysToMaintenance,
    optimizedDaysToMaintenance: thresholdEvaluation.optimizedDaysToMaintenance,
    lifeExtensionMonths,
    baselineMaintenanceDateLabel: formatMaintenanceTargetDate(
      baselineMonthsToMaintenance,
      referenceDate
    ),
    optimizedMaintenanceDateLabel: formatMaintenanceTargetDate(
      optimizedMonthsToMaintenance,
      referenceDate
    ),
    maintenanceStatus,
    maintenanceDueWithin30Days: thresholdEvaluation.maintenanceDueWithin30Days,
    maintenanceDueWithin15Days,
    dischargeThresholdWarnings: thresholdEvaluation.warnings,
    hourlyWearIndexBaseline: baselineStats.hourlyWearIndex,
    hourlyWearIndexOptimized: optimizedStats.hourlyWearIndex,
    monthlyCurve,
  };
}
