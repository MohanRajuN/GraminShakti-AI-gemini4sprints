/**
 * ============================================================================
 * FEATURE: Unit Tests for 15-Day Battery Maintenance Alert & Technician Scheduler
 * ============================================================================
 * Verifies deterministic 15-day alert triggering boundaries, preset reactions,
 * regional technician team ranking, strict form validation, ticket booking,
 * sanitized `mailto:` dispatch URIs, and RFC 5545 `.ics` invite generation.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import { computeBatteryDegradationForecast } from './batteryDegradationModel';
import {
  buildTechnicianVisitIcs,
  createInitialTechnicianVisitDraft,
  createTechnicianVisitBooking,
  evaluateCommandCenterMaintenanceAlert,
  getRegionalTechnicianTeams,
  validateTechnicianVisitRequest,
} from './batteryMaintenanceAlert';
import { evaluateTariffAndSolarWindow } from './solarTariffModel';

const REF_DATE = new Date('2026-11-27T00:00:00Z');

test('15-day automated alert triggers on severe Mandya preset and stays clear on healthy Nashik preset', () => {
  const nashik = APP_CONFIG.fpoPresets[0].telemetry;
  const nashikTariff = evaluateTariffAndSolarWindow({
    batterySocPct: nashik.batterySocPct,
    batteryCapacityKwh: nashik.batteryCapacityKwh,
    solarCapacityKw: nashik.solarCapacityKw,
    solarGenerationKw: nashik.solarGenerationKw,
    outageStartHour: nashik.outageStartHour,
    outageDurationHours: nashik.outageDurationHours,
    irrigationPumpKw: nashik.irrigationPumpKw,
    grainMillKw: nashik.grainMillKw,
    dieselCostPerLiterInr: nashik.dieselCostPerLiterInr,
    currentHour: nashik.currentHour,
  });
  const nashikDegradation = computeBatteryDegradationForecast({
    hourlyProfile: nashikTariff.hourlyProfile,
    ambientTempC: nashik.ambientTempC,
    batteryCapacityKwh: nashik.batteryCapacityKwh,
    referenceDate: REF_DATE,
  });
  const nashikAlert = evaluateCommandCenterMaintenanceAlert(
    nashikDegradation,
    nashik,
    REF_DATE
  );

  assert.equal(nashikDegradation.maintenanceDueWithin15Days, false);
  assert.equal(nashikAlert.isTriggered, false);
  assert.equal(nashikAlert.urgencyTier, 'CLEAR');

  const mandya = APP_CONFIG.fpoPresets[1].telemetry;
  const mandyaTariff = evaluateTariffAndSolarWindow({
    batterySocPct: mandya.batterySocPct,
    batteryCapacityKwh: mandya.batteryCapacityKwh,
    solarCapacityKw: mandya.solarCapacityKw,
    solarGenerationKw: mandya.solarGenerationKw,
    outageStartHour: mandya.outageStartHour,
    outageDurationHours: mandya.outageDurationHours,
    irrigationPumpKw: mandya.irrigationPumpKw,
    grainMillKw: mandya.grainMillKw,
    dieselCostPerLiterInr: mandya.dieselCostPerLiterInr,
    currentHour: mandya.currentHour,
  });
  const mandyaDegradation = computeBatteryDegradationForecast({
    hourlyProfile: mandyaTariff.hourlyProfile,
    ambientTempC: mandya.ambientTempC,
    batteryCapacityKwh: mandya.batteryCapacityKwh,
    referenceDate: REF_DATE,
  });
  const mandyaAlert = evaluateCommandCenterMaintenanceAlert(
    mandyaDegradation,
    mandya,
    REF_DATE
  );

  assert.equal(mandyaDegradation.maintenanceDueWithin15Days, true);
  assert.equal(mandyaAlert.isTriggered, true);
  assert.ok(mandyaAlert.daysToMaintenance <= 15);
  assert.equal(mandyaAlert.thresholdDays, 15);
  assert.equal(mandyaAlert.scheduleAnchorHref, '#schedule-technician-visit');
  assert.ok(mandyaAlert.mailtoDispatchHref.startsWith('mailto:'));
});

test('15-day alert boundary triggers at exactly 15 days and clears at 16 days', () => {
  const telemetry = APP_CONFIG.fpoPresets[0].telemetry;
  const tariff = evaluateTariffAndSolarWindow({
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
  const baseForecast = computeBatteryDegradationForecast({
    hourlyProfile: tariff.hourlyProfile,
    ambientTempC: telemetry.ambientTempC,
    batteryCapacityKwh: telemetry.batteryCapacityKwh,
    referenceDate: REF_DATE,
  });

  const at15 = evaluateCommandCenterMaintenanceAlert(
    { ...baseForecast, baselineDaysToMaintenance: 15, maintenanceDueWithin15Days: true },
    telemetry,
    REF_DATE
  );
  const at16 = evaluateCommandCenterMaintenanceAlert(
    { ...baseForecast, baselineDaysToMaintenance: 16, maintenanceDueWithin15Days: false },
    telemetry,
    REF_DATE
  );
  const at7 = evaluateCommandCenterMaintenanceAlert(
    { ...baseForecast, baselineDaysToMaintenance: 7, maintenanceDueWithin15Days: true },
    telemetry,
    REF_DATE
  );

  assert.equal(at15.isTriggered, true);
  assert.equal(at15.urgencyTier, 'URGENT_15D');
  assert.equal(at16.isTriggered, false);
  assert.equal(at16.urgencyTier, 'CLEAR');
  assert.equal(at7.isTriggered, true);
  assert.equal(at7.urgencyTier, 'CRITICAL_7D');
});

test('getRegionalTechnicianTeams prioritizes matching district hub first', () => {
  const mandyaTeams = getRegionalTechnicianTeams('Mandya, Karnataka');
  assert.equal(mandyaTeams[0].id, 'team-mandya-kaveri');

  const nashikTeams = getRegionalTechnicianTeams('Nashik, Maharashtra');
  assert.equal(nashikTeams[0].id, 'team-nashik-sahyadri');
});

test('validateTechnicianVisitRequest rejects blank contact fields and past dates, and accepts valid bookings', () => {
  const invalid = validateTechnicianVisitRequest(
    {
      teamId: 'team-mandya-kaveri',
      preferredDateIso: '2026-11-20',
      timeSlot: '09:00-12:00',
      contactName: ' ',
      contactPhone: '12345',
      siteNotes: '',
    },
    REF_DATE
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.preferredDateIso);
  assert.ok(invalid.errors.contactName);
  assert.ok(invalid.errors.contactPhone);

  const valid = validateTechnicianVisitRequest(
    {
      teamId: 'team-mandya-kaveri',
      preferredDateIso: '2026-11-30',
      timeSlot: '09:00-12:00',
      contactName: 'Ramesh Gowda',
      contactPhone: '+91 98450 12345',
      siteNotes: 'Gate opens at 8:30 AM',
    },
    REF_DATE
  );
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('createTechnicianVisitBooking and buildTechnicianVisitIcs generate valid ticket and calendar invite', () => {
  const mandya = APP_CONFIG.fpoPresets[1].telemetry;
  const tariff = evaluateTariffAndSolarWindow({
    batterySocPct: mandya.batterySocPct,
    batteryCapacityKwh: mandya.batteryCapacityKwh,
    solarCapacityKw: mandya.solarCapacityKw,
    solarGenerationKw: mandya.solarGenerationKw,
    outageStartHour: mandya.outageStartHour,
    outageDurationHours: mandya.outageDurationHours,
    irrigationPumpKw: mandya.irrigationPumpKw,
    grainMillKw: mandya.grainMillKw,
    dieselCostPerLiterInr: mandya.dieselCostPerLiterInr,
    currentHour: mandya.currentHour,
  });
  const degradation = computeBatteryDegradationForecast({
    hourlyProfile: tariff.hourlyProfile,
    ambientTempC: mandya.ambientTempC,
    batteryCapacityKwh: mandya.batteryCapacityKwh,
    referenceDate: REF_DATE,
  });
  const alert = evaluateCommandCenterMaintenanceAlert(degradation, mandya, REF_DATE);
  const draft = {
    ...createInitialTechnicianVisitDraft(alert, mandya, null, REF_DATE),
    contactName: 'Ramesh Gowda',
    contactPhone: '+91 98450 12345',
  };

  const booking = createTechnicianVisitBooking({
    draft,
    alert,
    degradation,
    telemetry: mandya,
    referenceDate: REF_DATE,
  });

  assert.match(booking.ticketId, /^GS-BMS-\d{8}-\d{3}$/);
  assert.equal(booking.teamId, 'team-mandya-kaveri');
  assert.ok(booking.mailtoDispatchHref.includes(encodeURIComponent(booking.ticketId)));

  const ics = buildTechnicianVisitIcs(booking);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes(`UID:${booking.ticketId}@graminshakti.org`));
  assert.ok(ics.includes('Kaveri Gramin Banana Collective'));
  assert.ok(ics.includes('END:VCALENDAR'));
});
