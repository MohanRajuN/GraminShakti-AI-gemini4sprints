/**
 * ============================================================================
 * FEATURE: Genuine Server-Side Gemini AI Shelf-Life Advisory Service
 * ============================================================================
 * Executes a real, server-side `@google/genai` structured JSON request using
 * `APP_CONFIG.models.shelfLifeReport` (`gemini-4-hydrogen`) to synthesize
 * genuine, site-specific post-harvest shelf-life extension suggestions for the
 * FPO PDF field report.
 *
 * All suggestions are grounded directly in the FPO's live telemetry, Q10
 * thermal decay physics, solar pre-cooling window, LiFePO4 battery degradation
 * state, and crop chilling-injury boundaries. Errors from the Gemini API are
 * never masked with fabricated fallback text.
 *
 * Use Cases:
 * 1. Invoked by `POST /api/report/shelf-life-suggestions` immediately when an
 *    FPO manager clicks "Download Report" in the Command Center.
 * 2. Producing crisp, actionable English engineering recommendations (safe for
 *    print-ready PDF export) with full model provenance and latency auditing.
 * ============================================================================
 */

import { ThinkingLevel, Type } from '@google/genai';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  GroundedAdvisoryResult,
  ShelfLifeAiAdvisoryResult,
  ShelfLifeAiSuggestionItem,
  ShelfLifeSuggestionCategory,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti.ts';
import { computeBatteryDegradationForecast } from '../utils/batteryDegradationModel.ts';
import { computeCropShelfLifeParameters } from '../utils/cropShelfLifeAdvisor.ts';
import { logFunctionCall } from '../utils/logger.ts';
import {
  evaluateTariffAndSolarWindow,
  generateLoadSheddingSchedule,
} from '../utils/solarTariffModel.ts';
import { computeThermalDecayAndSpoilage } from '../utils/thermalSpoilageModel.ts';
import { invokeGeminiWithLogging, parseGeminiJson } from './geminiClient.ts';

interface RawGeminiShelfLifePayload {
  executiveGuidance?: string;
  chillingAndCondensationWarning?: string;
  suggestions?: Array<{
    priority?: string;
    category?: string;
    title?: string;
    parameterAdjustment?: string;
    rationale?: string;
    expectedShelfLifeImpact?: string;
  }>;
}

const VALID_PRIORITIES = new Set(['CRITICAL', 'HIGH', 'MEDIUM']);
const VALID_CATEGORIES = new Set<ShelfLifeSuggestionCategory>([
  'TEMPERATURE',
  'HUMIDITY',
  'ENERGY_SYNC',
  'HANDLING',
  'MARKET_DISPATCH',
]);

/**
 * Generates genuine, site-specific post-harvest crop shelf-life extension
 * recommendations via live server-side `gemini-4-hydrogen` structured JSON
 * generation, grounded in deterministic thermal, solar, and battery physics.
 *
 * @param params - Active FPO telemetry, operator language, and optional grounded advisory.
 * @returns Validated ShelfLifeAiAdvisoryResult with model attribution and latency.
 */
