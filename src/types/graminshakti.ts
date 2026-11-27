/**
 * ============================================================================
 * FEATURE: GraminShakti AI Domain Type Definitions
 * ============================================================================
 * This file defines the strict TypeScript data contracts shared across the
 * backend simulation tools, Gemini API orchestration services, Express routes,
 * and React operator dashboard components.
 *
 * Use Cases:
 * 1. Representing live rural micro-grid and cold-storage telemetry snapshots.
 * 2. Structuring multimodal vision extraction payloads from meter displays and
 *    mandi crate receipts.
 * 3. Typing deterministic thermal-decay spoilage curves, 24-hour solar/SOC
 *    projections, and load-shedding power budgets returned to Gemini tool calls.
 * 4. Capturing inspectable Gemini API reasoning traces for live expert judging.
 * 5. Representing vernacular dispatch cards and WAV audio briefings.
 * ============================================================================
 */

export type SupportedLanguage = 'en' | 'hi' | 'kn' | 'mr';

export type CropId =
  | 'tomato'
  | 'banana'
  | 'grapes'
  | 'okra'
  | 'onion'
  | 'green_chilli';

export type WorkspaceTab =
  | 'command'
  | 'guide'
  | 'map'
  | 'twin3d'
  | 'intake';

export type RiskSeverity = 'NOMINAL' | 'WATCH' | 'CRITICAL';

export type LoadPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'DEFER';

export type LoadActionType =
  | 'PRE_COOL'
  | 'DEFER_LOAD'
  | 'BATTERY_RESERVE'
  | 'DIESEL_HOLD'
  | 'MANDI_ALERT';

export interface TelemetrySnapshot {
  fpoName: string;
  district: string;
  batterySocPct: number;
  batteryCapacityKwh: number;
  solarCapacityKw: number;
  solarGenerationKw: number;
  coldRoomTempC: number;
  ambientTempC: number;
  cropType: CropId;
  tonnageMt: number;
  outageStartHour: number;
  outageDurationHours: number;
  irrigationPumpKw: number;
  grainMillKw: number;
  dieselCostPerLiterInr: number;
  currentHour: number;
  operatorNotes: string;
}

export interface ExtractedTelemetryResult {
  extracted: Partial<TelemetrySnapshot>;
  detectedLanguage: string;
  confidencePct: number;
  sourceSummary: string;
  rawModelText: string;
  modelUsed: string;
  durationMs: number;
}

export interface HourlyThermalPoint {
  hour: number;
  label: string;
  ambientTempC: number;
  baselineRoomTempC: number;
  preCooledRoomTempC: number;
  baselineSpoilagePct: number;
  preCooledSpoilagePct: number;
  isOutage: boolean;
  isPreCoolWindow: boolean;
}

export interface ThermalDecayResult {
  cropId: CropId;
  cropName: string;
  optimalTempC: number;
  criticalTempC: number;
  recommendedPreCoolTargetC: number;
  baselineHoursToSpoilage: number;
  preCooledHoursToSpoilage: number;
  holdoverExtensionHours: number;
  baselineSpoilageLossPct: number;
  preCooledSpoilageLossPct: number;
  spoilagePreventedKg: number;
  cropValueProtectedInr: number;
  riskSeverity: RiskSeverity;
  hourlyCurve: HourlyThermalPoint[];
}

export interface HourlyEnergyPoint {
  hour: number;
  label: string;
  solarKw: number;
  tariffInrPerKwh: number;
  tariffTier: 'OFF_PEAK' | 'STANDARD' | 'PEAK';
  baselineSocPct: number;
  optimizedSocPct: number;
  gridAvailable: boolean;
  dieselKwNeededBaseline: number;
  dieselKwNeededOptimized: number;
}

export interface TariffSolarWindowResult {
  recommendedPreCoolStartHour: number;
  recommendedPreCoolEndHour: number;
  peakTariffAvoidedHours: number;
  minBatterySocBaselinePct: number;
  minBatterySocOptimizedPct: number;
  brownoutPrevented: boolean;
  dieselLitersSaved: number;
  dieselCostSavedInr: number;
  dieselReductionPct: number;
  tariffCostSavedInr: number;
  hourlyProfile: HourlyEnergyPoint[];
}

