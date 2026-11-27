/**
 * ============================================================================
 * FEATURE: Offline FPO PDF Snapshot Report Data Builder (Pure Logic)
 * ============================================================================
 * Transforms live GraminShakti AI Command Center state — current telemetry,
 * deterministic thermal/solar engineering metrics, predictive 36-month LiFePO4
 * battery health degradation forecast, active controllable load schedule,
 * calibrated `gemini-decision-1` Decisions Gate summary, human operator
 * approval status, dispatch cards, and the latest Google Search grounded
 * mandi/weather advisory key points — into a clean, deterministic
 * `FpoReportSnapshot` object ready for jsPDF vector rendering.
 *
 * Use Cases:
 * 1. Preparing structured offline PDF reports for rural FPO managers to print,
 *    archive, or share on WhatsApp during rural cellular outages.
 * 2. Structuring 36-month State-of-Health (SOH) coordinates and maintenance
 *    thresholds for the embedded vector battery degradation forecast chart.
 * 3. Extracting clean, PDF-safe key bullet points and verified web citations
 *    from live Google Search grounded advisories (with graceful ASCII handling
 *    for vernacular scripts and offline sessions).
 * 4. Unit-testing report formatting, filename sanitization, key-point parsing,
 *    and fallback summaries independently of browser DOM or jsPDF APIs.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig';
import type {
  AgentOrchestrationResult,
  BatteryDegradationForecast,
  BatteryMaintenanceStatus,
  CropShelfLifeParameterRow,
  DecisionGateResult,
  GroundedAdvisoryResult,
  LoadScheduleResult,
  OperatorApprovalState,
  ShelfLifeAiAdvisoryResult,
  SupportedLanguage,
  TariffSolarWindowResult,
  TelemetrySnapshot,
  ThermalDecayResult,
} from '../types/graminshakti';
import { computeBatteryDegradationForecast } from './batteryDegradationModel';
import { computeCropShelfLifeParameters } from './cropShelfLifeAdvisor';
import { formatDecisionRouteLabel } from './decisionGatePolicy';
import { logFunctionCall } from './logger';

export interface ReportKeyValueRow {
  label: string;
  value: string;
}

export interface ReportLoadRow {
  loadName: string;
  ratedKw: string;
  action: string;
  priority: string;
  timeWindow: string;
  rationale: string;
}

export interface ReportDispatchSummaryRow {
  stepNumber: number;
  priority: string;
  timeWindow: string;
  kwImpact: string;
  title: string;
  instruction: string;
}

export interface ReportBatteryPoint {
  month: number;
  label: string;
  baselineSohPct: number;
  optimizedSohPct: number;
}

export interface ReportBatteryHealthSummary {
  maintenanceStatus: BatteryMaintenanceStatus;
  maintenanceStatusLabel: string;
  recommendedServiceAction: string;
  startingSohPct: number;
  maintenanceThresholdSohPct: number;
  horizonMonths: number;
  ambientTempC: number;
  thermalStressMultiplier: number;
  baselineDailyDodPct: number;
  optimizedDailyDodPct: number;
  baselineDailyEfc: number;
  optimizedDailyEfc: number;
  baselineMonthlyFadePct: number;
  optimizedMonthlyFadePct: number;
  baselineMonthsToMaintenance: number;
  optimizedMonthsToMaintenance: number;
  lifeExtensionMonths: number;
  baselineMaintenanceDateLabel: string;
  optimizedMaintenanceDateLabel: string;
  monthlyPoints: ReportBatteryPoint[];
  metrics: ReportKeyValueRow[];
}

export interface ReportGroundedAdvisorySummary {
  available: boolean;
  district: string;
  cropName: string;
  modelUsed: string;
  generatedAtDisplay: string;
  sourcesCount: number;
  keyPoints: string[];
  topSources: Array<{ title: string; uri: string }>;
  searchQueries: string[];
  nonAsciiNotice?: string;
}

export interface ReportShelfLifeAiSuggestionRow {
  priority: string;
  category: string;
  title: string;
  parameterAdjustment: string;
  rationale: string;
  expectedShelfLifeImpact: string;
}

export interface ReportShelfLifeExtensionSummary {
  cropName: string;
  safePreCoolTargetC: number;
  chillingInjuryFloorC: number;
  targetHumidityPctRange: string;
  ethyleneSensitivity: string;
  baselineHoursToSpoilage: number;
  preCooledHoursToSpoilage: number;
  holdoverExtensionHours: number;
  spoilagePreventedKg: number;
  cropValueProtectedInr: number;
  parameterRows: CropShelfLifeParameterRow[];
  aiAdvisoryAvailable: boolean;
  aiModelUsed: string;
  aiDurationMs: number;
  aiGeneratedAtDisplay: string;
  aiExecutiveGuidance: string;
  aiChillingWarning: string;
  aiSuggestions: ReportShelfLifeAiSuggestionRow[];
  aiUnavailableReason?: string;
}

export interface FpoReportSnapshot {
  filename: string;
  generatedAtIso: string;
  generatedAtDisplay: string;
  fpoName: string;
  district: string;
  languageLabel: string;
  riskSeverity: string;
  telemetryRows: ReportKeyValueRow[];
  impactRows: ReportKeyValueRow[];
  shelfLifeExtensionSummary: ReportShelfLifeExtensionSummary;
  batteryHealthSummary: ReportBatteryHealthSummary;
  decisionGateSummary: {
    evaluated: boolean;
    modelUsed: string;
    latencyLabel: string;
    approvalStatusLabel: string;
    approvalNote: string;
    metrics: ReportKeyValueRow[];
  };
  loadScheduleSummary: {
    availableCapacityKw: number;
    baselineDemandKw: number;
    optimizedDemandKw: number;
    headroomMarginKw: number;
    gridStableLabel: string;
    rows: ReportLoadRow[];
  };
  dispatchSummary: {
    hasAgentPlan: boolean;
    headline: string;
    executiveSummary: string;
    cards: ReportDispatchSummaryRow[];
  };
  groundedAdvisorySummary: ReportGroundedAdvisorySummary;
}

export interface BuildFpoReportInput {
  telemetry: TelemetrySnapshot;
  thermal: ThermalDecayResult;
  tariffSolar: TariffSolarWindowResult;
  loadSchedule: LoadScheduleResult;
  batteryDegradation?: BatteryDegradationForecast | null;
  decisionGate: DecisionGateResult | null;
  approvalState: OperatorApprovalState;
  agentResult: AgentOrchestrationResult | null;
  groundedAdvisory?: GroundedAdvisoryResult | null;
  shelfLifeAiAdvisory?: ShelfLifeAiAdvisoryResult | null;
  shelfLifeAiError?: string;
  language: SupportedLanguage;
  now?: Date;
}

/**
 * Converts an FPO display name and timestamp into a filesystem-safe PDF
 * filename suitable for offline Android and desktop downloads.
 *
 * @param fpoName - Active FPO site name.
 * @param date - Generation timestamp.
 * @returns Sanitized `.pdf` filename string.
 */
