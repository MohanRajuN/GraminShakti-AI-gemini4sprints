/**
 * ============================================================================
 * FEATURE: Command Center 15-Day Battery Maintenance Alert & Technician Scheduler
 * ============================================================================
 * Pure, deterministic decision and scheduling utilities powering the automated
 * Command Center warning banner and technician visit booking workflow whenever
 * the LiFePO4 battery degradation model predicts maintenance within 15 days.
 *
 * Use Cases:
 * 1. Evaluating live `BatteryDegradationForecast` outputs against the
 *    centralized 15-day alert threshold (`criticalMaintenanceBannerDaysThreshold`)
 *    and computing urgency tier (`CRITICAL_7D`, `URGENT_15D`, or `CLEAR`) plus
 *    exact service-by calendar deadlines.
 * 2. Matching rural FPO districts to the nearest certified MNRE/BMS regional
 *    technician unit for fast on-site cell balancing and inverter inspection.
 * 3. Validating technician visit requests strictly (preventing blank required
 *    operator contacts or past/invalid visit dates) and generating confirmed
 *    ticket records, safe `mailto:` dispatch links, and offline `.ics` calendar
 *    invites for rural FPO managers.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig';
import type {
  BatteryDegradationForecast,
  CommandCenterMaintenanceAlert,
  MaintenanceAlertUrgencyTier,
  RegionalTechnicianTeam,
  ScheduledTechnicianVisit,
  TechnicianTimeSlot,
  TechnicianVisitDraft,
  TelemetrySnapshot,
} from '../types/graminshakti';
import { logFunctionCall } from './logger';

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const VALID_TIME_SLOTS: ReadonlySet<TechnicianTimeSlot> = new Set([
  '09:00-12:00',
  '13:00-16:00',
  '16:00-18:30',
]);

/**
 * Strips CR/LF control characters and trims strings before interpolating into
 * email headers or iCalendar fields to prevent header/line injection.
 *
 * @param raw - Arbitrary user or telemetry string.
 * @param maxLen - Maximum output character length.
 * @returns Sanitized single-line string.
 */
function sanitizeSingleLine(raw: string, maxLen = 160): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Formats a UTC Date as an ISO calendar date string (`YYYY-MM-DD`).
 *
 * @param date - Date object to format.
 * @returns Calendar date in `YYYY-MM-DD` format.
 */
export function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formats a UTC Date into a compact human-readable label (e.g. `Dec 9, 2026`).
 *
 * @param date - Date object to format.
 * @returns Human-readable date string.
 */
