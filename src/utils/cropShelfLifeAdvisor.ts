/**
 * ============================================================================
 * FEATURE: Deterministic Crop Harvest Shelf-Life Extension Parameter Engine
 * ============================================================================
 * Computes crop-specific post-harvest storage engineering targets tailored to
 * the active FPO's live cold-room temperature, ambient heatwave stress,
 * solar pre-cooling window, and DISCOM feeder outage duration.
 *
 * Ensures every suggested temperature setpoint obeys biological chilling-injury
 * floors (e.g., never cooling bananas below 12.0°C or okra below 7.0°C) while
 * maximizing Q10 respiration slowdown and thermal holdover hours.
 *
 * Use Cases:
 * 1. Populating the "Suggested Parameters to Extend Crop Harvest Shelf-Life"
 *    section inside the downloadable FPO PDF report (`pdfReportBuilder.ts`).
 * 2. Supplying deterministic horticulture constraints as grounding context to
 *    the live server-side Gemini AI shelf-life recommendation service
 *    (`src/server/shelfLifeReportService.ts`).
 * 3. Enabling fast, deterministic `node:test` verification across all 6 rural
 *    Indian perishable crops.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  CropShelfLifeParameterRow,
  TariffSolarWindowResult,
  TelemetrySnapshot,
  ThermalDecayResult,
} from '../types/graminshakti.ts';
import { logFunctionCall } from './logger.ts';
import { formatHourLabel } from './thermalSpoilageModel.ts';

export interface CropShelfLifeExtensionPlan {
  cropNameEn: string;
  safePreCoolTargetC: number;
  chillingInjuryFloorC: number;
  optimalTempC: number;
  criticalTempC: number;
  targetHumidityPctRange: string;
  ethyleneSensitivity: 'HIGH' | 'MODERATE' | 'LOW';
  ethyleneManagementNote: string;
  recommendedAirflowAch: string;
  crateStackingClearanceCm: number;
  maxDoorOpeningsPerOutage: number;
  preCoolWindowLabel: string;
  outageWindowLabel: string;
  outageCompressorDutyPct: number;
  baselineHoursToSpoilage: number;
  preCooledHoursToSpoilage: number;
  holdoverExtensionHours: number;
  spoilagePreventedKg: number;
  cropValueProtectedInr: number;
  parameterRows: CropShelfLifeParameterRow[];
}

/**
 * Computes deterministic, biologically safe post-harvest storage parameters
 * designed to extend harvest shelf-life across the upcoming rural feeder cut.
 *
 * @param input - Active FPO telemetry, thermal decay result, and solar/tariff window.
 * @returns Structured CropShelfLifeExtensionPlan with PDF-ready comparison rows.
 */