export type BatteryMaintenanceStatus = 'OPTIMAL' | 'PLAN_SERVICE' | 'SERVICE_SOON';

export type DischargeWarningSeverity = 'CRITICAL' | 'WARNING';

export interface BatteryDischargeWarning {
  id: string;
  code:
    | 'RESERVE_FLOOR_BREACH'
    | 'EXCESSIVE_DOD'
    | 'SUSTAINED_DEEP_CYCLING'
    | 'HIGH_CYCLE_RATE'
    | 'THERMAL_DISCHARGE_STRESS'
    | 'IMMINENT_SOH_FLOOR';
  severity: DischargeWarningSeverity;
  title: string;
  measuredValue: string;
  thresholdLabel: string;
  mitigationHint: string;
}

export interface BatteryDegradationPoint {
  month: number;
  label: string;
  baselineSohPct: number;
  optimizedSohPct: number;
  cumulativeBaselineCycles: number;
  cumulativeOptimizedCycles: number;
}

export interface BatteryDegradationForecast {
  startingSohPct: number;
  maintenanceThresholdSohPct: number;
  horizonMonths: number;
  ambientTempC: number;
  thermalStressMultiplier: number;
  baselineMinSocPct: number;
  optimizedMinSocPct: number;
  baselineDeepDischargeHours: number;
  optimizedDeepDischargeHours: number;
  baselineDailyDodPct: number;
  optimizedDailyDodPct: number;
  baselineDailyEfc: number;
  optimizedDailyEfc: number;
  baselineMonthlyFadePct: number;
  optimizedMonthlyFadePct: number;
  baselineMonthsToMaintenance: number;
  optimizedMonthsToMaintenance: number;
  baselineDaysToMaintenance: number;
  optimizedDaysToMaintenance: number;
  lifeExtensionMonths: number;
  baselineMaintenanceDateLabel: string;
  optimizedMaintenanceDateLabel: string;
  maintenanceStatus: BatteryMaintenanceStatus;
  maintenanceDueWithin30Days: boolean;
  maintenanceDueWithin15Days: boolean;
  dischargeThresholdWarnings: BatteryDischargeWarning[];
  hourlyWearIndexBaseline: number[];
  hourlyWearIndexOptimized: number[];
  monthlyCurve: BatteryDegradationPoint[];
}

export type MaintenanceAlertUrgencyTier = 'CRITICAL_7D' | 'URGENT_15D' | 'CLEAR';

export type TechnicianTimeSlot =
  | '09:00-12:00'
  | '13:00-16:00'
  | '16:00-18:30';

export interface RegionalTechnicianTeam {
  id: string;
  name: string;
  hubDistrict: string;
  coverageStates: string[];
  certifications: string;
  responseSlaHours: number;
  dispatchPhone: string;
}

export interface CommandCenterMaintenanceAlert {
  isTriggered: boolean;
  urgencyTier: MaintenanceAlertUrgencyTier;
  daysToMaintenance: number;
  thresholdDays: number;
  recommendedByDateIso: string;
  recommendedByDateLabel: string;
  primaryTriggerSummary: string;
  topBreachCount: number;
  scheduleAnchorHref: string;
  mailtoDispatchHref: string;
}

export interface TechnicianVisitDraft {
  teamId: string;
  preferredDateIso: string;
  timeSlot: TechnicianTimeSlot;
  contactName: string;
  contactPhone: string;
  siteNotes: string;
}

export interface ScheduledTechnicianVisit {
  ticketId: string;
  fpoName: string;
  district: string;
  teamId: string;
  teamName: string;
  preferredDateIso: string;
  timeSlot: TechnicianTimeSlot;
  contactName: string;
  contactPhone: string;
  siteNotes: string;
  predictedDaysAtBooking: number;
  breachedThresholds: string[];
  bookedAtIso: string;
  mailtoDispatchHref: string;
}

export interface LoadSlotDecision {
  loadName: string;
  ratedKw: number;
  action: 'RUN_BOOST' | 'MAINTAIN' | 'DEFER' | 'SHED';
  timeWindow: string;
  priority: LoadPriority;
  rationale: string;
}

