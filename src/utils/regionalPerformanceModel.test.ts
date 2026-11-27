/**
 * ============================================================================
 * FEATURE: Unit Tests for Regional FPO Micro-Grid Performance Engine
 * ============================================================================
 * Verifies deterministic per-site energy efficiency scoring, live telemetry
 * synchronization for the active FPO site, fleet aggregation totals, subset
 * filtering, 24-hour regional load curves, and head-to-head site deltas.
 *
 * Use Cases:
 * 1. Ensuring all efficiency percentages stay bounded in [0, 100].
 * 2. Verifying that live slider updates on the active site immediately update
 *    regional efficiency and fleet totals without mutating peer presets.
 * 3. Confirming exact arithmetic for site-to-site comparison deltas.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import {
  computeRegionalPerformanceSummary,
  computeSiteComparisonDelta,
} from './regionalPerformanceModel';

test('computeRegionalPerformanceSummary aggregates all connected FPO micro-grids accurately', () => {
  const initialPreset = APP_CONFIG.fpoPresets[0];
  const summary = computeRegionalPerformanceSummary({
    activePresetId: initialPreset.id,
    activeTelemetry: { ...initialPreset.telemetry },
  });

  assert.equal(summary.connectedSitesCount, APP_CONFIG.fpoPresets.length);
  assert.equal(summary.selectedSitesCount, APP_CONFIG.fpoPresets.length);
  assert.equal(summary.aggregatedHourlySeries.length, 24);
  assert.ok(summary.topPerformer !== null);
  assert.ok(summary.needsAttentionSite !== null);

  for (const site of summary.allSites) {
    assert.ok(
      site.energyEfficiencyScorePct >= 0 && site.energyEfficiencyScorePct <= 100,
      `Efficiency score out of range for ${site.siteId}`
    );
    assert.ok(
      site.solarUtilizationPct >= 0 && site.solarUtilizationPct <= 100,
      `Solar utilization out of range for ${site.siteId}`
    );
    assert.ok(
      site.batteryReservePct >= 0 && site.batteryReservePct <= 100,
      `Battery reserve out of range for ${site.siteId}`
    );
    assert.equal(site.hourlySolarKw.length, 24);
    assert.equal(site.hourlyOptimizedLoadKw.length, 24);
  }

  const expectedTotalSavings = summary.selectedSites.reduce(
    (sum, s) => sum + s.dailyTotalSavingsInr,
    0
  );
  assert.equal(summary.totalDailySavingsInr, expectedTotalSavings);

  const expectedTotalSolarKw =
    Math.round(
      summary.selectedSites.reduce((sum, s) => sum + s.solarGenerationKw, 0) * 10
    ) / 10;
  assert.equal(summary.totalSolarGenerationKw, expectedTotalSolarKw);
});

test('live telemetry edits on the active site dynamically update regional totals', () => {
  const initialPreset = APP_CONFIG.fpoPresets[0];
  const baseline = computeRegionalPerformanceSummary({
    activePresetId: initialPreset.id,
    activeTelemetry: { ...initialPreset.telemetry },
  });

  const boosted = computeRegionalPerformanceSummary({
    activePresetId: initialPreset.id,
    activeTelemetry: {
      ...initialPreset.telemetry,
      batterySocPct: 92,
      solarGenerationKw: 21.5,
    },
  });

  const baseActive = baseline.allSites.find((s) => s.isActiveSite)!;
  const boostedActive = boosted.allSites.find((s) => s.isActiveSite)!;

  assert.ok(
    boostedActive.batteryReservePct > baseActive.batteryReservePct,
    'Boosting active site SOC should increase minimum battery reserve'
  );
  assert.ok(
    boosted.totalSolarGenerationKw > baseline.totalSolarGenerationKw,
    'Boosting active site solar generation should increase fleet solar output'
  );
});

test('subset site filtering updates selectedSitesCount and aggregated totals', () => {
  const presets = APP_CONFIG.fpoPresets;
  const twoSiteSummary = computeRegionalPerformanceSummary({
    activePresetId: presets[0].id,
    activeTelemetry: { ...presets[0].telemetry },
    selectedSiteIds: [presets[0].id, presets[2].id],
  });

  assert.equal(twoSiteSummary.connectedSitesCount, 3);
  assert.equal(twoSiteSummary.selectedSitesCount, 2);
  assert.deepEqual(
    twoSiteSummary.selectedSites.map((s) => s.siteId),
    [presets[0].id, presets[2].id]
  );
});

test('computeSiteComparisonDelta returns exact arithmetic difference between Site A and Site B', () => {
  const presets = APP_CONFIG.fpoPresets;
  const summary = computeRegionalPerformanceSummary({
    activePresetId: presets[0].id,
    activeTelemetry: { ...presets[0].telemetry },
  });

  const delta = computeSiteComparisonDelta(
    summary.allSites,
    presets[2].id,
    presets[1].id
  );
  assert.ok(delta !== null);
  assert.equal(delta.siteA.siteId, presets[2].id);
  assert.equal(delta.siteB.siteId, presets[1].id);
  assert.equal(
    delta.efficiencyDeltaPct,
    Math.round(
      (delta.siteA.energyEfficiencyScorePct -
        delta.siteB.energyEfficiencyScorePct) *
        10
    ) / 10
  );
  assert.equal(
    delta.dailySavingsDeltaInr,
    delta.siteA.dailyTotalSavingsInr - delta.siteB.dailyTotalSavingsInr
  );
});
