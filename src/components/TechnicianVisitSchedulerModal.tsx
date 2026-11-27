/**
 * ============================================================================
 * FEATURE: Certified BMS Technician Visit Scheduler Modal
 * ============================================================================
 * Accessible modal dialog opened from the Command Center's 15-day battery
 * maintenance warning banner. Pre-populates live site diagnostics (FPO name,
 * district, predicted maintenance deadline, and active discharge threshold
 * breaches) and lets the FPO manager book a certified regional technician visit
 * with strict input validation, live ticket confirmation, and direct email
 * dispatch fallback.
 *
 * Use Cases:
 * 1. Scheduling urgent LiFePO4 cell balancing, BMS recalibration, and shed
 *    cooling inspection within the predicted <=15-day maintenance window.
 * 2. Selecting the closest regional MNRE/DISCOM-certified solar field squad
 *    and preferred arrival window aligned with solar/outage schedules.
 * 3. Updating Command Center state with a confirmed visit ticket ID and
 *    offering one-click `mailto:` dispatch or `.ics` calendar export.
 * ============================================================================
 */

import { AlertTriangle, Calendar, Mail, Wrench, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import type {
  BatteryDegradationForecast,
  CommandCenterMaintenanceAlert,
  ScheduledTechnicianVisit,
  TechnicianTimeSlot,
  TechnicianVisitDraft,
  TelemetrySnapshot,
} from '../types/graminshakti';
import {
  createInitialTechnicianVisitDraft,
  createTechnicianVisitBooking,
  getRegionalTechnicianTeams,
  validateTechnicianVisitRequest,
} from '../utils/batteryMaintenanceAlert';
import { logFunctionCall } from '../utils/logger';

interface TechnicianVisitSchedulerModalProps {
  isOpen: boolean;
  alert: CommandCenterMaintenanceAlert;
  degradation: BatteryDegradationForecast;
  telemetry: TelemetrySnapshot;
  existingVisit: ScheduledTechnicianVisit | null;
  onClose: () => void;
  onConfirmVisit: (visit: ScheduledTechnicianVisit) => void;
}

/**
 * Renders the interactive Technician Visit Scheduler dialog when opened from
 * the Command Center automated maintenance banner.
 *
 * @param props - Modal visibility, live alert/telemetry context, and booking callbacks.
 * @returns Dialog overlay JSX or null when closed.
 */
export function TechnicianVisitSchedulerModal({
  isOpen,
  alert,
  degradation,
  telemetry,
  existingVisit,
  onClose,
  onConfirmVisit,
}: TechnicianVisitSchedulerModalProps) {
  const rankedTeams = getRegionalTechnicianTeams(telemetry.district);
  const [draft, setDraft] = useState<TechnicianVisitDraft>(() =>
    createInitialTechnicianVisitDraft(alert, telemetry, existingVisit)
  );
  const [errors, setErrors] = useState<
    Partial<Record<keyof TechnicianVisitDraft, string>>
  >({});

  // Re-initialize draft cleanly whenever the modal opens for a site/booking
  useEffect(() => {
    if (isOpen) {
      setDraft(createInitialTechnicianVisitDraft(alert, telemetry, existingVisit));
      setErrors({});
    }
  }, [isOpen, telemetry.fpoName, telemetry.district, existingVisit]);

  // Close modal on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const selectedTeam =
    rankedTeams.find((t) => t.id === draft.teamId) ?? rankedTeams[0];

  const handleFieldChange = <K extends keyof TechnicianVisitDraft>(
    field: K,
    value: TechnicianVisitDraft[K]
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    logFunctionCall('TechnicianVisitSchedulerModal.handleSubmit', {
      fpoName: telemetry.fpoName,
      teamId: draft.teamId,
      preferredDateIso: draft.preferredDateIso,
      timeSlot: draft.timeSlot,
    });

    const validation = validateTechnicianVisitRequest(draft);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const booking = createTechnicianVisitBooking({
      draft,
      alert,
      degradation,
      telemetry,
    });
    onConfirmVisit(booking);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tech-scheduler-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
              <h2
                id="tech-scheduler-title"
                className="text-lg font-bold text-slate-950 tracking-tight"
              >
                Schedule BMS Technician Visit
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              {telemetry.fpoName} · {telemetry.district} · {telemetry.batteryCapacityKwh} kWh LiFePO4 Bank
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close technician scheduler"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Auto-Populated Diagnostic Trigger Summary */}
        <div className="px-6 pt-5">
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3.5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-amber-950">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                Maintenance Predicted Within {alert.daysToMaintenance} Days
              </span>
              <span className="font-mono tabular-nums text-amber-800">
                Service due by {alert.recommendedByDateLabel}
              </span>
            </div>
            <p className="text-xs text-amber-900 leading-relaxed">
              {alert.primaryTriggerSummary}
            </p>
            {degradation.dischargeThresholdWarnings.length > 0 && (
              <p className="text-[11px] font-mono tabular-nums text-amber-800">
                Active triggers:{' '}
                {degradation.dischargeThresholdWarnings
                  .map((w) => `${w.title} (${w.measuredValue})`)
                  .join(' · ')}
              </p>
            )}
          </div>
        </div>

        {/* Scheduling Form */}
        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {/* Certified Regional Team */}
          <div className="space-y-1.5">
            <label
              htmlFor="tech-team-select"
              className="block text-xs font-semibold text-slate-700"
            >
              Certified Regional BMS Field Team
            </label>
            <select
              id="tech-team-select"
              value={draft.teamId}
              onChange={(e) => handleFieldChange('teamId', e.target.value)}
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-950 focus:outline-none focus:border-orange-600 cursor-pointer"
            >
              {rankedTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name} — {team.hubDistrict} (SLA {team.responseSlaHours}h)
                </option>
              ))}
            </select>
            {selectedTeam && (
              <p className="text-[11px] text-slate-500">
                {selectedTeam.certifications} · Desk: <span className="font-mono tabular-nums">{selectedTeam.dispatchPhone}</span>
              </p>
            )}
            {errors.teamId && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {errors.teamId}
              </p>
            )}
          </div>

          {/* Date & Time Slot Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="tech-visit-date"
                className="block text-xs font-semibold text-slate-700"
              >
                Preferred Visit Date
              </label>
              <input
                id="tech-visit-date"
                type="date"
                value={draft.preferredDateIso}
                onChange={(e) => handleFieldChange('preferredDateIso', e.target.value)}
                className={`w-full h-10 px-3 text-sm font-mono tabular-nums bg-slate-50 border rounded-lg text-slate-950 focus:outline-none ${
                  errors.preferredDateIso
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-slate-300 focus:border-orange-600'
                }`}
              />
              {errors.preferredDateIso ? (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {errors.preferredDateIso}
                </p>
              ) : (
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Recommended before {alert.recommendedByDateLabel}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tech-visit-slot"
                className="block text-xs font-semibold text-slate-700"
              >
                Preferred Arrival Window
              </label>
              <select
                id="tech-visit-slot"
                value={draft.timeSlot}
                onChange={(e) =>
                  handleFieldChange('timeSlot', e.target.value as TechnicianTimeSlot)
                }
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-950 focus:outline-none focus:border-orange-600 cursor-pointer"
              >
                {APP_CONFIG.technicianDispatch.timeSlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.label}
                  </option>
                ))}
              </select>
              {errors.timeSlot && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {errors.timeSlot}
                </p>
              )}
            </div>
          </div>

          {/* Site Contact Name & Mobile */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="tech-contact-name"
                className="block text-xs font-semibold text-slate-700"
              >
                FPO Operator / Site Manager Name
              </label>
              <input
                id="tech-contact-name"
                type="text"
                placeholder="e.g. Ramesh Gowda"
                value={draft.contactName}
                onChange={(e) => handleFieldChange('contactName', e.target.value)}
                className={`w-full h-10 px-3 text-sm bg-slate-50 border rounded-lg text-slate-950 focus:outline-none ${
                  errors.contactName
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-slate-300 focus:border-orange-600'
                }`}
              />
              {errors.contactName && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {errors.contactName}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tech-contact-phone"
                className="block text-xs font-semibold text-slate-700"
              >
                Contact Mobile Number
              </label>
              <input
                id="tech-contact-phone"
                type="tel"
                placeholder="e.g. +91 98450 12345"
                value={draft.contactPhone}
                onChange={(e) => handleFieldChange('contactPhone', e.target.value)}
                className={`w-full h-10 px-3 text-sm font-mono tabular-nums bg-slate-50 border rounded-lg text-slate-950 focus:outline-none ${
                  errors.contactPhone
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-slate-300 focus:border-orange-600'
                }`}
              />
              {errors.contactPhone && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {errors.contactPhone}
                </p>
              )}
            </div>
          </div>

          {/* Site Access & Service Notes */}
          <div className="space-y-1.5">
            <label
              htmlFor="tech-site-notes"
              className="block text-xs font-semibold text-slate-700"
            >
              Service Scope &amp; Gate Access Notes
            </label>
            <textarea
              id="tech-site-notes"
              rows={3}
              value={draft.siteNotes}
              onChange={(e) => handleFieldChange('siteNotes', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-950 focus:outline-none focus:border-orange-600"
            />
          </div>

          {/* Actions Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <a
              href={alert.mailtoDispatchHref}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950 underline underline-offset-2 whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Or send direct email dispatch</span>
            </a>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 transition-colors whitespace-nowrap cursor-pointer min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {existingVisit ? 'Update Technician Visit' : 'Confirm Technician Visit'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