export interface LoadScheduleResult {
  availableCapacityDuringOutageKw: number;
  baselineDemandKw: number;
  optimizedDemandKw: number;
  headroomMarginKw: number;
  gridStable: boolean;
  loadDecisions: LoadSlotDecision[];
}

export type SavingsProjectionHorizon = 'daily' | 'monthly' | 'annual';

export interface FpoSavingsComparisonRow {
  id: string;
  metricLabel: string;
  assumptionDetail: string;
  dieselBaselineDisplay: string;
  solarOptimizedDisplay: string;
  savingsDisplay: string;
  reductionPct: number | null;
  isFinancialCost: boolean;
}

export interface FpoSavingsComparisonSummary {
  horizon: SavingsProjectionHorizon;
  horizonLabel: string;
  energyMultiplierDays: number;
  harvestEventMultiplier: number;
  dieselLitersBaseline: number;
  dieselLitersOptimized: number;
  dieselLitersSaved: number;
  dieselReductionPct: number;
  co2BaselineKg: number;
  co2OptimizedKg: number;
  co2AvoidedKg: number;
  totalBaselineCostInr: number;
  totalOptimizedCostInr: number;
  totalNetSavingsInr: number;
  totalCostReductionPct: number;
  energyOnlyBaselineCostInr: number;
  energyOnlyOptimizedCostInr: number;
  energyOnlySavingsInr: number;
  rows: FpoSavingsComparisonRow[];
}

export interface DispatchActionCard {
  id: string;
  stepNumber: number;
  actionType: LoadActionType;
  priority: LoadPriority;
  timeWindow: string;
  kwImpact: string;
  titleEn: string;
  titleVernacular: string;
  instructionEn: string;
  instructionVernacular: string;
  expectedOutcome: string;
}

export type DecisionRouteKey =
  | 'normal_solar_schedule'
  | 'predictive_precool_only'
  | 'load_shed_and_precool'
  | 'emergency_diesel_hold'
  | 'other';

export interface DecisionGateResult {
  modelUsed: string;
  durationMs: number;
  outputTokens: number;
  requiresImmediatePreCool: {
    probability: number;
    confidence: number;
    triggered: boolean;
  };
  requiresHumanApproval: {
    probability: number;
    confidence: number;
    triggered: boolean;
    reasons: string[];
  };
  dispatchRoute: {
    choice: DecisionRouteKey;
    confidence: number;
    probabilities: Record<string, number>;
    escalatedToHuman: boolean;
  };
  spoilageBrownoutRisk: {
    score: number;
    maxScore: number;
    normalizedPct: number;
    confidence: number;
    topLevelLabel: string;
    probabilities: Record<string, number>;
    legend: Record<string, string>;
  };
}

export type OperatorApprovalStatus = 'PENDING_REVIEW' | 'APPROVED' | 'HELD';

export interface OperatorApprovalState {
  status: OperatorApprovalStatus;
  updatedAt?: string;
  operatorNote?: string;
}

export interface ReasoningTraceStep {
  id: string;
  stepIndex: number;
  timestamp: string;
  stage:
    | 'DECISION_GATE'
    | 'VISION_EXTRACTION'
    | 'TRIAGE'
    | 'AGENT_REASONING'
    | 'TOOL_CALL'
    | 'TOOL_RESULT'
    | 'FINAL_DISPATCH'
    | 'AUDIO_TTS'
    | 'SEARCH_GROUNDING'
    | 'CHAT_ADVISOR'
    | 'SHELF_LIFE_ADVISORY';
  title: string;
  model?: string;
  toolName?: string;
  durationMs: number;
  inputPayload: unknown;
  outputPayload: unknown;
}

