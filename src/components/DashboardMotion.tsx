/**
 * ============================================================================
 * FEATURE: Subtle Framer Motion Dashboard Entry & Tab Transition Wrappers
 * ============================================================================
 * Provides accessible, compositor-only Framer Motion (`motion/react`) wrappers
 * for GraminShakti AI's Command Center dashboard panels and workspace tab
 * transitions:
 *   1. `AppMotionProvider`: Respects OS `prefers-reduced-motion` globally via
 *      `<MotionConfig reducedMotion="user">`.
 *   2. `DashboardPanelReveal`: Gently glides and fades each Command Center
 *      dashboard panel into place with a capped subtle cascade on page load
 *      and whenever returning to Command Center.
 *   3. `WorkspaceTabTransition`: Smoothly transitions between workspace tabs
 *      (`Command Center`, `User Guide`, `Mandi Map`, `Field Intake`) using a
 *      keyed compositor-only fade-and-glide entry with zero blank exit pause.
 *
 * Use Cases:
 * 1. Elevating first-load visual flow across Command Center panels without
 *    blocking content behind scroll-only triggers.
 * 2. Delivering calm, crisp transitions when operators switch workspace tabs.
 * ============================================================================
 */

import { MotionConfig, motion } from 'motion/react';
import { useMemo, type ReactNode } from 'react';
import {
  buildPanelEntryMotionProps,
  buildTabViewMotionProps,
} from '../utils/dashboardMotion';

interface AppMotionProviderProps {
  children: ReactNode;
}

interface DashboardPanelRevealProps {
  order: number;
  panelId: string;
  className?: string;
  children: ReactNode;
}

interface WorkspaceTabTransitionProps {
  tabKey: string;
  /** When true, skips outer container fade so child DashboardPanelReveal cards cascade cleanly without double-opacity. */
  delegatesToPanels?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Root motion configuration provider honoring user reduced-motion preferences
 * across every Framer Motion animation in the application.
 *
 * @param props - Application tree children.
 * @returns `<MotionConfig reducedMotion="user">` wrapper.
 */
export function AppMotionProvider({ children }: AppMotionProviderProps) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Wraps an individual Command Center dashboard panel in a subtle, fast,
 * compositor-only (`opacity` + `y`) staggered entry animation.
 *
 * @param props - Visual stagger order, semantic panel identifier, optional className, and panel content.
 * @returns Animated `motion.div` wrapper.
 */
export function DashboardPanelReveal({
  order,
  panelId,
  className,
  children,
}: DashboardPanelRevealProps) {
  const motionProps = useMemo(
    () => buildPanelEntryMotionProps(order),
    [order]
  );

  return (
    <motion.div
      data-motion-panel={panelId}
      initial={motionProps.initial}
      animate={motionProps.animate}
      transition={motionProps.transition}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Wraps the active workspace tab surface in a keyed Framer Motion entry
 * transition so switching tabs mounts immediately (zero blank-screen exit pause)
 * with a calm, crisp fade-and-glide reveal.
 *
 * @param props - Active workspace tab key, optional delegation flag, className, and active view content.
 * @returns Animated workspace tab container.
 */
export function WorkspaceTabTransition({
  tabKey,
  delegatesToPanels = false,
  className,
  children,
}: WorkspaceTabTransitionProps) {
  const motionProps = useMemo(() => buildTabViewMotionProps(), []);

  if (delegatesToPanels) {
    return (
      <div key={tabKey} data-motion-tab={tabKey} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      key={tabKey}
      data-motion-tab={tabKey}
      initial={motionProps.initial}
      animate={motionProps.animate}
      transition={motionProps.transition}
      className={className}
    >
      {children}
    </motion.div>
  );
}
