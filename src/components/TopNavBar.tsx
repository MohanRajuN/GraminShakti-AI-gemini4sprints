/**
 * ============================================================================
 * FEATURE: Top Navigation Bar (Responsive Desktop, Tablet & Mobile)
 * ============================================================================
 * Renders the primary application header following a clean three-zone layout:
 *   [Brand Wordmark] — [5 Single-Line Workspace Tabs] — [Primary Run CTA]
 *
 * Fully localized in English, Hindi (`हिन्दी`), Kannada (`ಕನ್ನಡ`), and
 * Marathi (`मराठी`) via `getUiCopy(language)`.
 *
 * Responsive Behavior:
 * - Desktop (`>= 1024px`, `lg:`): Single-row 3-zone header (`h-16`) with all
 *   5 workspace tabs centered inline (`Command Center · User Guide · Mandi Map
 *   · 3D Micro-Grid · Field Intake`).
 * - Tablet (`768px–1023px`) & Mobile (`< 768px`): Compact `h-14` top bar paired
 *   with a smooth horizontal scrollable tab strip (`h-10`, total height 96px,
 *   staying strictly within the 15% mobile sticky cap and preventing cramping
 *   or wrapping in Indic scripts).
 *
 * Use Cases:
 * 1. Effortless switching across all 5 workspaces on phone, tablet, or desktop.
 * 2. Instant visual translation of navigation chrome when operator language changes.
 * ============================================================================
 */

import { Loader2, Play } from 'lucide-react';
import { motion } from 'motion/react';
import { APP_CONFIG } from '../config/appConfig';
import type { SupportedLanguage, WorkspaceTab } from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import { getUiCopy } from '../utils/uiTranslations';

interface TopNavBarProps {
  activeTab: WorkspaceTab;
  language: SupportedLanguage;
  onSelectTab: (tab: WorkspaceTab) => void;
  onRunAgent: () => void;
  isRunningAgent: boolean;
}

const TAB_ORDER: WorkspaceTab[] = ['command', 'guide', 'map', 'twin3d', 'intake'];

/**
 * Renders the localized, responsive top navigation bar for GraminShakti AI.
 *
 * @param props - Active tab, operator language, tab switcher, and agent trigger.
 * @returns Sticky header JSX element.
 */
export function TopNavBar({
  activeTab,
  language,
  onSelectTab,
  onRunAgent,
  isRunningAgent,
}: TopNavBarProps) {
  const copy = getUiCopy(language);

  const handleTabClick = (tab: WorkspaceTab) => {
    logFunctionCall('TopNavBar.handleTabClick', { tab, language });
    onSelectTab(tab);
  };

  const handleRunClick = () => {
    logFunctionCall('TopNavBar.handleRunClick', { activeTab, language });
    onRunAgent();
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single text element brand wordmark */}
        <button
          type="button"
          onClick={() => handleTabClick('command')}
          className="text-base sm:text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600 rounded-sm"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {copy.brandName}
        </button>

        {/* Zone 2: 5 clean single-line text links (desktop >= 1024px) */}
        <nav
          aria-label="Primary workspace navigation"
          className="hidden lg:flex items-center gap-6 xl:gap-8"
        >
          {TAB_ORDER.map((tabId) => {
            const isActive = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => handleTabClick(tabId)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-5 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${
                  isActive
                    ? 'text-slate-950 font-semibold'
                    : 'text-slate-500 font-medium hover:text-slate-900'
                }`}
              >
                {copy.nav[tabId]}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-desktop"
                    aria-hidden="true"
                    transition={{
                      duration: APP_CONFIG.motion.navIndicatorDurationSec,
                      ease: [
                        APP_CONFIG.motion.easeOutExpo[0],
                        APP_CONFIG.motion.easeOutExpo[1],
                        APP_CONFIG.motion.easeOutExpo[2],
                        APP_CONFIG.motion.easeOutExpo[3],
                      ],
                    }}
                    className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-orange-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleRunClick}
            disabled={isRunningAgent}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 min-h-[38px] sm:min-h-[40px]"
          >
            {isRunningAgent ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" aria-hidden="true" />
            )}
            <span>
              {isRunningAgent ? copy.actions.runningAgent : copy.actions.runLoadAgent}
            </span>
          </button>
        </div>
      </div>

      {/* Tablet & Mobile clean scrollable tab bar (< 1024px) */}
      <nav
        aria-label="Mobile and tablet workspace navigation"
        className="lg:hidden border-t border-slate-100 bg-white overflow-x-auto no-scrollbar"
      >
        <div className="flex items-center px-4 sm:px-6 gap-5 sm:gap-7 h-10 min-w-max">
          {TAB_ORDER.map((tabId) => {
            const isActive = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => handleTabClick(tabId)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative h-full inline-flex items-center text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'text-slate-950 font-semibold'
                    : 'text-slate-500 font-medium hover:text-slate-900'
                }`}
              >
                {copy.nav[tabId]}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-mobile"
                    aria-hidden="true"
                    transition={{
                      duration: APP_CONFIG.motion.navIndicatorDurationSec,
                      ease: [
                        APP_CONFIG.motion.easeOutExpo[0],
                        APP_CONFIG.motion.easeOutExpo[1],
                        APP_CONFIG.motion.easeOutExpo[2],
                        APP_CONFIG.motion.easeOutExpo[3],
                      ],
                    }}
                    className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-orange-600"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
