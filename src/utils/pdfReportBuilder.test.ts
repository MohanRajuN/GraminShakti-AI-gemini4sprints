/**
 * ============================================================================
 * FEATURE: Unit Tests for Offline FPO PDF Snapshot Report Data Builder
 * ============================================================================
 * Verifies deterministic report assembly, filename slugification, ASCII
 * sanitization for built-in PDF fonts, 36-month battery health degradation
 * summary assembly, grounded advisory key-point extraction (English,
 * regional script fallback, and offline state), decision gate summary
 * formatting, and active load-schedule mapping with `node:test`.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import type { DecisionGateResult, GroundedAdvisoryResult } from '../types/graminshakti';
import { computeBatteryDegradationForecast } from './batteryDegradationModel';
import {
  buildFpoReportSnapshot,
  extractAdvisoryKeyPoints,
  formatReportFilename,
  toPdfSafeAscii,
} from './pdfReportBuilder';
import {
  evaluateTariffAndSolarWindow,
  generateLoadSheddingSchedule,
} from './solarTariffModel';
import { computeThermalDecayAndSpoilage } from './thermalSpoilageModel';

/**
 * Helper constructing baseline deterministic engineering inputs from preset 0.
 */
function createSampleEngineeringState() {
  const preset = APP_CONFIG.fpoPresets[0];
  const telemetry = preset.telemetry;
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
  const thermal = computeThermalDecayAndSpoilage({
    cropType: telemetry.cropType,
    tonnageMt: telemetry.tonnageMt,
    coldRoomTempC: telemetry.coldRoomTempC,
    ambientTempC: telemetry.ambientTempC,
    outageStartHour: telemetry.outageStartHour,
    outageDurationHours: telemetry.outageDurationHours,
    batterySocPct: telemetry.batterySocPct,
    preCoolStartHour: tariffSolar.recommendedPreCoolStartHour,
    preCoolDurationHours: 2,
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
  const batteryDegradation = computeBatteryDegradationForecast({
    hourlyProfile: tariffSolar.hourlyProfile,
    ambientTempC: telemetry.ambientTempC,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
    referenceDate: new Date('2026-11-26T10:30:00Z'),
  });
  return { telemetry, tariffSolar, thermal, loadSchedule, batteryDegradation };
}

test('formatReportFilename produces sanitized offline PDF filename', () => {
  const fixedDate = new Date('2026-11-26T14:05:00Z');
  const filename = formatReportFilename('Sahyadri Kisan Cold-Chain FPO #1', fixedDate);
  assert.match(filename, /^graminshakti-report-sahyadri-kisan-cold-chain-fpo-1-\d{8}-\d{4}\.pdf$/);
});

test('toPdfSafeAscii normalizes rupee, degree, arrow, and multiplication symbols cleanly', () => {
  const safe = toPdfSafeAscii('Save ₹48,000 · 10.2°C → 6.5°C × 1.25');
  assert.equal(safe, 'Save INR 48,000 | 10.2 deg C -> 6.5 deg C x 1.25');
});

test('extractAdvisoryKeyPoints parses markdown bullets into concise PDF-safe ASCII points', () => {
  const raw = `
## Regional Mandi & Weather Update
- **APMC Tomato Rates**: Pimpalgaon mandi modal price reached ₹2,450/quintal today with strong wholesale arrivals.
- **IMD Heatwave Alert**: Afternoon ambient temperatures in Nashik may hit 42°C; pre-cool cold rooms before 14:00.
- **MSEDCL Feeder Notice**: Scheduled 4-hour maintenance cut on agricultural feeder between 14:00 and 18:00.
- **Dispatch Guidance**: Hold Grade-A crates at 6.5°C and defer 7.5 kW irrigation pumps until evening restoration.
`;
  const points = extractAdvisoryKeyPoints(raw, 4);
  assert.equal(points.length, 4);
  assert.ok(points[0].includes('INR 2,450/quintal'));
  assert.ok(!points[0].includes('**'));
  assert.ok(points[1].includes('42 deg C'));
  assert.ok(points[2].includes('MSEDCL Feeder Notice'));
});

test('buildFpoReportSnapshot packages telemetry, battery health forecast, load schedule, and decision gate', () => {
  const { telemetry, tariffSolar, thermal, loadSchedule, batteryDegradation } =
    createSampleEngineeringState();

  const mockGate: DecisionGateResult = {
    modelUsed: 'gemini-decision-1',
    durationMs: 390,
    outputTokens: 0,
    requiresImmediatePreCool: { probability: 0.94, confidence: 0.95, triggered: true },
    requiresHumanApproval: {
      probability: 0.91,
      confidence: 0.92,
      triggered: true,
      reasons: ['Irrigation pump deferral requires explicit FPO operator sign-off.'],
    },
    dispatchRoute: {
      choice: 'load_shed_and_precool',
      confidence: 0.9,
      probabilities: { load_shed_and_precool: 0.9, predictive_precool_only: 0.08 },
      escalatedToHuman: false,
    },
    spoilageBrownoutRisk: {
      score: 2.1,
      maxScore: 3,
      normalizedPct: 70,
      confidence: 0.88,
      topLevelLabel: 'High Risk',
      probabilities: { '2': 0.7 },
      legend: { '2': 'High Risk' },
    },
  };

  const mockAdvisory: GroundedAdvisoryResult = {
    district: 'Nashik, Maharashtra',
    cropName: 'Tomato',
    summaryText:
      '- **Mandi Price**: Lasalgaon and Pimpalgaon APMC Tomato modal price is ₹2,300/quintal.\n- **Heat Advisory**: Ambient peak forecast at 41.5°C requires early thermal pre-cooling.\n- **Feeder Update**: Evening peak tariff starts at 18:00; defer non-critical grain mill.',
    sources: [
      { title: 'Agmarknet APMC Nashik Daily Bulletin', uri: 'https://agmarknet.gov.in/nashik' },
      { title: 'IMD Maharashtra Heatwave Forecast', uri: 'https://mausam.imd.gov.in/maharashtra' },
    ],
    searchQueries: ['Nashik APMC tomato rate today', 'Nashik IMD heatwave alert'],
    modelUsed: 'gemini-4-hydrogen',
    durationMs: 1420,
    timestamp: '2026-11-26T10:25:00Z',
  };

  const snapshot = buildFpoReportSnapshot({
    telemetry,
    thermal,
    tariffSolar,
    loadSchedule,
    batteryDegradation,
    decisionGate: mockGate,
    approvalState: { status: 'APPROVED', updatedAt: '11:30 AM' },
    agentResult: null,
    groundedAdvisory: mockAdvisory,
    language: 'en',
    now: new Date('2026-11-26T10:30:00Z'),
  });

  assert.equal(snapshot.decisionGateSummary.evaluated, true);
  assert.equal(snapshot.decisionGateSummary.approvalStatusLabel, 'APPROVED');
  assert.equal(snapshot.decisionGateSummary.metrics.length, 4);
  assert.ok(snapshot.loadScheduleSummary.rows.length >= 4);
  assert.ok(snapshot.telemetryRows.length >= 8);
  assert.match(snapshot.filename, /\.pdf$/);

  // Battery health degradation summary assertions
  assert.equal(snapshot.batteryHealthSummary.monthlyPoints.length, 37);
  assert.equal(snapshot.batteryHealthSummary.maintenanceThresholdSohPct, 80);
  assert.ok(
    snapshot.batteryHealthSummary.optimizedMonthsToMaintenance >=
      snapshot.batteryHealthSummary.baselineMonthsToMaintenance
  );
  assert.ok(snapshot.batteryHealthSummary.recommendedServiceAction.length > 20);
  assert.equal(snapshot.batteryHealthSummary.metrics.length, 4);

  // Grounded advisory summary assertions
  assert.equal(snapshot.groundedAdvisorySummary.available, true);
  assert.equal(snapshot.groundedAdvisorySummary.sourcesCount, 2);
  assert.equal(snapshot.groundedAdvisorySummary.keyPoints.length, 3);
  assert.ok(snapshot.groundedAdvisorySummary.keyPoints[0].includes('INR 2,300/quintal'));
  assert.equal(snapshot.groundedAdvisorySummary.topSources.length, 2);
});

test('buildFpoReportSnapshot computes battery degradation fallback and handles non-ASCII vernacular advisory cleanly', () => {
  const { telemetry, tariffSolar, thermal, loadSchedule } = createSampleEngineeringState();

  const hindiAdvisory: GroundedAdvisoryResult = {
    district: 'Nashik, Maharashtra',
    cropName: 'Tomato',
    summaryText:
      'नाशिक मंडी में टमाटर का भाव स्थिर है और दोपहर में गर्मी बढ़ने की चेतावनी जारी की गई है।',
    sources: [{ title: 'IMD Weather Bulletin', uri: 'https://mausam.imd.gov.in/' }],
    searchQueries: ['Nashik weather heatwave'],
    modelUsed: 'gemini-4-hydrogen',
    durationMs: 1100,
    timestamp: '2026-11-26T10:25:00Z',
  };

  // Omit batteryDegradation intentionally to verify deterministic fallback computation
  const snapshot = buildFpoReportSnapshot({
    telemetry,
    thermal,
    tariffSolar,
    loadSchedule,
    decisionGate: null,
    approvalState: { status: 'PENDING_REVIEW' },
    agentResult: null,
    groundedAdvisory: hindiAdvisory,
    language: 'hi',
    now: new Date('2026-11-26T10:30:00Z'),
  });

  assert.equal(snapshot.batteryHealthSummary.monthlyPoints.length, 37);
  assert.equal(snapshot.groundedAdvisorySummary.available, true);
  assert.ok(snapshot.groundedAdvisorySummary.nonAsciiNotice);
  assert.ok(snapshot.groundedAdvisorySummary.keyPoints.length >= 2);
  assert.ok(snapshot.groundedAdvisorySummary.keyPoints[0].includes('Nashik, Maharashtra'));

  // Without live AI advisory passed, deterministic shelf-life parameters still populate and AI is honestly marked unavailable
  assert.equal(snapshot.shelfLifeExtensionSummary.parameterRows.length, 6);
  assert.equal(snapshot.shelfLifeExtensionSummary.aiAdvisoryAvailable, false);
  assert.equal(snapshot.shelfLifeExtensionSummary.aiSuggestions.length, 0);
  assert.ok(snapshot.shelfLifeExtensionSummary.aiUnavailableReason);
});

test('buildFpoReportSnapshot embeds genuine Gemini AI shelf-life suggestions and sanitized parameters cleanly', () => {
  const { telemetry, tariffSolar, thermal, loadSchedule, batteryDegradation } =
    createSampleEngineeringState();

  const snapshot = buildFpoReportSnapshot({
    telemetry,
    thermal,
    tariffSolar,
    loadSchedule,
    batteryDegradation,
    decisionGate: null,
    approvalState: { status: 'APPROVED', updatedAt: '11:45 AM' },
    agentResult: null,
    shelfLifeAiAdvisory: {
      cropName: 'Tomato (Fresh Mandi Grade)',
      district: 'Nashik, Maharashtra',
      executiveGuidance:
        'Pre-cool the 8.5 MT tomato lot to 6.5°C between 12:00–14:00 using solar surplus, then seal chamber doors during the 4h cut.',
      chillingAndCondensationWarning:
        'Do not drop evaporator discharge below 6.0°C to avoid tomato chilling pitting; prevent warm 41.5°C air entry.',
      suggestions: [
        {
          priority: 'CRITICAL',
          category: 'TEMPERATURE',
          title: 'Pre-cool chamber to 6.5°C before 14:00 cut',
          parameterAdjustment: 'Setpoint 6.5°C from 12:00–14:00 · Chilling floor 6.0°C',
          rationale:
            'Lowering chamber temperature from 10.2°C to 6.5°C cuts Q10 respiration heat before grid loss.',
          expectedShelfLifeImpact: '+8.5 hrs outage holdover · saves 1,292 kg',
        },
        {
          priority: 'HIGH',
          category: 'HUMIDITY',
          title: 'Maintain 90–95% RH with 10 cm wall clearance',
          parameterAdjustment: '90–95% RH · 0 door openings during outage',
          rationale:
            'High RH reduces tomato skin shriveling while airflow clearance prevents localized ethylene hotspots.',
          expectedShelfLifeImpact: 'Preserves Grade-A mandi weight and firmness',
        },
      ],
      modelUsed: 'gemini-4-hydrogen',
      durationMs: 1180,
      timestamp: '2026-11-26T10:28:00Z',
    },
    language: 'en',
    now: new Date('2026-11-26T10:30:00Z'),
  });

  const sl = snapshot.shelfLifeExtensionSummary;
  assert.equal(sl.aiAdvisoryAvailable, true);
  assert.equal(sl.aiModelUsed, 'gemini-4-hydrogen');
  assert.equal(sl.aiDurationMs, 1180);
  assert.equal(sl.parameterRows.length, 6);
  assert.equal(sl.aiSuggestions.length, 2);
  assert.ok(sl.aiExecutiveGuidance.includes('6.5 deg C'));
  assert.ok(sl.aiChillingWarning.includes('6.0 deg C'));
  assert.equal(sl.aiSuggestions[0].priority, 'CRITICAL');
  assert.equal(sl.aiSuggestions[0].category, 'TEMPERATURE');
});