export function computeCropShelfLifeParameters(input: {
  telemetry: TelemetrySnapshot;
  thermal: ThermalDecayResult;
  tariffSolar: TariffSolarWindowResult;
}): CropShelfLifeExtensionPlan {
  const { telemetry, thermal, tariffSolar } = input;
  logFunctionCall('computeCropShelfLifeParameters', {
    fpoName: telemetry.fpoName,
    cropType: telemetry.cropType,
    coldRoomTempC: telemetry.coldRoomTempC,
    outageDurationHours: telemetry.outageDurationHours,
  });

  const crop = APP_CONFIG.crops[telemetry.cropType];

  // Enforce strict chilling-injury guardrail: never recommend a setpoint below biological floor
  const safePreCoolTargetC = Number(
    Math.max(crop.chillingInjuryTempC + 0.2, thermal.recommendedPreCoolTargetC).toFixed(1)
  );
  const tempPullDownDeltaC = Number(
    Math.max(0, telemetry.coldRoomTempC - safePreCoolTargetC).toFixed(1)
  );

  const preCoolWindowLabel = `${formatHourLabel(tariffSolar.recommendedPreCoolStartHour)} - ${formatHourLabel(tariffSolar.recommendedPreCoolEndHour)}`;
  const outageEndHour = (telemetry.outageStartHour + Math.max(0, Math.round(telemetry.outageDurationHours))) % 24;
  const outageWindowLabel = `${formatHourLabel(telemetry.outageStartHour)} - ${formatHourLabel(outageEndHour)}`;

  // Pulse duty cycle tuned to battery headroom and outage length
  const outageCompressorDutyPct =
    telemetry.batterySocPct >= 55 ? 50 : telemetry.batterySocPct >= 38 ? 45 : 35;

  // Estimate total biological respiration heat inside the chamber (kW)
  const totalRespirationHeatKw = Number(
    ((crop.respirationHeatWattsPerMt * telemetry.tonnageMt) / 1000).toFixed(2)
  );

  const parameterRows: CropShelfLifeParameterRow[] = [
    {
      parameter: 'Pre-Cool Chamber Setpoint',
      currentBaseline: `${telemetry.coldRoomTempC.toFixed(1)} C current`,
      suggestedTarget: `${safePreCoolTargetC.toFixed(1)} C (pull down -${tempPullDownDeltaC.toFixed(1)} C)`,
      shelfLifeImpact: `Cuts Q10 respiration rate; extends spoilage horizon ${thermal.baselineHoursToSpoilage.toFixed(1)}h -> ${thermal.preCooledHoursToSpoilage.toFixed(1)}h`,
    },
    {
      parameter: 'Optimal Band & Chilling Floor',
      currentBaseline: `Critical threshold ${crop.criticalTempC.toFixed(1)} C`,
      suggestedTarget: `Hold ${crop.optimalTempC.toFixed(1)} C | Never < ${crop.chillingInjuryTempC.toFixed(1)} C`,
      shelfLifeImpact: `Prevents chilling injury/pitting while locking in +${thermal.holdoverExtensionHours.toFixed(1)}h holdover`,
    },
    {
      parameter: 'Pre-Cool Solar Window',
      currentBaseline: `Outage ${outageWindowLabel} (${telemetry.outageDurationHours}h)`,
      suggestedTarget: `Run boost ${preCoolWindowLabel} (midday PV)`,
      shelfLifeImpact: 'Uses free solar surplus to bank thermal inertia before feeder cut',
    },
    {
      parameter: 'Target Relative Humidity (RH)',
      currentBaseline: `Ambient heatwave ${telemetry.ambientTempC.toFixed(1)} C`,
      suggestedTarget: crop.targetHumidityPctRange,
      shelfLifeImpact:
        crop.id === 'onion'
          ? 'Prevents neck-rot condensation and premature bulb sprouting'
          : 'Minimizes moisture transpiration weight loss and surface shriveling',
    },
    {
      parameter: 'Ethylene & Chamber Ventilation',
      currentBaseline: `Sensitivity: ${crop.ethyleneSensitivity} | Heat ${totalRespirationHeatKw} kW`,
      suggestedTarget: crop.recommendedAirflowAch,
      shelfLifeImpact: crop.ethyleneManagementNote,
    },
    {
      parameter: 'Outage Compressor & Door Seal',
      currentBaseline: 'Uncontrolled door ingress / 100% draw',
      suggestedTarget: `${outageCompressorDutyPct}% pulse duty | Max ${crop.maxDoorOpeningsPerOutage} door opens | ${crop.crateStackingClearanceCm} cm wall gap`,
      shelfLifeImpact: `Protects ${thermal.spoilagePreventedKg.toLocaleString('en-IN')} kg (INR ${thermal.cropValueProtectedInr.toLocaleString('en-IN')}) & avoids battery depletion`,
    },
  ];

  return {
    cropNameEn: crop.nameEn,
    safePreCoolTargetC,
    chillingInjuryFloorC: crop.chillingInjuryTempC,
    optimalTempC: crop.optimalTempC,
    criticalTempC: crop.criticalTempC,
    targetHumidityPctRange: crop.targetHumidityPctRange,
    ethyleneSensitivity: crop.ethyleneSensitivity,
    ethyleneManagementNote: crop.ethyleneManagementNote,
    recommendedAirflowAch: crop.recommendedAirflowAch,
    crateStackingClearanceCm: crop.crateStackingClearanceCm,
    maxDoorOpeningsPerOutage: crop.maxDoorOpeningsPerOutage,
    preCoolWindowLabel,
    outageWindowLabel,
    outageCompressorDutyPct,
    baselineHoursToSpoilage: thermal.baselineHoursToSpoilage,
    preCooledHoursToSpoilage: thermal.preCooledHoursToSpoilage,
    holdoverExtensionHours: thermal.holdoverExtensionHours,
    spoilagePreventedKg: thermal.spoilagePreventedKg,
    cropValueProtectedInr: thermal.cropValueProtectedInr,
    parameterRows,
  };
}
