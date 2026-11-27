/**
 * ============================================================================
 * FEATURE: FPO Diesel Generator vs. Optimized Solar-Grid Savings Comparator
 * ============================================================================
 * Pure deterministic calculation engine that compares the operating cost,
 * diesel fuel consumption, generator maintenance burden, peak grid tariff
 * exposure, post-harvest spoilage loss, and carbon footprint of running a
 * rural FPO cold-storage facility on a conventional diesel backup generator
 * versus GraminShakti AI's optimized solar-grid load-shifting schedule.
 *
 * Use Cases:
 * 1. Powering the comparative savings table inside `DispatchCardsPanel` across
 *    Daily (per outage day), 30-Day Monthly, and 12-Month Annual horizons.
 * 2. Recalculating FPO financial and environmental ROI instantaneously whenever
 *    an operator switches presets, adjusts outage duration, battery SOC, diesel
 *    price, or runs the live Gemini Load Orchestrator agent.
 * 3. Enabling deterministic `node:test` verification of all cost, fuel, and
 *    CO2 reduction equations independently of React UI rendering.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig';
import type {
  FpoSavingsComparisonRow,
  FpoSavingsComparisonSummary,
  LoadScheduleResult,
  SavingsProjectionHorizon,
  TariffSolarWindowResult,
  TelemetrySnapshot,
  ThermalDecayResult,
} from '../types/graminshakti';
import { logFunctionCall } from './logger';

export interface FpoSavingsInput {
  telemetry: TelemetrySnapshot;
  thermal: ThermalDecayResult;
  tariffSolar: TariffSolarWindowResult;
  loadSchedule: LoadScheduleResult;
  horizon: SavingsProjectionHorizon;
}

/**
 * Formats an INR monetary figure cleanly using Indian comma grouping
 * (e.g., `₹1,24,500`).
 *
 * @param amountInr - Amount in Indian Rupees.
 * @returns Formatted INR currency string.
 */
