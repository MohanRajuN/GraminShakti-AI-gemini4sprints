/**
 * ============================================================================
 * FEATURE: Command Center Automated 15-Day Battery Maintenance Warning Banner
 * ============================================================================
 * Visually triggers a high-contrast, accessible alert banner at the top of the
 * Command Center whenever the predictive LiFePO4 battery degradation model
 * forecasts a maintenance requirement within 15 days.
 *
 * Use Cases:
 * 1. Immediately alerting FPO managers when low SOC floors, deep daily DoD, or
 *    imminent SOH fade compress battery maintenance into a <=15-day window.
 * 2. Providing a direct, semantic "Schedule Technician Visit" link that opens
 *    the pre-populated Technician Visit Scheduler modal, plus a quick anchor
 *    link to inspect the 36-month degradation trend chart.
 * 3. Displaying confirmed technician visit ticket details (ticket ID, date,
 *    time window, assigned field unit, calendar invite download, and reschedule
 *    link) inline once booked so operators maintain full situational awareness.
 * ============================================================================
 */

import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  Download,
  Wrench,
} from 'lucide-react';
import type {
  BatteryDegradationForecast,
  CommandCenterMaintenanceAlert,
  ScheduledTechnicianVisit,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti';
import { buildTechnicianVisitIcs } from '../utils/batteryMaintenanceAlert';
import { logFunctionCall } from '../utils/logger';
import { getUiCopy } from '../utils/uiTranslations';

interface BatteryMaintenanceAlertBannerProps {
  alert: CommandCenterMaintenanceAlert;
  degradation: BatteryDegradationForecast;
  telemetry: TelemetrySnapshot;
  language: SupportedLanguage;
  scheduledVisit: ScheduledTechnicianVisit | null;
  onOpenScheduler: () => void;
}

/**
 * Triggers a browser download of an RFC 5545 `.ics` calendar file for a
 * confirmed technician visit.
 *
 * @param visit - Confirmed technician visit record.
 */
function downloadCalendarInvite(visit: ScheduledTechnicianVisit): void {
  logFunctionCall('BatteryMaintenanceAlertBanner.downloadCalendarInvite', {
    ticketId: visit.ticketId,
  });
  const icsContent = buildTechnicianVisitIcs(visit);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${visit.ticketId.toLowerCase()}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Renders the automated Command Center warning banner when battery maintenance
 * is predicted within 15 days. Returns `null` when the battery horizon is safe.
 *
 * @param props - Live maintenance alert, degradation telemetry, language, and scheduler handler.
 * @returns Accessible warning banner element or null.
 */
export function BatteryMaintenanceAlertBanner({
  alert,
  degradation,
  telemetry,
  language,
  scheduledVisit,
  onOpenScheduler,
}: BatteryMaintenanceAlertBannerProps) {
  if (!alert.isTriggered) {
    return null;
  }

  const copy = getUiCopy(language);
  const isCritical7d = alert.urgencyTier === 'CRITICAL_7D';

  return (
    <section
      role="alert"
      aria-live="assertive"
      aria-label={copy.maintenanceBanner.warningTitle}
      data-testid="battery-maintenance-alert-banner"
      className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors ${
        isCritical7d
          ? 'bg-red-50 border-red-300 text-red-950'
          : 'bg-amber-50 border-amber-300 text-amber-950'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`mt-0.5 p-2 rounded-xl shrink-0 ${
              isCritical7d
                ? 'bg-red-100 text-red-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2 className="text-sm sm:text-base font-bold tracking-tight">
                {isCritical7d
                  ? `${copy.maintenanceBanner.criticalTitle} ${alert.daysToMaintenance}`
                  : `${copy.maintenanceBanner.warningTitle} ${alert.daysToMaintenance}`}
              </h2>
              <span
                className={`text-xs font-semibold font-mono tabular-nums ${
                  isCritical7d ? 'text-red-700' : 'text-amber-800'
                }`}
              >
                {copy.maintenanceBanner.dueBy} {alert.recommendedByDateLabel}
              </span>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed opacity-90">
              <span className="font-semibold">{telemetry.fpoName}</span> ·{' '}
              {copy.maintenanceBanner.bodySuffix}
            </p>

            <p className="text-xs font-mono tabular-nums opacity-80 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{telemetry.district}</span>
              <span aria-hidden="true">·</span>
              <span>
                {copy.maintenanceBanner.minSoc} {degradation.baselineMinSocPct.toFixed(0)}%
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {copy.maintenanceBanner.dailyDod} {degradation.baselineDailyDodPct.toFixed(1)}%
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {alert.topBreachCount} {copy.maintenanceBanner.thresholdBreaches}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={alert.scheduleAnchorHref}
            onClick={(event) => {
              event.preventDefault();
              logFunctionCall('BatteryMaintenanceAlertBanner.clickScheduleLink', {
                fpoName: telemetry.fpoName,
                daysToMaintenance: alert.daysToMaintenance,
                hasExistingVisit: Boolean(scheduledVisit),
              });
              onOpenScheduler();
            }}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isCritical7d
                ? 'bg-red-700 hover:bg-red-800 focus-visible:outline-red-700'
                : 'bg-slate-950 hover:bg-slate-800 focus-visible:outline-slate-950'
            }`}
          >
            <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {scheduledVisit
                ? copy.actions.rescheduleTechnician
                : copy.actions.scheduleTechnician}
            </span>
          </a>

          <a
            href="#battery-degradation-chart"
            className={`inline-flex items-center justify-center px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isCritical7d
                ? 'bg-white border-red-200 text-red-900 hover:bg-red-100/60 focus-visible:outline-red-700'
                : 'bg-white border-amber-300 text-amber-950 hover:bg-amber-100/60 focus-visible:outline-amber-700'
            }`}
          >
            {copy.actions.viewDegradation}
          </a>
        </div>
      </div>

      {scheduledVisit && (
        <div
          data-testid="scheduled-technician-visit-confirmation"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-900/10"
        >
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-900">
            <CalendarCheck
              className="w-4 h-4 text-teal-700 shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-semibold text-slate-950">
                {copy.maintenanceBanner.scheduledTitle} ·{' '}
                <span className="font-mono tabular-nums text-teal-800">
                  {scheduledVisit.ticketId}
                </span>
              </p>
              <p className="font-mono tabular-nums text-slate-700">
                {scheduledVisit.preferredDateIso} ({scheduledVisit.timeSlot}) ·{' '}
                {scheduledVisit.teamName} · {scheduledVisit.contactName} (
                {scheduledVisit.contactPhone})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadCalendarInvite(scheduledVisit)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px]"
            >
              <Download className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              <span>{copy.actions.downloadIcs}</span>
            </button>
            <a
              href={scheduledVisit.mailtoDispatchHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
            >
              <Calendar className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
              <span>{copy.actions.emailDispatch}</span>
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