export function formatReadableDateUtc(date: Date): string {
  return `${MONTH_SHORT[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

/**
 * Adds a whole number of calendar days in UTC to a reference date.
 *
 * @param baseDate - Starting date.
 * @param days - Whole days to add.
 * @returns New UTC Date offset by `days`.
 */
export function addDaysUtc(baseDate: Date, days: number): Date {
  return new Date(
    Date.UTC(
      baseDate.getUTCFullYear(),
      baseDate.getUTCMonth(),
      baseDate.getUTCDate() + Math.max(0, Math.round(days))
    )
  );
}

/**
 * Returns regional certified BMS technician teams ranked with the closest
 * matching district or state first.
 *
 * @param district - Active FPO district string (e.g. `"Mandya, Karnataka"`).
 * @returns Ordered list of `RegionalTechnicianTeam` entries.
 */
export function getRegionalTechnicianTeams(district: string): RegionalTechnicianTeam[] {
  const normalizedDistrict = district.trim().toLowerCase();
  const teams: RegionalTechnicianTeam[] = APP_CONFIG.technicianDispatch.regionalTeams.map(
    (team) => ({
      ...team,
      coverageStates: [...team.coverageStates],
    })
  );

  return teams.sort((a, b) => {
    const score = (team: RegionalTechnicianTeam): number => {
      const hub = team.hubDistrict.toLowerCase();
      if (normalizedDistrict === hub || normalizedDistrict.includes(hub.split(',')[0])) {
        return 3;
      }
      if (
        team.coverageStates.some((st) => normalizedDistrict.includes(st.toLowerCase()))
      ) {
        return 2;
      }
      return 1;
    };
    return score(b) - score(a);
  });
}

/**
 * Builds a pre-filled, sanitized `mailto:` dispatch URI for requesting an
 * urgent BMS technician visit from the configured GraminShakti service desk.
 *
 * @param params - FPO identity, maintenance countdown, threshold summary, and optional booking details.
 * @returns Safe `mailto:` URI string.
 */
export function buildTechnicianDispatchMailto(params: {
  fpoName: string;
  district: string;
  daysToMaintenance: number;
  recommendedByDateLabel: string;
  batteryCapacityKwh: number;
  ambientTempC: number;
  breachTitles: string[];
  ticketId?: string;
  preferredDateIso?: string;
  timeSlot?: TechnicianTimeSlot;
  teamName?: string;
  contactName?: string;
  contactPhone?: string;
  siteNotes?: string;
}): string {
  const safeFpo = sanitizeSingleLine(params.fpoName, 80);
  const safeDistrict = sanitizeSingleLine(params.district, 60);
  const subjectPrefix = params.ticketId
    ? `[${sanitizeSingleLine(params.ticketId, 32)}] `
    : '';
  const subject = `${subjectPrefix}Urgent LiFePO4 BMS Technician Visit (${params.daysToMaintenance}d Window) - ${safeFpo}`;

  const lines: string[] = [
    `GraminShakti AI - Automated Battery Maintenance Dispatch Request`,
    `----------------------------------------------------------------`,
    `FPO Site: ${safeFpo}`,
    `District: ${safeDistrict}`,
    `Battery Bank: ${params.batteryCapacityKwh} kWh LiFePO4 | Peak Ambient: ${params.ambientTempC.toFixed(1)} C`,
    `Predicted Maintenance Window: Within ${params.daysToMaintenance} day${params.daysToMaintenance === 1 ? '' : 's'} (Service by ${params.recommendedByDateLabel})`,
    `Active Discharge Threshold Breaches: ${
      params.breachTitles.length > 0
        ? params.breachTitles.map((t) => sanitizeSingleLine(t, 60)).join('; ')
        : 'Elevated cycling degradation trend'
    }`,
  ];

  if (params.ticketId) {
    lines.push(`Booking Reference: ${sanitizeSingleLine(params.ticketId, 32)}`);
  }
  if (params.teamName) {
    lines.push(`Assigned Field Team: ${sanitizeSingleLine(params.teamName, 80)}`);
  }
  if (params.preferredDateIso && params.timeSlot) {
    lines.push(
      `Preferred Visit Slot: ${sanitizeSingleLine(params.preferredDateIso, 20)} (${params.timeSlot})`
    );
  }
  if (params.contactName || params.contactPhone) {
    lines.push(
      `Site Contact: ${sanitizeSingleLine(params.contactName ?? '', 60)} | ${sanitizeSingleLine(params.contactPhone ?? '', 30)}`
    );
  }
  if (params.siteNotes && params.siteNotes.trim().length > 0) {
    lines.push(`Site Notes: ${sanitizeSingleLine(params.siteNotes, 240)}`);
  }

  return `mailto:${APP_CONFIG.technicianDispatch.serviceDeskEmail}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Evaluates whether the automated Command Center battery maintenance warning
 * banner should trigger based on the 15-day degradation prediction threshold.
 *
 * @param degradation - Live battery degradation forecast from `computeBatteryDegradationForecast`.
 * @param telemetry - Active FPO telemetry snapshot.
 * @param referenceDate - Optional reference date (defaults to current date).
 * @returns Structured `CommandCenterMaintenanceAlert` describing trigger state and dispatch links.
 */
export function evaluateCommandCenterMaintenanceAlert(
  degradation: BatteryDegradationForecast,
  telemetry: TelemetrySnapshot,
  referenceDate: Date = new Date()
): CommandCenterMaintenanceAlert {
  logFunctionCall('evaluateCommandCenterMaintenanceAlert', {
    fpoName: telemetry.fpoName,
    baselineDaysToMaintenance: degradation.baselineDaysToMaintenance,
    maintenanceDueWithin15Days: degradation.maintenanceDueWithin15Days,
    warningsCount: degradation.dischargeThresholdWarnings.length,
  });

  const thresholdDays =
    APP_CONFIG.batteryDegradation.criticalMaintenanceBannerDaysThreshold;
  const daysToMaintenance = Math.max(1, Math.round(degradation.baselineDaysToMaintenance));
  const isTriggered = daysToMaintenance <= thresholdDays;

  let urgencyTier: MaintenanceAlertUrgencyTier = 'CLEAR';
  if (isTriggered) {
    urgencyTier = daysToMaintenance <= 7 ? 'CRITICAL_7D' : 'URGENT_15D';
  }

  const deadlineDate = addDaysUtc(referenceDate, daysToMaintenance);
  const recommendedByDateIso = formatIsoDateUtc(deadlineDate);
  const recommendedByDateLabel = formatReadableDateUtc(deadlineDate);

  const breachTitles = degradation.dischargeThresholdWarnings.map(
    (w) => `${w.title} (${w.measuredValue})`
  );
  const primaryTriggerSummary =
    degradation.dischargeThresholdWarnings.length > 0
      ? `${degradation.dischargeThresholdWarnings[0].title}: ${degradation.dischargeThresholdWarnings[0].measuredValue}`
      : `Accelerated SOH fade (-${degradation.baselineMonthlyFadePct.toFixed(2)}%/mo) approaching ${degradation.maintenanceThresholdSohPct}% service floor`;

  const mailtoDispatchHref = buildTechnicianDispatchMailto({
    fpoName: telemetry.fpoName,
    district: telemetry.district,
    daysToMaintenance,
    recommendedByDateLabel,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
    ambientTempC: telemetry.ambientTempC,
    breachTitles,
  });

  return {
    isTriggered,
    urgencyTier,
    daysToMaintenance,
    thresholdDays,
    recommendedByDateIso,
    recommendedByDateLabel,
    primaryTriggerSummary,
    topBreachCount: degradation.dischargeThresholdWarnings.length,
    scheduleAnchorHref: APP_CONFIG.technicianDispatch.scheduleAnchorHref,
    mailtoDispatchHref,
  };
}

/**
 * Builds default pre-populated form values for the Technician Visit Scheduler
 * modal while keeping personal contact fields empty for explicit operator entry.
 *
 * @param alert - Active Command Center maintenance alert.
 * @param telemetry - Active FPO telemetry snapshot.
 * @param existingVisit - Previously scheduled visit for the site, if rescheduling.
 * @param referenceDate - Optional base date.
 * @returns Initial `TechnicianVisitDraft` form state.
 */
export function createInitialTechnicianVisitDraft(
  alert: CommandCenterMaintenanceAlert,
  telemetry: TelemetrySnapshot,
  existingVisit?: ScheduledTechnicianVisit | null,
  referenceDate: Date = new Date()
): TechnicianVisitDraft {
  if (existingVisit) {
    return {
      teamId: existingVisit.teamId,
      preferredDateIso: existingVisit.preferredDateIso,
      timeSlot: existingVisit.timeSlot,
      contactName: existingVisit.contactName,
      contactPhone: existingVisit.contactPhone,
      siteNotes: existingVisit.siteNotes,
    };
  }

  const rankedTeams = getRegionalTechnicianTeams(telemetry.district);
  const suggestedOffsetDays = Math.max(
    1,
    Math.min(3, Math.max(1, alert.daysToMaintenance - 1))
  );

  return {
    teamId: rankedTeams[0]?.id ?? APP_CONFIG.technicianDispatch.regionalTeams[0].id,
    preferredDateIso: formatIsoDateUtc(addDaysUtc(referenceDate, suggestedOffsetDays)),
    timeSlot: '09:00-12:00',
    contactName: '',
    contactPhone: '',
    siteNotes: `BMS cell balancing & inverter check before ${alert.recommendedByDateLabel}. ${alert.primaryTriggerSummary}.`,
  };
}

/**
 * Validates a technician visit scheduling request without silently filling
 * missing required fields.
 *
 * @param draft - Current user-edited form values.
 * @param referenceDate - Reference "today" date for validating non-past visit dates.
 * @returns Validation result with per-field error messages when invalid.
 */
export function validateTechnicianVisitRequest(
  draft: TechnicianVisitDraft,
  referenceDate: Date = new Date()
): {
  valid: boolean;
  errors: Partial<Record<keyof TechnicianVisitDraft, string>>;
} {
  const errors: Partial<Record<keyof TechnicianVisitDraft, string>> = {};

  const teamExists = APP_CONFIG.technicianDispatch.regionalTeams.some(
    (t) => t.id === draft.teamId
  );
  if (!teamExists) {
    errors.teamId = 'Select a certified regional technician team.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.preferredDateIso)) {
    errors.preferredDateIso = 'Select a valid visit date (YYYY-MM-DD).';
  } else {
    const todayIso = formatIsoDateUtc(referenceDate);
    if (draft.preferredDateIso < todayIso) {
      errors.preferredDateIso = `Visit date must be on or after ${todayIso}.`;
    }
  }

  if (!VALID_TIME_SLOTS.has(draft.timeSlot)) {
    errors.timeSlot = 'Choose an available technician arrival time window.';
  }

  const trimmedName = draft.contactName.trim();
  if (trimmedName.length < 2) {
    errors.contactName = 'Enter the FPO site operator or manager name (at least 2 characters).';
  }

  const digitsOnly = draft.contactPhone.replace(/\D/g, '');
  if (digitsOnly.length < 10 || digitsOnly.length > 15) {
    errors.contactPhone = 'Enter a valid 10-digit mobile or dispatch phone number.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Creates a confirmed `ScheduledTechnicianVisit` ticket from a validated draft,
 * live maintenance alert, and active FPO telemetry snapshot.
 *
 * @param params - Validated draft, alert metadata, degradation warnings, and telemetry.
 * @returns Confirmed `ScheduledTechnicianVisit` object with ticket ID and mailto link.
 */
export function createTechnicianVisitBooking(params: {
  draft: TechnicianVisitDraft;
  alert: CommandCenterMaintenanceAlert;
  degradation: BatteryDegradationForecast;
  telemetry: TelemetrySnapshot;
  referenceDate?: Date;
}): ScheduledTechnicianVisit {
  const referenceDate = params.referenceDate ?? new Date();
  logFunctionCall('createTechnicianVisitBooking', {
    fpoName: params.telemetry.fpoName,
    teamId: params.draft.teamId,
    preferredDateIso: params.draft.preferredDateIso,
    timeSlot: params.draft.timeSlot,
  });

  const team =
    APP_CONFIG.technicianDispatch.regionalTeams.find((t) => t.id === params.draft.teamId) ??
    APP_CONFIG.technicianDispatch.regionalTeams[0];

  const dateCompact = params.draft.preferredDateIso.replace(/-/g, '');
  const hashSeed = `${params.telemetry.fpoName}|${params.draft.preferredDateIso}|${params.draft.timeSlot}|${params.draft.contactPhone}`;
  let checksum = 0;
  for (let i = 0; i < hashSeed.length; i += 1) {
    checksum = (checksum * 31 + hashSeed.charCodeAt(i)) % 900;
  }
  const ticketSuffix = String(100 + checksum);
  const ticketId = `GS-BMS-${dateCompact}-${ticketSuffix}`;

  const breachedThresholds = params.degradation.dischargeThresholdWarnings.map(
    (w) => `${w.title} (${w.measuredValue})`
  );

  const mailtoDispatchHref = buildTechnicianDispatchMailto({
    fpoName: params.telemetry.fpoName,
    district: params.telemetry.district,
    daysToMaintenance: params.alert.daysToMaintenance,
    recommendedByDateLabel: params.alert.recommendedByDateLabel,
    batteryCapacityKwh: params.telemetry.batteryCapacityKwh,
    ambientTempC: params.telemetry.ambientTempC,
    breachTitles: breachedThresholds,
    ticketId,
    preferredDateIso: params.draft.preferredDateIso,
    timeSlot: params.draft.timeSlot,
    teamName: team.name,
    contactName: params.draft.contactName.trim(),
    contactPhone: params.draft.contactPhone.trim(),
    siteNotes: params.draft.siteNotes.trim(),
  });

  return {
    ticketId,
    fpoName: params.telemetry.fpoName,
    district: params.telemetry.district,
    teamId: team.id,
    teamName: team.name,
    preferredDateIso: params.draft.preferredDateIso,
    timeSlot: params.draft.timeSlot,
    contactName: sanitizeSingleLine(params.draft.contactName, 80),
    contactPhone: sanitizeSingleLine(params.draft.contactPhone, 30),
    siteNotes: sanitizeSingleLine(params.draft.siteNotes, 300),
    predictedDaysAtBooking: params.alert.daysToMaintenance,
    breachedThresholds,
    bookedAtIso: referenceDate.toISOString(),
    mailtoDispatchHref,
  };
}

/**
 * Generates an RFC 5545 `.ics` iCalendar file payload for a scheduled BMS
 * technician visit so FPO managers can save it to any offline calendar app.
 *
 * @param visit - Confirmed `ScheduledTechnicianVisit` record.
 * @returns Standards-compliant `.ics` string.
 */
export function buildTechnicianVisitIcs(visit: ScheduledTechnicianVisit): string {
  const datePart = visit.preferredDateIso.replace(/-/g, '');
  const [startRaw, endRaw] = visit.timeSlot.split('-');
  const startClock = `${(startRaw ?? '09:00').replace(':', '')}00`;
  const endClock = `${(endRaw ?? '12:00').replace(':', '')}00`;
  const stamp = visit.bookedAtIso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const escapeIcs = (value: string): string =>
    sanitizeSingleLine(value, 240)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');

  const description = [
    `Ticket: ${visit.ticketId}`,
    `Technician Unit: ${visit.teamName}`,
    `Site Contact: ${visit.contactName} (${visit.contactPhone})`,
    `Predicted Maintenance Window: ${visit.predictedDaysAtBooking} days`,
    visit.breachedThresholds.length > 0
      ? `Threshold Breaches: ${visit.breachedThresholds.join(' | ')}`
      : 'Preventive BMS Capacity & Cell Rebalancing Check',
    visit.siteNotes ? `Notes: ${visit.siteNotes}` : '',
  ]
    .filter(Boolean)
    .join('\\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GraminShakti AI//BMS Technician Dispatch//EN',
    'BEGIN:VEVENT',
    `UID:${visit.ticketId}@graminshakti.org`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${datePart}T${startClock}`,
    `DTEND:${datePart}T${endClock}`,
    `SUMMARY:${escapeIcs(`LiFePO4 BMS Maintenance Visit - ${visit.fpoName}`)}`,
    `LOCATION:${escapeIcs(`${visit.fpoName}, ${visit.district}`)}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
