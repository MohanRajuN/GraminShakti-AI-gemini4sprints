/**
 * ============================================================================
 * FEATURE: Unit Tests for Dashboard Framer Motion Timing & Stagger Helpers
 * ============================================================================
 * Verifies deterministic stagger calculation, upper delay caps, compositor-only
 * property budgets (`opacity` and `y`), and subtle tab transition parameters.
 *
 * Use Cases:
 * 1. Ensuring panel stagger delays stay smooth and never exceed configured caps.
 * 2. Guarding against negative or invalid order indices.
 * 3. Confirming both initial panel reveals and tab transitions settle at
 *    `opacity: 1, y: 0`.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import {
  buildPanelEntryMotionProps,
  buildTabViewMotionProps,
  computePanelStaggerDelay,
} from './dashboardMotion';

test('computePanelStaggerDelay increases monotonically and respects max cap', () => {
  assert.equal(computePanelStaggerDelay(0), 0);
  assert.equal(computePanelStaggerDelay(-3), 0);
  assert.equal(computePanelStaggerDelay(Number.NaN), 0);

  const d1 = computePanelStaggerDelay(1);
  const d2 = computePanelStaggerDelay(2);
  const dHuge = computePanelStaggerDelay(50);

  assert.ok(d1 > 0, 'Panel 1 should have a small positive stagger delay');
  assert.ok(d2 > d1, 'Panel 2 delay should exceed Panel 1 delay');
  assert.equal(
    dHuge,
    APP_CONFIG.motion.maxStaggerDelaySec,
    'Large panel index must clamp at maxStaggerDelaySec'
  );
});

test('buildPanelEntryMotionProps animates compositor-only opacity and y into settled state', () => {
  const spec = buildPanelEntryMotionProps(2);
  assert.equal(spec.initial.opacity, 0);
  assert.equal(spec.initial.y, APP_CONFIG.motion.panelOffsetYPx);
  assert.deepEqual(spec.animate, { opacity: 1, y: 0 });
  assert.equal(spec.transition.duration, APP_CONFIG.motion.panelDurationSec);
  assert.equal(spec.transition.delay, computePanelStaggerDelay(2));
  assert.equal(spec.transition.ease.length, 4);
});

test('buildTabViewMotionProps returns crisp subtle fade-and-glide transition', () => {
  const spec = buildTabViewMotionProps();
  assert.equal(spec.initial.opacity, 0);
  assert.deepEqual(spec.animate, { opacity: 1, y: 0 });
  assert.equal(spec.exit.opacity, 0);
  assert.ok(
    spec.transition.duration <= 0.25,
    'Tab transition duration should stay brisk (<= 250ms)'
  );
});