export function formatReportFilename(fpoName: string, date: Date): string {
  const slug =
    fpoName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'fpo-site';

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');

  return `graminshakti-report-${slug}-${yyyy}${mm}${dd}-${hh}${min}.pdf`;
}

/**
 * Formats an integer 24-hour clock value into a clean `HH:00` label.
 *
 * @param hour - Hour of day (0-23).
 * @returns Formatted `HH:00` string.
 */
function formatHour(hour: number): string {
  const normalized = ((Math.round(hour) % 24) + 24) % 24;
  return `${String(normalized).padStart(2, '0')}:00`;
}

/**
 * Normalizes common Unicode punctuation and units and strips unsupported
 * non-ASCII glyphs for standard built-in PDF Helvetica font encoding while
 * preserving clean readable ASCII text.
 *
 * @param text - Candidate display string.
 * @param fallback - Fallback ASCII string if input is purely non-ASCII.
 * @returns Clean PDF-safe ASCII string.
 */
export function toPdfSafeAscii(text: string, fallback = ''): string {
  const normalized = text
    .replace(/₹/g, 'INR ')
    .replace(/°/g, ' deg ')
    .replace(/→/g, '->')
    .replace(/×/g, 'x')
    .replace(/–|—/g, '-')
    .replace(/·/g, '|')
    .replace(/•/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\n]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return normalized || fallback;
}

/**
 * Maps a `BatteryMaintenanceStatus` enum value into a concise operator label.
 *
 * @param status - Battery maintenance urgency classification.
 * @returns Human-readable uppercase status label.
 */
export function formatBatteryMaintenanceStatusLabel(status: BatteryMaintenanceStatus): string {
  switch (status) {
    case 'SERVICE_SOON':
      return 'SERVICE SOON';
    case 'PLAN_SERVICE':
      return 'PLAN SERVICE';
    case 'OPTIMAL':
    default:
      return 'OPTIMAL';
  }
}

/**
 * Produces an actionable preventive battery maintenance recommendation tailored
 * to the predicted 36-month LiFePO4 State-of-Health (SOH) trajectory.
 *
 * @param forecast - Computed 36-month battery degradation forecast.
 * @returns Concise ASCII service recommendation for FPO technicians.
 */
