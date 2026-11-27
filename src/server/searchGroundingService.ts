/**
 * ============================================================================
 * FEATURE: Live Google Search Grounded Mandi, Weather & Grid Advisory Service
 * ============================================================================
 * Executes real-time Google Search Grounding via `gemini-4-hydrogen`
 * (`tools: [{ googleSearch: {} }]`) on the server to pull current, verifiable
 * information for rural Indian FPO operators:
 *   - Regional APMC mandi spot price trends for the stored crop & district
 *   - Current IMD weather / heatwave alerts impacting ambient cold-room load
 *   - State DISCOM rural feeder / PM-KUSUM solar micro-grid updates
 *
 * Extracts authentic clickable web citations from
 * `response.candidates[0].groundingMetadata.groundingChunks` and logs every
 * invocation via `invokeGeminiWithLogging` (info level, inline data stripped).
 *
 * Use Cases:
 * 1. Grounding FPO dispatch decisions in real-time weather and mandi pricing.
 * 2. Including live web-verified advisories in the Command Center and offline
 *    PDF Field Report.
 * ============================================================================
 */

import { ThinkingLevel } from '@google/genai';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  GroundedAdvisoryResult,
  GroundingSource,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { invokeGeminiWithLogging } from './geminiClient.ts';

/**
 * Extracts deduplicated clickable web citations (`title`, `uri`) from a
 * Gemini `groundingMetadata.groundingChunks` array.
 *
 * @param groundingChunks - Raw groundingChunks array from GenerateContentResponse.
 * @returns Deduplicated array of GroundingSource objects.
 */
export function extractWebGroundingSources(groundingChunks: unknown): GroundingSource[] {
  if (!Array.isArray(groundingChunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of groundingChunks) {
    const web = (chunk as { web?: { uri?: string; title?: string } })?.web;
    if (web?.uri && !seen.has(web.uri)) {
      seen.add(web.uri);
      sources.push({
        title: (web.title || web.uri).trim(),
        uri: web.uri.trim(),
      });
    }
  }
  return sources;
}

/**
 * Queries `gemini-4-hydrogen` with Google Search Grounding enabled to produce
 * an up-to-date weather, APMC mandi price, and rural grid advisory for the
 * active FPO district and stored commodity.
 *
 * @param telemetry - Active FPO telemetry snapshot.
 * @param language - Target language for the operator briefing.
 * @returns GroundedAdvisoryResult with summary text, web sources, and latency.
 */
export async function fetchGroundedMandiAdvisory(
  telemetry: TelemetrySnapshot,
  language: SupportedLanguage
): Promise<GroundedAdvisoryResult> {
  const crop = APP_CONFIG.crops[telemetry.cropType];
  const langConfig = APP_CONFIG.languages[language];

  logFunctionCall('fetchGroundedMandiAdvisory', {
    fpoName: telemetry.fpoName,
    district: telemetry.district,
    cropType: telemetry.cropType,
    language,
  });

  const prompt = [
    `Provide a concise, factual operational briefing for the FPO manager at "${telemetry.fpoName}" in ${telemetry.district}, India.`,
    `Stored perishable crop: ${crop.nameEn} (${telemetry.tonnageMt} MT). Current cold-room temp: ${telemetry.coldRoomTempC}°C, ambient: ${telemetry.ambientTempC}°C, battery SOC: ${telemetry.batterySocPct}%.`,
    `Use Google Search to gather the latest real-world context on:`,
    `1. Current weather / temperature or heatwave conditions in ${telemetry.district} affecting cold-storage cooling load.`,
    `2. Recent APMC mandi wholesale price trends or market arrival conditions for ${crop.nameEn} in ${telemetry.district} / state.`,
    `3. Relevant rural solar micro-grid, agricultural feeder schedule, or PM-KUSUM cold-storage updates for the region.`,
    `Respond in ${langConfig.englishName} (${langConfig.nativeLabel}) in 3 short bullet sections (under 180 words total) with practical cold-chain timing advice. Do not invent numbers if not found in search results.`,
  ].join('\n');

  const { response, durationMs } = await invokeGeminiWithLogging(
    'fetchGroundedMandiAdvisory',
    {
      model: APP_CONFIG.models.searchGrounding,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a grounded rural agricultural cold-chain and micro-grid analyst for Indian FPOs. Always rely on live Google Search results for weather, APMC mandi prices, and DISCOM/PM-KUSUM context. Be concise and factual.',
        tools: [{ googleSearch: {} }],
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    }
  );

  const groundingMetadata = response.candidates?.[0]?.groundingMetadata;
  const sources = extractWebGroundingSources(groundingMetadata?.groundingChunks);
  const searchQueries = Array.isArray(groundingMetadata?.webSearchQueries)
    ? groundingMetadata.webSearchQueries.filter((q): q is string => typeof q === 'string')
    : [];

  return {
    district: telemetry.district,
    cropName: crop.nameEn,
    summaryText: (response.text ?? 'No grounded advisory text returned.').trim(),
    sources,
    searchQueries,
    modelUsed: APP_CONFIG.models.searchGrounding,
    durationMs,
    timestamp: new Date().toISOString(),
  };
}