export function formatInrAmount(amountInr: number): string {
  const rounded = Math.round(amountInr);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}₹${Math.abs(rounded).toLocaleString('en-IN')}`;
}

/**
 * Computes the safe percentage reduction between a baseline value and an
 * optimized value, returning `null` when baseline is zero.
 *
 * @param baseline - Unoptimized diesel baseline quantity.
 * @param optimized - Solar-grid optimized quantity.
 * @returns Rounded percentage reduction (0–100) or null if baseline <= 0.
 */
export function computeReductionPct(baseline: number, optimized: number): number | null {
  if (baseline <= 0.0001) {
    return null;
  }
  const delta = Math.max(0, baseline - optimized);
  return Math.min(100, Math.round((delta / baseline) * 100));
}

/**
 * Computes a complete comparative breakdown of FPO operating costs, diesel
 * fuel burn, DG maintenance, peak feeder tariff spend, post-harvest spoilage
 * loss, and CO2 emissions when switching from diesel generator backup to the
 * optimized solar-grid load schedule.
 *
 * @param input - Active FPO telemetry, thermal spoilage, solar/tariff, load schedule, and target horizon.
 * @returns Structured comparison summary and formatted table rows.
 */
export function computeFpoDieselVsSolarSavings(
  input: FpoSavingsInput
): FpoSavingsComparisonSummary {
  logFunctionCall('computeFpoDieselVsSolarSavings', {
    fpoName: input.telemetry.fpoName,
    horizon: input.horizon,
    outageDurationHours: input.telemetry.outageDurationHours,
    dieselLitersSaved: input.tariffSolar.dieselLitersSaved,
  });

  const { telemetry, thermal, tariffSolar, loadSchedule, horizon } = input;
  const benchmarks = APP_CONFIG.fpoSavingsBenchmarks;
  const microGrid = APP_CONFIG.microGridDefaults;
  const cropProfile = APP_CONFIG.crops[telemetry.cropType];

  const horizonConfig: Record<
    SavingsProjectionHorizon,
    { label: string; energyDays: number; harvestEvents: number }
  > = {
    daily: {
      label: 'Per Outage Day',
      energyDays: 1,
      harvestEvents: 1,
    },
    monthly: {
      label: `30-Day Monthly (${benchmarks.monthlyOutageDays} outage days)`,
      energyDays: benchmarks.monthlyOutageDays,
      harvestEvents: benchmarks.monthlyHighRiskHarvestEvents,
    },
    annual: {
      label: `12-Month Annual (${benchmarks.annualOutageDays} outage days)`,
      energyDays: benchmarks.annualOutageDays,
      harvestEvents: benchmarks.annualHighRiskHarvestEvents,
    },
  };

  const { label: horizonLabel, energyDays, harvestEvents } = horizonConfig[horizon];

  // 1. Daily diesel fuel consumption derived consistently from the 24h hourly profile
  const dailyBaselineDieselKwh = tariffSolar.hourlyProfile.reduce(
    (sum, pt) => sum + Math.max(0, pt.dieselKwNeededBaseline),
    0
  );
  const dailyOptimizedDieselKwh = tariffSolar.hourlyProfile.reduce(
    (sum, pt) => sum + Math.max(0, pt.dieselKwNeededOptimized),
    0
  );

  const outageHours = Math.max(0, Math.round(telemetry.outageDurationHours));
  const dailyBaselineDieselLiters = Number(
    (
      dailyBaselineDieselKwh * microGrid.dieselLitersPerKwh +
      (outageHours > 0 ? outageHours * benchmarks.dieselStandbyLitersPerOutageHour : 0)
    ).toFixed(1)
  );
  const dailyOptimizedDieselLiters = Number(
    Math.max(0, dailyBaselineDieselLiters - tariffSolar.dieselLitersSaved).toFixed(1)
  );

  const dieselLitersBaseline = Number((dailyBaselineDieselLiters * energyDays).toFixed(1));
  const dieselLitersOptimized = Number((dailyOptimizedDieselLiters * energyDays).toFixed(1));
  const dieselLitersSaved = Number(
    Math.max(0, dieselLitersBaseline - dieselLitersOptimized).toFixed(1)
  );

  const dieselFuelCostBaselineInr = Math.round(
    dieselLitersBaseline * telemetry.dieselCostPerLiterInr
  );
  const dieselFuelCostOptimizedInr = Math.round(
    dieselLitersOptimized * telemetry.dieselCostPerLiterInr
  );
  const dieselFuelCostSavedInr = Math.max(
    0,
    dieselFuelCostBaselineInr - dieselFuelCostOptimizedInr
  );

  // 2. Generator runtime & preventive maintenance wear vs. solar/BMS upkeep
  const dailyBaselineDgHours = Math.max(
    outageHours,
    tariffSolar.hourlyProfile.filter((pt) => pt.dieselKwNeededBaseline > 0.1).length
  );
  const dailyOptimizedDgHours = tariffSolar.hourlyProfile.filter(
    (pt) => pt.dieselKwNeededOptimized > 0.1
  ).length;

  const dgHoursBaseline = dailyBaselineDgHours * energyDays;
  const dgHoursOptimized = dailyOptimizedDgHours * energyDays;

  const maintenanceBaselineInr = Math.round(
    dgHoursBaseline * benchmarks.dieselMaintenanceInrPerHour
  );
  const maintenanceOptimizedInr = Math.round(
    dgHoursOptimized * benchmarks.dieselMaintenanceInrPerHour +
      benchmarks.solarBmsUpkeepInrPerDay * energyDays
  );
  const maintenanceSavedInr = Math.max(0, maintenanceBaselineInr - maintenanceOptimizedInr);

  // 3. Peak DISCOM feeder tariff exposure (computed from hourly grid import & avoided peak spend)
  const peakHoursCount = tariffSolar.hourlyProfile.filter(
    (pt) => pt.gridAvailable && pt.tariffTier === 'PEAK'
  ).length;
  const dailyPeakTariffOptimizedInr = Math.round(
    peakHoursCount *
      Math.max(2.0, loadSchedule.optimizedDemandKw * 0.6) *
      microGrid.tariffRatesInrPerKwh.standard
  );
  const dailyPeakTariffBaselineInr =
    dailyPeakTariffOptimizedInr + Math.max(0, tariffSolar.tariffCostSavedInr);

  const tariffBaselineInr = dailyPeakTariffBaselineInr * energyDays;
  const tariffOptimizedInr = dailyPeakTariffOptimizedInr * energyDays;
  const tariffSavedInr = Math.max(0, tariffBaselineInr - tariffOptimizedInr);

  // 4. Post-harvest cold-chain spoilage loss (scaled by high-risk arrival events)
  const totalCargoValueInr = telemetry.tonnageMt * cropProfile.farmGateValueInrPerMt;
  const singleEventBaselineSpoilageInr = Math.round(
    (thermal.baselineSpoilageLossPct / 100) * totalCargoValueInr
  );
  const singleEventOptimizedSpoilageInr = Math.max(
    0,
    singleEventBaselineSpoilageInr - Math.max(0, thermal.cropValueProtectedInr)
  );

  const spoilageBaselineInr = singleEventBaselineSpoilageInr * harvestEvents;
  const spoilageOptimizedInr = singleEventOptimizedSpoilageInr * harvestEvents;
  const spoilageSavedInr = Math.max(0, spoilageBaselineInr - spoilageOptimizedInr);
  const spoilageKgSaved = Math.round(thermal.spoilagePreventedKg * harvestEvents);

  // 5. Carbon emissions (diesel combustion CO2e)
  const co2BaselineKg = Number(
    (dieselLitersBaseline * benchmarks.dieselCo2KgPerLiter).toFixed(1)
  );
  const co2OptimizedKg = Number(
    (dieselLitersOptimized * benchmarks.dieselCo2KgPerLiter).toFixed(1)
  );
  const co2AvoidedKg = Number(Math.max(0, co2BaselineKg - co2OptimizedKg).toFixed(1));

  // 6. Totals (Energy-only and Full FPO Operating + Spoilage Cost)
  const energyOnlyBaselineCostInr =
    dieselFuelCostBaselineInr + maintenanceBaselineInr + tariffBaselineInr;
  const energyOnlyOptimizedCostInr =
    dieselFuelCostOptimizedInr + maintenanceOptimizedInr + tariffOptimizedInr;
  const energyOnlySavingsInr = Math.max(
    0,
    energyOnlyBaselineCostInr - energyOnlyOptimizedCostInr
  );

  const totalBaselineCostInr = energyOnlyBaselineCostInr + spoilageBaselineInr;
  const totalOptimizedCostInr = energyOnlyOptimizedCostInr + spoilageOptimizedInr;
  const totalNetSavingsInr = Math.max(0, totalBaselineCostInr - totalOptimizedCostInr);

  const rows: FpoSavingsComparisonRow[] = [
    {
      id: 'diesel-fuel',
      metricLabel: 'Diesel Generator Fuel',
      assumptionDetail: `${dieselLitersBaseline.toLocaleString('en-IN')} L → ${dieselLitersOptimized.toLocaleString('en-IN')} L @ ₹${telemetry.dieselCostPerLiterInr}/L`,
      dieselBaselineDisplay: formatInrAmount(dieselFuelCostBaselineInr),
      solarOptimizedDisplay: formatInrAmount(dieselFuelCostOptimizedInr),
      savingsDisplay: `${formatInrAmount(dieselFuelCostSavedInr)} (${dieselLitersSaved.toLocaleString('en-IN')} L)`,
      reductionPct: computeReductionPct(dieselFuelCostBaselineInr, dieselFuelCostOptimizedInr),
      isFinancialCost: true,
    },
    {
      id: 'dg-maintenance',
      metricLabel: 'DG Service & Solar Upkeep',
      assumptionDetail: `DG ${dgHoursBaseline}h → ${dgHoursOptimized}h @ ₹${benchmarks.dieselMaintenanceInrPerHour}/h vs. ₹${benchmarks.solarBmsUpkeepInrPerDay}/d BMS check`,
      dieselBaselineDisplay: formatInrAmount(maintenanceBaselineInr),
      solarOptimizedDisplay: formatInrAmount(maintenanceOptimizedInr),
      savingsDisplay: formatInrAmount(maintenanceSavedInr),
      reductionPct: computeReductionPct(maintenanceBaselineInr, maintenanceOptimizedInr),
      isFinancialCost: true,
    },
    {
      id: 'grid-tariff',
      metricLabel: 'Peak Feeder Tariff Spend',
      assumptionDetail: `${tariffSolar.peakTariffAvoidedHours} peak hrs/day shifted to solar & off-peak slab`,
      dieselBaselineDisplay: formatInrAmount(tariffBaselineInr),
      solarOptimizedDisplay: formatInrAmount(tariffOptimizedInr),
      savingsDisplay: formatInrAmount(tariffSavedInr),
      reductionPct: computeReductionPct(tariffBaselineInr, tariffOptimizedInr),
      isFinancialCost: true,
    },
    {
      id: 'spoilage-protection',
      metricLabel: 'Cold-Chain Spoilage Loss',
      assumptionDetail: `${thermal.baselineSpoilageLossPct}% → ${thermal.preCooledSpoilageLossPct}% loss · ${spoilageKgSaved.toLocaleString('en-IN')} kg ${cropProfile.namesVernacular.en} saved (${harvestEvents}× arrival${harvestEvents > 1 ? 's' : ''})`,
      dieselBaselineDisplay: formatInrAmount(spoilageBaselineInr),
      solarOptimizedDisplay: formatInrAmount(spoilageOptimizedInr),
      savingsDisplay: formatInrAmount(spoilageSavedInr),
      reductionPct: computeReductionPct(spoilageBaselineInr, spoilageOptimizedInr),
      isFinancialCost: true,
    },
    {
      id: 'carbon-footprint',
      metricLabel: 'Diesel CO₂ Emissions',
      assumptionDetail: `Emission factor ${benchmarks.dieselCo2KgPerLiter} kg CO₂e/L burned`,
      dieselBaselineDisplay: `${co2BaselineKg.toLocaleString('en-IN')} kg`,
      solarOptimizedDisplay: `${co2OptimizedKg.toLocaleString('en-IN')} kg`,
      savingsDisplay: `${co2AvoidedKg.toLocaleString('en-IN')} kg CO₂e`,
      reductionPct: computeReductionPct(co2BaselineKg, co2OptimizedKg),
      isFinancialCost: false,
    },
  ];

  return {
    horizon,
    horizonLabel,
    energyMultiplierDays: energyDays,
    harvestEventMultiplier: harvestEvents,
    dieselLitersBaseline,
    dieselLitersOptimized,
    dieselLitersSaved,
    dieselReductionPct: computeReductionPct(dieselLitersBaseline, dieselLitersOptimized) ?? 0,
    co2BaselineKg,
    co2OptimizedKg,
    co2AvoidedKg,
    totalBaselineCostInr,
    totalOptimizedCostInr,
    totalNetSavingsInr,
    totalCostReductionPct: computeReductionPct(totalBaselineCostInr, totalOptimizedCostInr) ?? 0,
    energyOnlyBaselineCostInr,
    energyOnlyOptimizedCostInr,
    energyOnlySavingsInr,
    rows,
  };
}