export function getRecommendedBatteryServiceAction(forecast: BatteryDegradationForecast): string {
  if (forecast.maintenanceStatus === 'SERVICE_SOON') {
    return `Schedule BMS cell balancing and terminal torque inspection before ${forecast.optimizedMaintenanceDateLabel}; enforce peak load shedding immediately to cap daily DoD below ${forecast.optimizedDailyDodPct}%.`;
  }
  if (forecast.maintenanceStatus === 'PLAN_SERVICE') {
    return `Maintain solar pre-cooling load shift to preserve +${forecast.lifeExtensionMonths} months of pack life (service projected ${forecast.optimizedMaintenanceDateLabel}); inspect inverter cooling airflow during ${forecast.ambientTempC} deg C heatwaves.`;
  }
  return `Pack SOH stays above ${forecast.maintenanceThresholdSohPct}% through ${forecast.optimizedMaintenanceDateLabel}; perform routine 6-month BMS firmware and busbar health checks.`;
}

/**
 * Extracts concise, PDF-safe ASCII key bullet points from a raw Google Search
 * grounded advisory text block, stripping Markdown syntax and deduplicating
 * overlapping items.
 *
 * @param summaryText - Raw advisory markdown or paragraph response from Gemini.
 * @param maxPoints - Maximum number of bullet points to return (default 5).
 * @returns Array of clean ASCII bullet point strings.
 */
