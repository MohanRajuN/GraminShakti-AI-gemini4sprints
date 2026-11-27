/**
 * ============================================================================
 * FEATURE: Deterministic Framer Motion Entry & Tab Transition Timing Helper
 * ============================================================================
 * Centralizes all calculation logic for Command Center dashboard panel entry
 * animations and workspace tab transitions so timings, easing curves, stagger
 * caps, and compositor-only offsets (`opacity`, `y`) remain consistent,
 * accessible, and unit-testable outside React.
 *
 * Strictly animates compositor-only properties (`opacity` and `y` transform)
 * with a fast settling curve (`cubic-bezier(0.16, 1, 0.3, 1)`) and caps
 * cumulative stagger delay so lower dashboard panels become readable
 * immediately without lag.
 *
 * Use Cases:
 * 1. Computing deterministic staggered entry delays for Command Center panels
 *    on initial page load and when navigating back to Command Center.
 * 2. Supplying subtle cross-fade and vertical glide specs for workspace tab
 *    transitions (`AnimatePresence`).
 * 3. Verifying motion budgets and stagger bounds via fast `node:test` specs.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig';
import { logFunctionCall } from './logger';

export interface PanelMotionSpec {
  initial: { opacity: number; y: number };
  animate: { opacity: number; y: number };
  transition: {
    duration: number;
    delay: number;
    ease: [number, number, number, number];
  };
}

export interface TabMotionSpec {
  initial: { opacity: number; y: number };
  animate: { opacity: number; y: number };
  exit: { opacity: number; y: number };
  transition: {
    duration: number;
    ease: [number, number, number, number];
  };
}

/**
 * Computes the capped stagger delay (in seconds) for a dashboard panel based
 * on its visual order index. Negative or NaN indices safely clamp to `0`.
 *
 * @param orderIndex - Zero-based visual order of the panel in the dashboard.
 * @returns Non-negative delay in seconds capped at `APP_CONFIG.motion.maxStaggerDelaySec`.
 */
export function computePanelStaggerDelay(orderIndex: number): number {
  const safeIndex =
    Number.isFinite(orderIndex) && orderIndex > 0 ? Math.floor(orderIndex) : 0;
  const rawDelay = safeIndex * APP_CONFIG.motion.panelStaggerSec;
  const capped = Math.min(APP_CONFIG.motion.maxStaggerDelaySec, rawDelay);
  return Math.round(capped * 1000) / 1000;
}

/**
 * Builds compositor-only Framer Motion `initial`, `animate`, and `transition`
 * props for a Command Center dashboard panel entry reveal.
 *
 * @param orderIndex - Zero-based panel sequence index for subtle cascade stagger.
 * @returns `PanelMotionSpec` ready to spread onto a `motion.div`.
 */
export function buildPanelEntryMotionProps(orderIndex: number): PanelMotionSpec {
  const delay = computePanelStaggerDelay(orderIndex);
  const { easeOutExpo, panelDurationSec, panelOffsetYPx } = APP_CONFIG.motion;
  logFunctionCall('buildPanelEntryMotionProps', { orderIndex, delay });

  return {
    initial: { opacity: 0, y: panelOffsetYPx },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: panelDurationSec,
      delay,
      ease: [easeOutExpo[0], easeOutExpo[1], easeOutExpo[2], easeOutExpo[3]],
    },
  };
}

/**
 * Builds subtle compositor-only `initial`, `animate`, `exit`, and `transition`
 * props for switching between primary workspace tabs.
 *
 * @returns `TabMotionSpec` for `AnimatePresence` tab transitions.
 */
export function buildTabViewMotionProps(): TabMotionSpec {
  const { easeOutExpo, tabTransitionDurationSec, tabOffsetYPx } =
    APP_CONFIG.motion;
  logFunctionCall('buildTabViewMotionProps', {
    duration: tabTransitionDurationSec,
  });

  return {
    initial: { opacity: 0, y: tabOffsetYPx },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -Math.round(tabOffsetYPx / 2) },
    transition: {
      duration: tabTransitionDurationSec,
      ease: [easeOutExpo[0], easeOutExpo[1], easeOutExpo[2], easeOutExpo[3]],
    },
  };
}
