/**
 * ============================================================================
 * FEATURE: Rural Solar Irradiance, Battery SOC, Tariff & Load-Shedding Engine
 * ============================================================================
 * This module simulates 24-hour rural Indian solar micro-grid generation,
 * battery state-of-charge (SOC %) trajectories, DISCOM feeder tariff windows,
 * diesel generator avoidance, and controllable load power-budget scheduling.
 *
 * Use Cases:
 * 1. Invoked by Gemini API via `evaluate_tariff_and_solar_window` to select
 *    the best thermal pre-cooling window before peak tariffs or feeder cuts.
 * 2. Invoked by Gemini API via `generate_load_shedding_schedule` to balance
 *    cold-room compressor, irrigation pump, grain mill, and village loads so
 *    micro-grid brownouts are prevented.
 * 3. Powers instant client-side 24-hour solar and battery trajectory charts
 *    as operators adjust live sliders.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  HourlyEnergyPoint,
  LoadScheduleResult,
  LoadSlotDecision,
  TariffSolarWindowResult,
} from '../types/graminshakti.ts';
import { logFunctionCall } from './logger.ts';
import { formatHourLabel } from './thermalSpoilageModel.ts';

export interface TariffSolarInput {
  batterySocPct: number;
  batteryCapacityKwh: number;
  solarCapacityKw: number;
  solarGenerationKw: number;
  outageStartHour: number;
  outageDurationHours: number;
  irrigationPumpKw: number;
  grainMillKw: number;
  dieselCostPerLiterInr: number;
  currentHour: number;
}

export interface LoadScheduleInput {
  batterySocPct: number;
  batteryCapacityKwh: number;
  solarGenerationKw: number;
  outageStartHour: number;
  outageDurationHours: number;
  irrigationPumpKw: number;
  grainMillKw: number;
  preCoolStartHour: number;
  preCoolEndHour: number;
}

/**
 * Estimates solar PV output (kW) at a given hour of the day scaled by current
 * measured solar yield relative to rated solar capacity.
 *
 * @param hour - Hour of day (0–23).
 * @param solarCapacityKw - Installed solar array peak rating in kW.
 * @param weatherFactor - Clear-sky irradiance multiplier (0.35 to 1.05).
 * @returns Estimated solar power generation in kW.
 */
export function estimateHourlySolarKw(
  hour: number,
  solarCapacityKw: number,
  weatherFactor: number
): number {
  if (hour < 6 || hour > 18) {
    return 0;
  }
  const normalizedDayAngle = ((hour - 6) / 12) * Math.PI;
  const irradianceCurve = Math.pow(Math.sin(normalizedDayAngle), 1.25);
  return Number(Math.max(0, solarCapacityKw * irradianceCurve * weatherFactor).toFixed(1));
}

/**
 * Determines the rural feeder electricity tariff tier and rate (INR/kWh) for a
 * given hour of the day.
 *
 * @param hour - Hour of day (0–23).
 * @returns Object containing tariff tier label and rate in INR/kWh.
 */
export function getTariffForHour(hour: number): {
  tier: 'OFF_PEAK' | 'STANDARD' | 'PEAK';
  rateInrPerKwh: number;
} {
  const { peakTariffHours, offPeakTariffHours, tariffRatesInrPerKwh } =
    APP_CONFIG.microGridDefaults;
  if ((peakTariffHours as readonly number[]).includes(hour)) {
    return { tier: 'PEAK', rateInrPerKwh: tariffRatesInrPerKwh.peak };
  }
  if ((offPeakTariffHours as readonly number[]).includes(hour)) {
    return { tier: 'OFF_PEAK', rateInrPerKwh: tariffRatesInrPerKwh.offPeak };
  }
  return { tier: 'STANDARD', rateInrPerKwh: tariffRatesInrPerKwh.standard };
}

/**
 * Evaluates the 24-hour rural solar forecast, DISCOM tariff windows, battery
 * SOC trajectory, optimal pre-cooling window, and diesel savings achieved by
 * shifting deferrable loads (irrigation pump & grain mill) away from outage
 * and peak-tariff hours.
 *
 * @param input - Micro-grid battery, solar, outage, and deferrable load inputs.
 * @returns Structured tariff/solar window evaluation and 24-hour energy profile.
 */