export function extractAdvisoryKeyPoints(summaryText: string, maxPoints = 5): string[] {
  const cleanedRaw = summaryText
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+.*$/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();

  if (!cleanedRaw) {
    return [];
  }

  const rawLines = cleanedRaw
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
    .filter((line) => line.length > 0);

  // If the advisory came back as 1-2 dense paragraphs, split into sentences
  const candidates =
    rawLines.length >= 2
      ? rawLines
      : cleanedRaw
          .split(/(?<=[.!?])\s+/)
          .map((sentence) => sentence.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
          .filter((sentence) => sentence.length > 0);

  const keyPoints: string[] = [];
  const seen = new Set<string>();

  for (const candidate of candidates) {
    const ascii = toPdfSafeAscii(candidate)
      .replace(/^[:\-|]+\s*/, '')
      .trim();

    // Ignore short bare heading/title lines (e.g. "Operational Briefing: ...")
    const alphaCount = (ascii.match(/[A-Za-z0-9]/g) ?? []).length;
    const wordCount = ascii.split(/\s+/).filter(Boolean).length;
    if (ascii.length < 18 || alphaCount < 10) {
      continue;
    }
    if (wordCount < 9 && !/[.!?]$/.test(ascii) && candidates.length > 2) {
      continue;
    }

    const dedupeKey = ascii.toLowerCase();
    if (seen.has(dedupeKey)) {
      continue;
    }
    seen.add(dedupeKey);

    let clipped = ascii;
    if (ascii.length > 340) {
      const cut = ascii.slice(0, 337);
      const lastSpace = cut.lastIndexOf(' ');
      clipped = `${(lastSpace > 240 ? cut.slice(0, lastSpace) : cut).trimEnd()}...`;
    }
    keyPoints.push(clipped);
    if (keyPoints.length >= maxPoints) {
      break;
    }
  }

  return keyPoints;
}

/**
 * Formats a grounding citation URI into a clean print-friendly reference,
 * omitting verbose opaque Google Vertex redirect tokens while keeping direct
 * public URLs concise.
 *
 * @param uri - Raw source URI from grounding metadata.
 * @returns Concise printable URI string or empty string for opaque redirect tokens.
 */
function formatPrintableSourceUri(uri: string): string {
  const safe = toPdfSafeAscii(uri);
  if (!safe) return '';
  if (safe.includes('vertexaisearch.cloud.google.com/grounding-api-redirect/')) {
    return '';
  }
  return safe.length > 72 ? `${safe.slice(0, 69)}...` : safe;
}

/**
 * Builds the structured battery health degradation summary and 36-month curve
 * coordinates included in the offline FPO PDF report.
 *
 * @param forecast - Computed BatteryDegradationForecast.
 * @returns ReportBatteryHealthSummary ready for KPI cards and vector plotting.
 */
function buildBatteryHealthSummary(
  forecast: BatteryDegradationForecast
): ReportBatteryHealthSummary {
  const maintenanceStatusLabel = formatBatteryMaintenanceStatusLabel(forecast.maintenanceStatus);
  const recommendedServiceAction = getRecommendedBatteryServiceAction(forecast);

  const metrics: ReportKeyValueRow[] = [
    {
      label: 'Unshifted Maintenance Due',
      value: `${forecast.baselineMaintenanceDateLabel} (~${forecast.baselineMonthsToMaintenance} months to ${forecast.maintenanceThresholdSohPct}% SOH)`,
    },
    {
      label: 'Load-Shifted Maintenance Due',
      value: `${forecast.optimizedMaintenanceDateLabel} (~${forecast.optimizedMonthsToMaintenance} months | +${forecast.lifeExtensionMonths} mo life extension)`,
    },
    {
      label: 'Monthly SOH Capacity Fade',
      value: `${forecast.baselineMonthlyFadePct.toFixed(2)}%/mo unshifted -> ${forecast.optimizedMonthlyFadePct.toFixed(2)}%/mo load-shifted`,
    },
    {
      label: 'Daily Discharge & Thermal Stress',
      value: `DoD ${forecast.baselineDailyDodPct}% -> ${forecast.optimizedDailyDodPct}% | ${forecast.baselineDailyEfc.toFixed(2)} -> ${forecast.optimizedDailyEfc.toFixed(2)} EFC/day | ${forecast.thermalStressMultiplier.toFixed(2)}x thermal factor (${forecast.ambientTempC.toFixed(1)} C)`,
    },
  ];

  return {
    maintenanceStatus: forecast.maintenanceStatus,
    maintenanceStatusLabel,
    recommendedServiceAction,
    startingSohPct: forecast.startingSohPct,
    maintenanceThresholdSohPct: forecast.maintenanceThresholdSohPct,
    horizonMonths: forecast.horizonMonths,
    ambientTempC: forecast.ambientTempC,
    thermalStressMultiplier: forecast.thermalStressMultiplier,
    baselineDailyDodPct: forecast.baselineDailyDodPct,
    optimizedDailyDodPct: forecast.optimizedDailyDodPct,
    baselineDailyEfc: forecast.baselineDailyEfc,
    optimizedDailyEfc: forecast.optimizedDailyEfc,
    baselineMonthlyFadePct: forecast.baselineMonthlyFadePct,
    optimizedMonthlyFadePct: forecast.optimizedMonthlyFadePct,
    baselineMonthsToMaintenance: forecast.baselineMonthsToMaintenance,
    optimizedMonthsToMaintenance: forecast.optimizedMonthsToMaintenance,
    lifeExtensionMonths: forecast.lifeExtensionMonths,
    baselineMaintenanceDateLabel: toPdfSafeAscii(forecast.baselineMaintenanceDateLabel),
    optimizedMaintenanceDateLabel: toPdfSafeAscii(forecast.optimizedMaintenanceDateLabel),
    monthlyPoints: forecast.monthlyCurve.map((pt) => ({
      month: pt.month,
      label: toPdfSafeAscii(pt.label),
      baselineSohPct: pt.baselineSohPct,
      optimizedSohPct: pt.optimizedSohPct,
    })),
    metrics,
  };
}

/**
 * Builds the structured grounded advisory key points summary for the PDF,
 * handling English advisories, non-ASCII regional script advisories, and
 * offline snapshots where live search grounding has not yet been fetched.
 *
 * @param groundedAdvisory - Optional live Google Search grounded advisory.
 * @param telemetry - Active telemetry snapshot (for offline fallback metadata).
 * @param cropNameEn - English commodity label.
 * @returns ReportGroundedAdvisorySummary ready for PDF bullet rendering.
 */
function buildGroundedAdvisorySummary(
  groundedAdvisory: GroundedAdvisoryResult | null | undefined,
  telemetry: TelemetrySnapshot,
  cropNameEn: string
): ReportGroundedAdvisorySummary {
  const safeDistrict = toPdfSafeAscii(groundedAdvisory?.district || telemetry.district);
  const safeCrop = toPdfSafeAscii(groundedAdvisory?.cropName || cropNameEn);

  if (!groundedAdvisory) {
    return {
      available: false,
      district: safeDistrict,
      cropName: safeCrop,
      modelUsed: APP_CONFIG.models.searchGrounding,
      generatedAtDisplay: 'Not fetched in this session',
      sourcesCount: 0,
      keyPoints: [
        `No live Google Search grounded advisory was fetched before exporting this offline snapshot for ${safeDistrict} (${safeCrop}).`,
        'Before feeder outage shifts begin, click "Fetch Live Advisory" in the Command Center to embed verified APMC mandi wholesale rates, IMD heatwave alerts, and local DISCOM notices.',
      ],
      topSources: [],
      searchQueries: [],
    };
  }

  const parsedPoints = extractAdvisoryKeyPoints(groundedAdvisory.summaryText, 5);
  const topSources = groundedAdvisory.sources.slice(0, 6).map((source) => ({
    title: toPdfSafeAscii(source.title, 'Verified Web Source'),
    uri: formatPrintableSourceUri(source.uri),
  }));
  const searchQueries = (groundedAdvisory.searchQueries ?? [])
    .slice(0, 3)
    .map((q) => toPdfSafeAscii(q))
    .filter((q) => q.length > 0);

  let nonAsciiNotice: string | undefined;
  let keyPoints = parsedPoints;

  if (keyPoints.length === 0) {
    nonAsciiNotice =
      'Live advisory was fetched in a regional Indian script (Devanagari/Kannada). Built-in PDF Helvetica renders ASCII summaries below; view the full native script inside the Command Center or re-fetch in English for verbatim PDF bullets.';
    keyPoints = [
      `Live Google Search grounded advisory captured for ${safeDistrict} (${safeCrop}) using ${groundedAdvisory.modelUsed} with ${groundedAdvisory.sources.length} verified web citation(s).`,
      ...(topSources.length > 0
        ? [
            `Primary web references verified: ${topSources
              .slice(0, 3)
              .map((s) => s.title)
              .join(' | ')}.`,
          ]
        : []),
      ...(searchQueries.length > 0
        ? [`Grounded search queries executed: ${searchQueries.join(' ; ')}.`]
        : []),
    ];
  }

  const formattedTimestamp = (() => {
    const parsed = new Date(groundedAdvisory.timestamp);
    if (Number.isNaN(parsed.getTime())) {
      return toPdfSafeAscii(groundedAdvisory.timestamp, 'Current session');
    }
    return parsed.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  })();

  return {
    available: true,
    district: safeDistrict,
    cropName: safeCrop,
    modelUsed: toPdfSafeAscii(groundedAdvisory.modelUsed, APP_CONFIG.models.searchGrounding),
    generatedAtDisplay: formattedTimestamp,
    sourcesCount: groundedAdvisory.sources.length,
    keyPoints,
    topSources,
    searchQueries,
    nonAsciiNotice,
  };
}

/**
 * Builds the crop harvest shelf-life extension summary combining deterministic
 * horticulture parameters with genuine live Gemini AI suggestions (never
 * inventing synthetic AI text when the live Gemini call was unavailable).
 *
 * @param params - Live telemetry, thermal/solar models, and optional live Gemini advisory.
 * @returns ReportShelfLifeExtensionSummary ready for PDF rendering.
 */
function buildShelfLifeExtensionSummary(params: {
  telemetry: TelemetrySnapshot;
  thermal: ThermalDecayResult;
  tariffSolar: TariffSolarWindowResult;
  shelfLifeAiAdvisory?: ShelfLifeAiAdvisoryResult | null;
  shelfLifeAiError?: string;
}): ReportShelfLifeExtensionSummary {
  const { telemetry, thermal, tariffSolar, shelfLifeAiAdvisory, shelfLifeAiError } = params;
  const plan = computeCropShelfLifeParameters({ telemetry, thermal, tariffSolar });

  const parameterRows: CropShelfLifeParameterRow[] = plan.parameterRows.map((row) => ({
    parameter: toPdfSafeAscii(row.parameter),
    currentBaseline: toPdfSafeAscii(row.currentBaseline),
    suggestedTarget: toPdfSafeAscii(row.suggestedTarget),
    shelfLifeImpact: toPdfSafeAscii(row.shelfLifeImpact),
  }));

  if (shelfLifeAiAdvisory && shelfLifeAiAdvisory.suggestions.length > 0) {
    const parsedTs = new Date(shelfLifeAiAdvisory.timestamp);
    const aiGeneratedAtDisplay = Number.isNaN(parsedTs.getTime())
      ? toPdfSafeAscii(shelfLifeAiAdvisory.timestamp, 'Current session')
      : parsedTs.toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        });

    return {
      cropName: toPdfSafeAscii(plan.cropNameEn),
      safePreCoolTargetC: plan.safePreCoolTargetC,
      chillingInjuryFloorC: plan.chillingInjuryFloorC,
      targetHumidityPctRange: toPdfSafeAscii(plan.targetHumidityPctRange),
      ethyleneSensitivity: plan.ethyleneSensitivity,
      baselineHoursToSpoilage: plan.baselineHoursToSpoilage,
      preCooledHoursToSpoilage: plan.preCooledHoursToSpoilage,
      holdoverExtensionHours: plan.holdoverExtensionHours,
      spoilagePreventedKg: plan.spoilagePreventedKg,
      cropValueProtectedInr: plan.cropValueProtectedInr,
      parameterRows,
      aiAdvisoryAvailable: true,
      aiModelUsed: toPdfSafeAscii(shelfLifeAiAdvisory.modelUsed, APP_CONFIG.models.shelfLifeReport),
      aiDurationMs: shelfLifeAiAdvisory.durationMs,
      aiGeneratedAtDisplay,
      aiExecutiveGuidance: toPdfSafeAscii(shelfLifeAiAdvisory.executiveGuidance),
      aiChillingWarning: toPdfSafeAscii(shelfLifeAiAdvisory.chillingAndCondensationWarning),
      aiSuggestions: shelfLifeAiAdvisory.suggestions.map((item) => ({
        priority: toPdfSafeAscii(item.priority, 'HIGH'),
        category: toPdfSafeAscii(item.category.replace('_', ' '), 'TEMPERATURE'),
        title: toPdfSafeAscii(item.title),
        parameterAdjustment: toPdfSafeAscii(item.parameterAdjustment),
        rationale: toPdfSafeAscii(item.rationale),
        expectedShelfLifeImpact: toPdfSafeAscii(item.expectedShelfLifeImpact),
      })),
    };
  }

  return {
    cropName: toPdfSafeAscii(plan.cropNameEn),
    safePreCoolTargetC: plan.safePreCoolTargetC,
    chillingInjuryFloorC: plan.chillingInjuryFloorC,
    targetHumidityPctRange: toPdfSafeAscii(plan.targetHumidityPctRange),
    ethyleneSensitivity: plan.ethyleneSensitivity,
    baselineHoursToSpoilage: plan.baselineHoursToSpoilage,
    preCooledHoursToSpoilage: plan.preCooledHoursToSpoilage,
    holdoverExtensionHours: plan.holdoverExtensionHours,
    spoilagePreventedKg: plan.spoilagePreventedKg,
    cropValueProtectedInr: plan.cropValueProtectedInr,
    parameterRows,
    aiAdvisoryAvailable: false,
    aiModelUsed: APP_CONFIG.models.shelfLifeReport,
    aiDurationMs: 0,
    aiGeneratedAtDisplay: 'Unavailable',
    aiExecutiveGuidance: '',
    aiChillingWarning: '',
    aiSuggestions: [],
    aiUnavailableReason: toPdfSafeAscii(
      shelfLifeAiError ||
        'Live Gemini AI shelf-life suggestions were not fetched before exporting this offline PDF. Re-run Download Report with server connectivity to embed genuine AI recommendations.'
    ),
  };
}