export interface AgentOrchestrationResult {
  runId: string;
  timestamp: string;
  language: SupportedLanguage;
  modelUsed: string;
  totalDurationMs: number;
  riskSeverity: RiskSeverity;
  headlineEn: string;
  headlineVernacular: string;
  executiveSummaryEn: string;
  executiveSummaryVernacular: string;
  audioScriptVernacular: string;
  dispatchCards: DispatchActionCard[];
  thermalResult: ThermalDecayResult;
  tariffSolarResult: TariffSolarWindowResult;
  loadScheduleResult: LoadScheduleResult;
  decisionGate?: DecisionGateResult;
  reasoningTrace: ReasoningTraceStep[];
}

export interface TelemetryTriageResult {
  severity: RiskSeverity;
  recommendedAction: string;
  vernacularAlert: string;
  shouldPreCoolImmediately: boolean;
  modelUsed: string;
  durationMs: number;
}

export interface AudioBriefingResult {
  audioBase64: string;
  mimeType: string;
  language: SupportedLanguage;
  voiceName: string;
  modelUsed: string;
  durationMs: number;
  scriptUsed: string;
}

export interface VoiceTranscriptionResult {
  transcript: string;
  detectedLanguage: string;
  modelUsed: string;
  durationMs: number;
}

export interface FpoScenarioPreset {
  id: string;
  label: string;
  regionTag: string;
  description: string;
  recommendedLanguage: SupportedLanguage;
  telemetry: TelemetrySnapshot;
}

export interface SampleFieldPhotoSpec {
  id: string;
  title: string;
  subtitle: string;
  kind: 'inverter' | 'coldroom' | 'mandi_receipt';
  language: SupportedLanguage;
  captionHint: string;
  readings: {
    fpoName: string;
    batterySocPct: number;
    coldRoomTempC: number;
    ambientTempC: number;
    solarKw: number;
    cropLabel: string;
    tonnageMt: number;
    alertText: string;
  };
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface GroundedAdvisoryResult {
  district: string;
  cropName: string;
  summaryText: string;
  sources: GroundingSource[];
  searchQueries: string[];
  modelUsed: string;
  durationMs: number;
  timestamp: string;
}

export type ChatModelChoice = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export interface ChatTurnMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  modelUsed?: string;
  durationMs?: number;
  sources?: GroundingSource[];
}

export interface ChatApiResponse {
  reply: string;
  modelUsed: string;
  durationMs: number;
  sources: GroundingSource[];
  timestamp: string;
}

export interface FpoGeoCenter {
  lat: number;
  lng: number;
  defaultQuery: string;
}

export interface CropShelfLifeParameterRow {
  parameter: string;
  currentBaseline: string;
  suggestedTarget: string;
  shelfLifeImpact: string;
}

export type ShelfLifeSuggestionCategory =
  | 'TEMPERATURE'
  | 'HUMIDITY'
  | 'ENERGY_SYNC'
  | 'HANDLING'
  | 'MARKET_DISPATCH';

export interface ShelfLifeAiSuggestionItem {
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  category: ShelfLifeSuggestionCategory;
  title: string;
  parameterAdjustment: string;
  rationale: string;
  expectedShelfLifeImpact: string;
}

export interface ShelfLifeAiAdvisoryResult {
  cropName: string;
  district: string;
  executiveGuidance: string;
  chillingAndCondensationWarning: string;
  suggestions: ShelfLifeAiSuggestionItem[];
  modelUsed: string;
  durationMs: number;
  timestamp: string;
}

export type GuideAudienceRole = 'all' | 'operator' | 'manager' | 'customer';

export type GuideImageKey =
  | 'command_center'
  | 'multimodal_intake'
  | 'thermal_microgrid'
  | 'mandi_dispatch';

export type ClipAspectRatio = '16:9' | '9:16';

export interface WalkthroughStepCue {
  stepNumber: number;
  startSec: number;
  endSec: number;
  shortTitle: string;
  caption: string;
  uiTargetHint: string;
  metricHighlight: string;
}

export interface WalkthroughChapter {
  id: string;
  chapterNumber: number;
  title: string;
  audienceLabel: string;
  roles: Exclude<GuideAudienceRole, 'all'>[];
  durationSec: number;
  imageKey: GuideImageKey;
  targetTab: Exclude<WorkspaceTab, 'guide'>;
  targetTabLabel: string;
  summary: string;
  voiceoverScriptEn: string;
  cues: WalkthroughStepCue[];
}