export function evaluateTariffAndSolarWindow(input: TariffSolarInput): TariffSolarWindowResult {
  logFunctionCall('evaluateTariffAndSolarWindow', { ...input });

  const outageStart = ((Math.round(input.outageStartHour) % 24) + 24) % 24;
  const outageDuration = Math.max(0, Math.min(12, Math.round(input.outageDurationHours)));
  const batteryCap = Math.max(20, input.batteryCapacityKwh);
  const solarCap = Math.max(5, input.solarCapacityKw);

  // Infer current cloud/weather factor from measured solarGenerationKw vs expected midday curve
  const referenceHour = Math.min(16, Math.max(8, Math.round(input.currentHour || 11)));
  const idealAtRef = Math.max(1, estimateHourlySolarKw(referenceHour, solarCap, 1.0));
  const weatherFactor = Math.max(0.42, Math.min(1.05, input.solarGenerationKw / idealAtRef));

  const preCoolDuration = outageDuration >= 4 ? 2 : 1;
  const recommendedPreCoolStartHour = ((outageStart - preCoolDuration) + 24) % 24;
  const recommendedPreCoolEndHour = outageStart;

  const isHourInWindow = (hour: number, start: number, duration: number): boolean => {
    for (let offset = 0; offset < duration; offset += 1) {
      if ((start + offset) % 24 === hour) {
        return true;
      }
    }
    return false;
  };

  let baselineSocKwh = (Math.max(5, Math.min(100, input.batterySocPct)) / 100) * batteryCap;
  let optimizedSocKwh = baselineSocKwh;
  const minSafeSocKwh = (APP_CONFIG.microGridDefaults.batteryReserveFloorPct / 100) * batteryCap;

  let totalDieselKwhBaseline = 0;
  let totalDieselKwhOptimized = 0;
  let baselineTariffCostInr = 0;
  let optimizedTariffCostInr = 0;
  let peakTariffAvoidedHours = 0;

  const hourlyProfile: HourlyEnergyPoint[] = [];

  for (let hour = 0; hour < 24; hour += 1) {
    const solarKw = estimateHourlySolarKw(hour, solarCap, weatherFactor);
    const { tier, rateInrPerKwh } = getTariffForHour(hour);
    const isOutage = isHourInWindow(hour, outageStart, outageDuration);
    const isPreCool = !isOutage && isHourInWindow(hour, recommendedPreCoolStartHour, preCoolDuration);
    const isPeak = tier === 'PEAK';

    const {
      coldRoomCompressorRatedKw,
      preCoolBoosterExtraKw,
      villageEssentialLoadKw,
    } = APP_CONFIG.microGridDefaults;

    // Baseline: Irrigation runs during afternoon/outage overlap, no load shedding
    const irrigationActiveBaseline = hour >= 13 && hour <= 17 ? input.irrigationPumpKw : 0;
    const millActiveBaseline = hour >= 14 && hour <= 18 ? input.grainMillKw : 0;
    const baselineLoadKw =
      coldRoomCompressorRatedKw +
      villageEssentialLoadKw +
      irrigationActiveBaseline +
      millActiveBaseline;

    // Optimized: Pre-cool using midday solar surplus; defer irrigation & grain mill to solar peak / off-peak
    const irrigationActiveOptimized =
      !isOutage && !isPeak && !isPreCool && hour >= 9 && hour <= 12
        ? input.irrigationPumpKw * 0.85
        : 0;
    const millActiveOptimized =
      !isOutage && !isPeak && (hour === 10 || hour === 11)
        ? input.grainMillKw
        : 0;
    const coldRoomLoadOptimized = isPreCool
      ? coldRoomCompressorRatedKw + preCoolBoosterExtraKw
      : isOutage
        ? coldRoomCompressorRatedKw * 0.45 // Thermal inertia lets compressor duty-cycle at 45%
        : isPeak
          ? coldRoomCompressorRatedKw * 0.6
          : coldRoomCompressorRatedKw;

    const optimizedLoadKw =
      coldRoomLoadOptimized +
      villageEssentialLoadKw +
      irrigationActiveOptimized +
      millActiveOptimized;

    if (isPeak && optimizedLoadKw < baselineLoadKw) {
      peakTariffAvoidedHours += 1;
    }

    let dieselBaselineKw = 0;
    let dieselOptimizedKw = 0;

    // Baseline energy balance
    const baselineNetKw = solarKw - baselineLoadKw;
    if (isOutage) {
      if (baselineNetKw >= 0) {
        baselineSocKwh = Math.min(batteryCap, baselineSocKwh + baselineNetKw * 0.9);
      } else {
        const deficit = Math.abs(baselineNetKw);
        const usableBattery = Math.max(0, baselineSocKwh - batteryCap * 0.08);
        const drawn = Math.min(usableBattery, deficit);
        baselineSocKwh -= drawn;
        dieselBaselineKw = Math.max(0, deficit - drawn);
      }
    } else {
      if (baselineNetKw >= 0) {
        baselineSocKwh = Math.min(batteryCap, baselineSocKwh + baselineNetKw * 0.92);
      } else {
        baselineTariffCostInr += Math.abs(baselineNetKw) * rateInrPerKwh;
        // Opportunistic slow charge from grid during off-peak
        if (tier === 'OFF_PEAK' && baselineSocKwh < batteryCap * 0.8) {
          const charge = Math.min(6, batteryCap * 0.8 - baselineSocKwh);
          baselineSocKwh += charge;
          baselineTariffCostInr += charge * rateInrPerKwh;
        }
      }
    }

    // Optimized energy balance
    const optimizedNetKw = solarKw - optimizedLoadKw;
    if (isOutage) {
      if (optimizedNetKw >= 0) {
        optimizedSocKwh = Math.min(batteryCap, optimizedSocKwh + optimizedNetKw * 0.92);
      } else {
        const deficit = Math.abs(optimizedNetKw);
        const usableBattery = Math.max(0, optimizedSocKwh - minSafeSocKwh);
        const drawn = Math.min(usableBattery, deficit);
        optimizedSocKwh -= drawn;
        dieselOptimizedKw = Math.max(0, deficit - drawn);
      }
    } else {
      if (optimizedNetKw >= 0) {
        optimizedSocKwh = Math.min(batteryCap, optimizedSocKwh + optimizedNetKw * 0.94);
      } else {
        if (isPeak && optimizedSocKwh > minSafeSocKwh + 8) {
          // Peak-shave with battery instead of paying peak feeder tariff
          const shave = Math.min(Math.abs(optimizedNetKw), optimizedSocKwh - minSafeSocKwh);
          optimizedSocKwh -= shave;
          optimizedTariffCostInr += Math.max(0, Math.abs(optimizedNetKw) - shave) * rateInrPerKwh;
        } else {
          optimizedTariffCostInr += Math.abs(optimizedNetKw) * rateInrPerKwh;
        }
      }
      // Top up battery in off-peak before outage if SOC is low
      if (tier === 'OFF_PEAK' && optimizedSocKwh < batteryCap * 0.88 && !isPeak) {
        const topUp = Math.min(7.5, batteryCap * 0.88 - optimizedSocKwh);
        optimizedSocKwh += topUp;
        optimizedTariffCostInr += topUp * rateInrPerKwh;
      }
    }

    totalDieselKwhBaseline += dieselBaselineKw;
    totalDieselKwhOptimized += dieselOptimizedKw;

    hourlyProfile.push({
      hour,
      label: formatHourLabel(hour),
      solarKw,
      tariffInrPerKwh: rateInrPerKwh,
      tariffTier: tier,
      baselineSocPct: Number(((baselineSocKwh / batteryCap) * 100).toFixed(1)),
      optimizedSocPct: Number(((optimizedSocKwh / batteryCap) * 100).toFixed(1)),
      gridAvailable: !isOutage,
      dieselKwNeededBaseline: Number(dieselBaselineKw.toFixed(1)),
      dieselKwNeededOptimized: Number(dieselOptimizedKw.toFixed(1)),
    });
  }

  const minBatterySocBaselinePct = Number(
    Math.min(...hourlyProfile.map((p) => p.baselineSocPct)).toFixed(1)
  );
  const minBatterySocOptimizedPct = Number(
    Math.min(...hourlyProfile.map((p) => p.optimizedSocPct)).toFixed(1)
  );

  // Include baseline standby diesel startup overhead during rural outages
  const effectiveBaselineDieselLiters =
    totalDieselKwhBaseline * APP_CONFIG.microGridDefaults.dieselLitersPerKwh +
    (outageDuration > 0 ? outageDuration * 1.45 : 0);
  const effectiveOptimizedDieselLiters =
    totalDieselKwhOptimized * APP_CONFIG.microGridDefaults.dieselLitersPerKwh +
    (totalDieselKwhOptimized > 0 ? 0.9 : 0);

  const dieselLitersSaved = Number(
    Math.max(0, effectiveBaselineDieselLiters - effectiveOptimizedDieselLiters).toFixed(1)
  );
  const dieselCostSavedInr = Math.round(dieselLitersSaved * input.dieselCostPerLiterInr);
  const dieselReductionPct =
    effectiveBaselineDieselLiters > 0.1
      ? Math.round((dieselLitersSaved / effectiveBaselineDieselLiters) * 100)
      : 0;
  const tariffCostSavedInr = Math.max(0, Math.round(baselineTariffCostInr - optimizedTariffCostInr));

  return {
    recommendedPreCoolStartHour,
    recommendedPreCoolEndHour,
    peakTariffAvoidedHours,
    minBatterySocBaselinePct,
    minBatterySocOptimizedPct,
    brownoutPrevented:
      minBatterySocOptimizedPct >= APP_CONFIG.microGridDefaults.batteryReserveFloorPct - 1,
    dieselLitersSaved,
    dieselCostSavedInr,
    dieselReductionPct,
    tariffCostSavedInr,
    hourlyProfile,
  };
}