/**
 * Builds the complete, deterministic offline FPO snapshot data model used by
 * the jsPDF generator.
 *
 * @param input - Current Command Center state objects.
 * @returns Fully structured FpoReportSnapshot ready for PDF rendering.
 */
export function buildFpoReportSnapshot(input: BuildFpoReportInput): FpoReportSnapshot {
  const {
    telemetry,
    thermal,
    tariffSolar,
    loadSchedule,
    batteryDegradation,
    decisionGate,
    approvalState,
    agentResult,
    groundedAdvisory,
    shelfLifeAiAdvisory,
    shelfLifeAiError,
    language,
    now = new Date(),
  } = input;

  logFunctionCall('buildFpoReportSnapshot', {
    fpoName: telemetry.fpoName,
    hasBatteryDegradation: Boolean(batteryDegradation),
    hasDecisionGate: Boolean(decisionGate),
    hasAgentResult: Boolean(agentResult),
    hasGroundedAdvisory: Boolean(groundedAdvisory),
    hasShelfLifeAiAdvisory: Boolean(shelfLifeAiAdvisory),
    approvalStatus: approvalState.status,
  });

  const crop = APP_CONFIG.crops[telemetry.cropType];
  const langConfig = APP_CONFIG.languages[language];
  const activeSchedule = agentResult?.loadScheduleResult ?? loadSchedule;
  const outageEndHour = (telemetry.outageStartHour + telemetry.outageDurationHours) % 24;

  const resolvedDegradation: BatteryDegradationForecast =
    batteryDegradation ??
    computeBatteryDegradationForecast({
      hourlyProfile: tariffSolar.hourlyProfile,
      ambientTempC: telemetry.ambientTempC,
      batteryCapacityKwh: telemetry.batteryCapacityKwh,
      referenceDate: now,
    });

  const telemetryRows: ReportKeyValueRow[] = [
    { label: 'Active FPO Site', value: toPdfSafeAscii(telemetry.fpoName) },
    { label: 'District / Region', value: toPdfSafeAscii(telemetry.district) },
    { label: 'Stored Commodity', value: `${crop.nameEn} (${telemetry.tonnageMt.toFixed(1)} MT)` },
    {
      label: 'Cold-Room / Ambient Temp',
      value: `${telemetry.coldRoomTempC.toFixed(1)} C (Opt ${crop.optimalTempC} C / Crit ${crop.criticalTempC} C) | Ambient ${telemetry.ambientTempC.toFixed(1)} C`,
    },
    {
      label: 'Battery State of Charge',
      value: `${telemetry.batterySocPct}% of ${telemetry.batteryCapacityKwh} kWh bank`,
    },
    {
      label: 'Solar PV Output / Rating',
      value: `${telemetry.solarGenerationKw.toFixed(1)} kW live / ${telemetry.solarCapacityKw.toFixed(1)} kW peak`,
    },
    {
      label: 'DISCOM Outage Window',
      value: `${formatHour(telemetry.outageStartHour)} - ${formatHour(outageEndHour)} (${telemetry.outageDurationHours} hrs)`,
    },
    {
      label: 'Pre-Cool Window & Target',
      value: `${formatHour(tariffSolar.recommendedPreCoolStartHour)} - ${formatHour(tariffSolar.recommendedPreCoolEndHour)} -> ${thermal.recommendedPreCoolTargetC.toFixed(1)} C`,
    },
    {
      label: 'Community Deferrable Loads',
      value: `Irrigation Pump ${telemetry.irrigationPumpKw.toFixed(1)} kW | Grain Mill ${telemetry.grainMillKw.toFixed(1)} kW`,
    },
    {
      label: 'Diesel Fuel Benchmark',
      value: `INR ${telemetry.dieselCostPerLiterInr}/L | Local Clock ${formatHour(telemetry.currentHour)}`,
    },
  ];

  const impactRows: ReportKeyValueRow[] = [
    {
      label: 'Thermal Holdover Extension',
      value: `+${thermal.holdoverExtensionHours.toFixed(1)} hrs (${thermal.baselineHoursToSpoilage.toFixed(1)}h -> ${thermal.preCooledHoursToSpoilage.toFixed(1)}h)`,
    },
    {
      label: 'Post-Harvest Spoilage Prevented',
      value: `${thermal.spoilagePreventedKg.toLocaleString('en-IN')} kg (INR ${thermal.cropValueProtectedInr.toLocaleString('en-IN')})`,
    },
    {
      label: 'Battery Reserve Protection',
      value: `Min SOC ${tariffSolar.minBatterySocBaselinePct}% -> ${tariffSolar.minBatterySocOptimizedPct}% (${tariffSolar.brownoutPrevented ? 'Brownout Prevented' : 'Reserve Tight'})`,
    },
    {
      label: 'Diesel & Tariff Savings',
      value: `${tariffSolar.dieselLitersSaved.toFixed(1)} L diesel saved (${tariffSolar.dieselReductionPct}%) | INR ${(tariffSolar.dieselCostSavedInr + tariffSolar.tariffCostSavedInr).toLocaleString('en-IN')} total`,
    },
  ];

  const batteryHealthSummary = buildBatteryHealthSummary(resolvedDegradation);

  const approvalStatusLabel = approvalState.status.replace('_', ' ');
  const decisionGateSummary = decisionGate
    ? {
        evaluated: true,
        modelUsed: decisionGate.modelUsed,
        latencyLabel: `${decisionGate.durationMs} ms | ${decisionGate.outputTokens} output tokens`,
        approvalStatusLabel,
        approvalNote:
          approvalState.status === 'APPROVED'
            ? `Approved by FPO manager at ${approvalState.updatedAt ?? 'session'}. Community load-shedding relays cleared for dispatch.`
            : approvalState.status === 'HELD'
              ? `Held for manual review at ${approvalState.updatedAt ?? 'session'}. Deferrable loads remain locked.`
              : toPdfSafeAscii(
                  decisionGate.requiresHumanApproval.reasons[0] ||
                    'Awaiting explicit FPO operator sign-off prior to relay switching.'
                ),
        metrics: [
          {
            label: 'Immediate Pre-Cool (noul)',
            value: `${(decisionGate.requiresImmediatePreCool.probability * 100).toFixed(1)}% (${decisionGate.requiresImmediatePreCool.triggered ? 'TRIGGERED' : 'STANDBY'}, conf ${(decisionGate.requiresImmediatePreCool.confidence * 100).toFixed(0)}%)`,
          },
          {
            label: 'Calibrated Route (choice)',
            value: `${formatDecisionRouteLabel(decisionGate.dispatchRoute.choice)} (conf ${(decisionGate.dispatchRoute.confidence * 100).toFixed(0)}%)`,
          },
          {
            label: 'Spoilage & Grid Risk (score)',
            value: `${decisionGate.spoilageBrownoutRisk.score.toFixed(2)} / ${decisionGate.spoilageBrownoutRisk.maxScore}.00 (${decisionGate.spoilageBrownoutRisk.normalizedPct}% - ${decisionGate.spoilageBrownoutRisk.topLevelLabel})`,
          },
          {
            label: 'Human Operator Sign-Off (noul)',
            value: `${decisionGate.requiresHumanApproval.triggered ? 'REQUIRED' : 'AUTO-SAFE'} (P=${(decisionGate.requiresHumanApproval.probability * 100).toFixed(1)}%) | Status: ${approvalStatusLabel}`,
          },
        ],
      }
    : {
        evaluated: false,
        modelUsed: APP_CONFIG.models.decisionsGate,
        latencyLabel: 'Live gate not yet executed in this session',
        approvalStatusLabel,
        approvalNote:
          'Deterministic engineering thresholds active. Run Calibrated Decision Gate in Command Center before live relay switching.',
        metrics: [
          {
            label: 'Deterministic Risk Band',
            value: `${thermal.riskSeverity} (Spoilage risk ${thermal.baselineSpoilageLossPct.toFixed(1)}% -> ${thermal.preCooledSpoilageLossPct.toFixed(1)}%)`,
          },
          {
            label: 'Recommended Action Mode',
            value: activeSchedule.gridStable
              ? 'Predictive Pre-Cool + Defer Heavy Community Loads'
              : 'Manual Inspection + Standby Diesel Check',
          },
          {
            label: 'Operator Sign-Off Status',
            value: approvalStatusLabel,
          },
        ],
      };

  const loadRows: ReportLoadRow[] = activeSchedule.loadDecisions.map((slot) => ({
    loadName: toPdfSafeAscii(slot.loadName),
    ratedKw: `${slot.ratedKw.toFixed(1)} kW`,
    action: slot.action.replace('_', ' '),
    priority: slot.priority,
    timeWindow: toPdfSafeAscii(slot.timeWindow),
    rationale: toPdfSafeAscii(slot.rationale),
  }));

  const dispatchCards: ReportDispatchSummaryRow[] = (agentResult?.dispatchCards ?? []).map(
    (card) => ({
      stepNumber: card.stepNumber,
      priority: card.priority,
      timeWindow: toPdfSafeAscii(card.timeWindow),
      kwImpact: toPdfSafeAscii(card.kwImpact),
      title: toPdfSafeAscii(card.titleEn),
      instruction: toPdfSafeAscii(card.instructionEn),
    })
  );

  const shelfLifeExtensionSummary = buildShelfLifeExtensionSummary({
    telemetry,
    thermal,
    tariffSolar,
    shelfLifeAiAdvisory,
    shelfLifeAiError,
  });

  const groundedAdvisorySummary = buildGroundedAdvisorySummary(
    groundedAdvisory,
    telemetry,
    crop.nameEn
  );

  return {
    filename: formatReportFilename(telemetry.fpoName, now),
    generatedAtIso: now.toISOString(),
    generatedAtDisplay: now.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
    fpoName: toPdfSafeAscii(telemetry.fpoName),
    district: toPdfSafeAscii(telemetry.district),
    languageLabel: `${langConfig.englishName} (${language.toUpperCase()})`,
    riskSeverity: agentResult?.riskSeverity ?? thermal.riskSeverity,
    telemetryRows,
    impactRows,
    shelfLifeExtensionSummary,
    batteryHealthSummary,
    decisionGateSummary,
    loadScheduleSummary: {
      availableCapacityKw: activeSchedule.availableCapacityDuringOutageKw,
      baselineDemandKw: activeSchedule.baselineDemandKw,
      optimizedDemandKw: activeSchedule.optimizedDemandKw,
      headroomMarginKw: activeSchedule.headroomMarginKw,
      gridStableLabel: activeSchedule.gridStable ? 'GRID STABLE' : 'OVERLOAD WARNING',
      rows: loadRows,
    },
    dispatchSummary: {
      hasAgentPlan: Boolean(agentResult),
      headline: agentResult
        ? toPdfSafeAscii(agentResult.headlineEn)
        : 'Deterministic Pre-Cooling & Load Schedule Snapshot',
      executiveSummary: agentResult
        ? toPdfSafeAscii(agentResult.executiveSummaryEn)
        : `Pre-cool ${crop.nameEn} chamber to ${thermal.recommendedPreCoolTargetC.toFixed(1)} C during ${formatHour(tariffSolar.recommendedPreCoolStartHour)}-${formatHour(tariffSolar.recommendedPreCoolEndHour)} solar surplus and defer community irrigation/mill loads during the ${telemetry.outageDurationHours}-hour feeder cut.`,
      cards: dispatchCards,
    },
    groundedAdvisorySummary,
  };
}