export interface VisualReferenceGuide {
  id: string;
  stepIndex: string;
  title: string;
  subtitle: string;
  roles: Exclude<GuideAudienceRole, 'all'>[];
  audienceSummary: string;
  imageKey: GuideImageKey;
  targetTab: Exclude<WorkspaceTab, 'guide'>;
  ctaLabel: string;
  steps: Array<{
    action: string;
    detail: string;
  }>;
  proTip: string;
}

export interface RoleBestPracticePlaybook {
  role: Exclude<GuideAudienceRole, 'all'>;
  roleTitle: string;
  personaSubtitle: string;
  whenToUse: string;
  checklist: string[];
  outcomeMetric: string;
}

export type LiveVoiceConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'error';

export type LiveVoiceCommandName =
  | 'navigate_workspace_tab'
  | 'select_fpo_preset'
  | 'update_telemetry_parameter'
  | 'set_operator_language'
  | 'run_load_agent'
  | 'run_decision_gate'
  | 'download_fpo_report'
  | 'open_technician_scheduler';

export interface LiveVoiceCommandEvent {
  id: string;
  name: LiveVoiceCommandName;
  args: Record<string, unknown>;
  humanSummary: string;
  timestamp: string;
}

export interface LiveVoiceTranscriptEntry {
  id: string;
  speaker: 'operator' | 'advisor' | 'command';
  text: string;
  timestamp: string;
}

export type RegionalChartViewMode = 'efficiency' | 'hourly' | 'savings';

export interface RegionalSitePerformance {
  siteId: string;
  siteLabel: string;
  shortName: string;
  fpoName: string;
  district: string;
  state: string;
  cropType: CropId;
  tonnageMt: number;
  isActiveSite: boolean;
  energyEfficiencyScorePct: number;
  solarUtilizationPct: number;
  dieselAvoidedPct: number;
  batteryReservePct: number;
  peakLoadShedPct: number;
  solarGenerationKw: number;
  solarCapacityKw: number;
  solarCapacityFactorPct: number;
  batteryCapacityKwh: number;
  dieselLitersSaved: number;
  co2AvoidedKg: number;
  dailyEnergySavingsInr: number;
  dailyTotalSavingsInr: number;
  spoilageValueProtectedInr: number;
  holdoverGainHours: number;
  batteryMonthsToMaintenance: number;
  spoilageRiskLevel: RiskSeverity;
  hourlySolarKw: number[];
  hourlyOptimizedLoadKw: number[];
  hourlyOptimizedSocPct: number[];
}

export interface RegionalHourlyEfficiencyPoint {
  hour: number;
  label: string;
  totalSolarKw: number;
  totalOptimizedLoadKw: number;
  avgBatterySocPct: number;
  renewableSharePct: number;
}

export interface RegionalSiteComparisonDelta {
  siteA: RegionalSitePerformance;
  siteB: RegionalSitePerformance;
  efficiencyDeltaPct: number;
  solarUtilizationDeltaPct: number;
  batteryReserveDeltaPct: number;
  dailySavingsDeltaInr: number;
  dieselSavedDeltaLiters: number;
  holdoverDeltaHours: number;
}

export interface RegionalPerformanceSummary {
  connectedSitesCount: number;
  selectedSitesCount: number;
  targetEfficiencyPct: number;
  allSites: RegionalSitePerformance[];
  selectedSites: RegionalSitePerformance[];
  avgEnergyEfficiencyPct: number;
  avgSolarUtilizationPct: number;
  avgBatteryReservePct: number;
  totalSolarGenerationKw: number;
  totalSolarCapacityKw: number;
  fleetSolarCapacityFactorPct: number;
  totalBatteryCapacityKwh: number;
  totalDailyEnergySavingsInr: number;
  totalDailySavingsInr: number;
  totalSpoilageProtectedInr: number;
  totalDieselSavedLiters: number;
  totalCo2AvoidedKg: number;
  topPerformer: RegionalSitePerformance | null;
  needsAttentionSite: RegionalSitePerformance | null;
  aggregatedHourlySeries: RegionalHourlyEfficiencyPoint[];
}