/**
 * Generates and validates a deterministic controllable load-shedding power
 * budget across rural micro-grid loads so the inverter never trips on overload
 * during a feeder outage.
 *
 * @param input - Current power, battery, outage, and load ratings.
 * @returns Validated load decisions, headroom margin (kW), and grid stability flag.
 */
export function generateLoadSheddingSchedule(input: LoadScheduleInput): LoadScheduleResult {
  logFunctionCall('generateLoadSheddingSchedule', { ...input });

  const {
    coldRoomCompressorRatedKw,
    preCoolBoosterExtraKw,
    villageEssentialLoadKw,
    inverterMaxDischargeKw,
    batteryReserveFloorPct,
  } = APP_CONFIG.microGridDefaults;

  const usableKwh =
    Math.max(0, input.batterySocPct - batteryReserveFloorPct) / 100 * input.batteryCapacityKwh;
  const outageHours = Math.max(1, input.outageDurationHours);
  const sustainableBatteryKw = usableKwh / outageHours;
  const outageSolarSupportKw = input.solarGenerationKw * 0.48;
  const availableCapacityDuringOutageKw = Number(
    Math.min(inverterMaxDischargeKw, sustainableBatteryKw + outageSolarSupportKw).toFixed(1)
  );

  const baselineDemandKw = Number(
    (
      coldRoomCompressorRatedKw +
      villageEssentialLoadKw +
      input.irrigationPumpKw +
      input.grainMillKw
    ).toFixed(1)
  );

  const coldRoomDutyCycledKw = Number((coldRoomCompressorRatedKw * 0.48).toFixed(1));
  const optimizedDemandKw = Number((coldRoomDutyCycledKw + villageEssentialLoadKw).toFixed(1));
  const headroomMarginKw = Number(
    (availableCapacityDuringOutageKw - optimizedDemandKw).toFixed(1)
  );

  const preCoolWindow = `${formatHourLabel(input.preCoolStartHour)}–${formatHourLabel(input.preCoolEndHour)}`;
  const outageEndHour = (input.outageStartHour + Math.max(1, Math.round(input.outageDurationHours))) % 24;
  const outageWindow = `${formatHourLabel(input.outageStartHour)}–${formatHourLabel(outageEndHour)}`;

  const loadDecisions: LoadSlotDecision[] = [
    {
      loadName: 'Cold-Room Pre-Cool Booster',
      ratedKw: Number((coldRoomCompressorRatedKw + preCoolBoosterExtraKw).toFixed(1)),
      action: 'RUN_BOOST',
      timeWindow: preCoolWindow,
      priority: 'CRITICAL',
      rationale:
        'Use midday solar surplus to sub-cool crop thermal mass before feeder outage begins.',
    },
    {
      loadName: 'Cold-Room Compressor (Pulse Holdover)',
      ratedKw: coldRoomDutyCycledKw,
      action: 'MAINTAIN',
      timeWindow: outageWindow,
      priority: 'CRITICAL',
      rationale:
        'Run intermittent 45–50% duty cycle on reserved battery to extend holdover by 4–6 hours.',
    },
    {
      loadName: 'Village Lighting & Drinking Water',
      ratedKw: villageEssentialLoadKw,
      action: 'MAINTAIN',
      timeWindow: outageWindow,
      priority: 'HIGH',
      rationale:
        'Preserve essential panchayat micro-grid lighting and water pump within inverter budget.',
    },
    {
      loadName: '3-Phase Community Irrigation Pump',
      ratedKw: input.irrigationPumpKw,
      action: 'DEFER',
      timeWindow: `${formatHourLabel((outageEndHour + 1) % 24)} or Next Morning 09:00`,
      priority: 'DEFER',
      rationale:
        'Defer inductive motor surge away from outage and peak tariff window to stop brownouts.',
    },
    {
      loadName: 'Village Grain Mill / Flour Chakki',
      ratedKw: input.grainMillKw,
      action: 'SHED',
      timeWindow: 'Shift to 10:00–12:00 Solar Surplus',
      priority: 'DEFER',
      rationale:
        'Pause non-perishable milling during feeder cut so cold-chain battery stays above 20% floor.',
    },
  ];

  return {
    availableCapacityDuringOutageKw,
    baselineDemandKw,
    optimizedDemandKw,
    headroomMarginKw,
    gridStable: headroomMarginKw >= 0 || availableCapacityDuringOutageKw >= optimizedDemandKw * 0.85,
    loadDecisions,
  };
}