export async function generateShelfLifeAiSuggestions(params: {
  telemetry: TelemetrySnapshot;
  language: SupportedLanguage;
  groundedAdvisory?: GroundedAdvisoryResult | null;
}): Promise<ShelfLifeAiAdvisoryResult> {
  const { telemetry, language, groundedAdvisory } = params;
  logFunctionCall('generateShelfLifeAiSuggestions', {
    fpoName: telemetry.fpoName,
    district: telemetry.district,
    cropType: telemetry.cropType,
    coldRoomTempC: telemetry.coldRoomTempC,
    batterySocPct: telemetry.batterySocPct,
    outageDurationHours: telemetry.outageDurationHours,
    language,
    hasGroundedAdvisory: Boolean(groundedAdvisory),
  });

  const crop = APP_CONFIG.crops[telemetry.cropType];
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
    preCoolDurationHours: Math.max(
      1,
      (tariffSolar.recommendedPreCoolEndHour - tariffSolar.recommendedPreCoolStartHour + 24) % 24
    ),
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

  const shelfLifePlan = computeCropShelfLifeParameters({
    telemetry,
    thermal,
    tariffSolar,
  });

  const safeOperatorNotes = (telemetry.operatorNotes || '').slice(0, 600);
  const groundedExcerpt = groundedAdvisory?.summaryText
    ? groundedAdvisory.summaryText.slice(0, 700)
    : 'None fetched in current session.';

  const prompt = [
    `Generate genuine, practical post-harvest shelf-life extension suggestions for an offline FPO field PDF report.`,
    `Write all output fields in clear, concise, print-friendly English (ASCII punctuation preferred so standard PDF fonts render cleanly) with exact numbers from this live site state:`,
    ``,
    `SITE & CROP TELEMETRY:`,
    `- FPO Site: ${telemetry.fpoName} (${telemetry.district})`,
    `- Crop: ${crop.nameEn} | Load: ${telemetry.tonnageMt} MT | Value: INR ${Math.round(telemetry.tonnageMt * crop.farmGateValueInrPerMt).toLocaleString('en-IN')}`,
    `- Current Cold-Room Temp: ${telemetry.coldRoomTempC} C (Optimal: ${crop.optimalTempC} C | Chilling-Injury Floor: ${crop.chillingInjuryTempC} C | Critical: ${crop.criticalTempC} C)`,
    `- Ambient Heatwave Temp: ${telemetry.ambientTempC} C`,
    `- Solar PV: ${telemetry.solarGenerationKw} kW live / ${telemetry.solarCapacityKw} kW peak | Battery: ${telemetry.batterySocPct}% of ${telemetry.batteryCapacityKwh} kWh LiFePO4`,
    `- DISCOM Feeder Outage: ${shelfLifePlan.outageWindowLabel} (${telemetry.outageDurationHours} hours)`,
    `- Operator Field Notes: ${safeOperatorNotes || 'None'}`,
    ``,
    `DETERMINISTIC ENGINEERING TARGETS:`,
    `- Safe Pre-Cool Setpoint: ${shelfLifePlan.safePreCoolTargetC} C during ${shelfLifePlan.preCoolWindowLabel}`,
    `- Recommended Humidity: ${shelfLifePlan.targetHumidityPctRange} | Ethylene Sensitivity: ${shelfLifePlan.ethyleneSensitivity}`,
    `- Airflow / Crate Clearance: ${shelfLifePlan.recommendedAirflowAch}, ${shelfLifePlan.crateStackingClearanceCm} cm clearance`,
    `- Spoilage Horizon: ${thermal.baselineHoursToSpoilage}h baseline -> ${thermal.preCooledHoursToSpoilage}h pre-cooled (+${thermal.holdoverExtensionHours}h holdover, ${thermal.spoilagePreventedKg} kg / INR ${thermal.cropValueProtectedInr} protected)`,
    `- Micro-Grid Headroom: ${loadSchedule.headroomMarginKw} kW (${loadSchedule.gridStable ? 'Stable' : 'Tight'}), Diesel Avoided: ${tariffSolar.dieselLitersSaved} L (${tariffSolar.dieselReductionPct}%)`,
    `- Battery Maintenance Forecast: ${degradation.optimizedMaintenanceDateLabel} (${degradation.maintenanceStatus}, daily DoD ${degradation.optimizedDailyDodPct}%)`,
    `- Latest Mandi/Weather Grounding Context: ${groundedExcerpt}`,
    ``,
    `REQUIREMENTS:`,
    `1. Provide exactly 4 or 5 concrete, genuinely tailored AI recommendations covering temperature/pre-cool execution, humidity/ethylene/stacking hygiene, solar-battery synchronization, and mandi dispatch timing.`,
    `2. Every suggestion must specify a concrete parameterAdjustment (e.g., exact deg C, RH %, door seal rule, or time window) and realistic expectedShelfLifeImpact grounded in the numbers above.`,
    `3. Never recommend cooling below the biological chilling-injury floor (${crop.chillingInjuryTempC} C).`,
  ].join('\n');

  const { response, durationMs } = await invokeGeminiWithLogging(
    'generate_shelf_life_report_suggestions',
    {
      model: APP_CONFIG.models.shelfLifeReport,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a senior post-harvest cold-chain horticulturist and rural Indian solar micro-grid engineer advising Farmer Producer Organizations (FPOs). Return strictly valid JSON conforming to the schema. Keep every suggestion concrete, specific to the active crop and telemetry numbers, concise (1-2 sentences per field), and scientifically accurate.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveGuidance: {
              type: Type.STRING,
              description:
                'Concise 2-sentence executive strategy summarizing how to maximize harvest shelf-life for this crop and outage window.',
            },
            chillingAndCondensationWarning: {
              type: Type.STRING,
              description:
                'Specific biological chilling-injury and warm-air condensation caution for this crop and ambient delta.',
            },
            suggestions: {
              type: Type.ARRAY,
              description: '4 to 5 prioritized, actionable shelf-life extension suggestions.',
              items: {
                type: Type.OBJECT,
                properties: {
                  priority: {
                    type: Type.STRING,
                    description: 'One of CRITICAL, HIGH, or MEDIUM.',
                  },
                  category: {
                    type: Type.STRING,
                    description:
                      'One of TEMPERATURE, HUMIDITY, ENERGY_SYNC, HANDLING, or MARKET_DISPATCH.',
                  },
                  title: {
                    type: Type.STRING,
                    description: 'Short actionable headline (5-10 words).',
                  },
                  parameterAdjustment: {
                    type: Type.STRING,
                    description:
                      'Exact target parameter or operating rule (e.g., Set 6.5 C from 12:00-14:00, hold 90-95% RH).',
                  },
                  rationale: {
                    type: Type.STRING,
                    description: 'Concise agronomic & thermal physics explanation (1-2 sentences).',
                  },
                  expectedShelfLifeImpact: {
                    type: Type.STRING,
                    description:
                      'Concrete expected shelf-life or quality retention outcome (e.g., +6-8h holdover, prevents chilling pitting).',
                  },
                },
                required: [
                  'priority',
                  'category',
                  'title',
                  'parameterAdjustment',
                  'rationale',
                  'expectedShelfLifeImpact',
                ],
              },
            },
          },
          required: ['executiveGuidance', 'chillingAndCondensationWarning', 'suggestions'],
        },
      },
    }
  );

  const parsed = parseGeminiJson<RawGeminiShelfLifePayload>(response.text);
  const rawList = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];

  const suggestions: ShelfLifeAiSuggestionItem[] = rawList
    .slice(0, 5)
    .map((item) => {
      const rawPriority = String(item.priority ?? 'HIGH').toUpperCase();
      const rawCategory = String(item.category ?? 'TEMPERATURE').toUpperCase();
      return {
        priority: (VALID_PRIORITIES.has(rawPriority)
          ? rawPriority
          : 'HIGH') as ShelfLifeAiSuggestionItem['priority'],
        category: (VALID_CATEGORIES.has(rawCategory as ShelfLifeSuggestionCategory)
          ? rawCategory
          : 'TEMPERATURE') as ShelfLifeSuggestionCategory,
        title: String(item.title ?? '').trim(),
        parameterAdjustment: String(item.parameterAdjustment ?? '').trim(),
        rationale: String(item.rationale ?? '').trim(),
        expectedShelfLifeImpact: String(item.expectedShelfLifeImpact ?? '').trim(),
      };
    })
    .filter((item) => item.title.length > 0 && item.rationale.length > 0);

  if (suggestions.length === 0) {
    throw new Error('Gemini returned no valid shelf-life suggestions in structured response.');
  }

  return {
    cropName: crop.nameEn,
    district: telemetry.district,
    executiveGuidance: String(parsed.executiveGuidance ?? '').trim(),
    chillingAndCondensationWarning: String(parsed.chillingAndCondensationWarning ?? '').trim(),
    suggestions,
    modelUsed: APP_CONFIG.models.shelfLifeReport,
    durationMs,
    timestamp: new Date().toISOString(),
  };
}
