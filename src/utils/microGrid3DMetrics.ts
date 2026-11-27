/**
 * ============================================================================
 * FEATURE: Pure 3D Micro-Grid Digital Twin Telemetry Mapping Metrics
 * ============================================================================
 * Converts live GraminShakti AI telemetry (`TelemetrySnapshot`), thermal decay
 * risk, and active controllable load schedule into deterministic physical
 * parameters consumed by the Three.js 3D solar micro-grid & cold-storage
 * scene (`sunPosition`, `thermalBeaconColor`, `batteryFillRatio`,
 * `compressorRpm`, and active/deferred feeder relay flags).
 *
 * Use Cases:
 * 1. Keeping Three.js animation math cleanly decoupled from React components
 *    and verifiable via fast `node:test` unit tests.
 * 2. Translating operator telemetry slider changes (hour of day, SOC %,
 *    cold-room temperature, load-shedding actions) into realistic physical
 *    3D lighting, fan rotation, and power-line flow feedback.
 * ============================================================================
 */

import type {
  LoadScheduleResult,
  TelemetrySnapshot,
  ThermalDecayResult,
} from '../types/graminshakti';

export interface MicroGrid3DVisualState {
  sunPosition: { x: number; y: number; z: number };
  sunIntensity: number;
  skyHex: number;
  fogHex: number;
  solarPanelGlowRatio: number;
  batteryFillRatio: number;
  batteryColorHex: number;
  thermalBeaconHex: number;
  compressorFanSpeed: number;
  irrigationActive: boolean;
  grainMillActive: boolean;
  preCoolBoostActive: boolean;
}

/**
 * Computes solar directional key-light position and warm daylight sky palette
 * from a 24-hour rural Indian clock hour (`0-23`).
 *
 * @param hour - Hour of day in `[0, 23]`.
 * @returns World-space sun position, directional intensity, and sky/fog colors.
 */
export function computeSunLightingForHour(hour: number): {
  sunPosition: { x: number; y: number; z: number };
  sunIntensity: number;
  skyHex: number;
  fogHex: number;
} {
  const clampedHour = Math.max(0, Math.min(23.9, hour));
  // Daylight arc from 06:00 (0 rad) to 18:00 (PI rad)
  const dayFraction = Math.max(0, Math.min(1, (clampedHour - 6) / 12));
  const elevationAngle = Math.sin(dayFraction * Math.PI);
  const azimuthAngle = (dayFraction - 0.5) * Math.PI * 0.9;

  const radius = 28;
  const x = Number((Math.sin(azimuthAngle) * radius).toFixed(2));
  const y = Number((Math.max(4.5, elevationAngle * 24 + 4)).toFixed(2));
  const z = Number((Math.cos(azimuthAngle) * 16).toFixed(2));

  const isNight = clampedHour < 6 || clampedHour >= 19;
  const isGoldenHour = (clampedHour >= 6 && clampedHour <= 8) || (clampedHour >= 16.5 && clampedHour < 19);

  if (isNight) {
    return {
      sunPosition: { x: -12, y: 14, z: 12 },
      sunIntensity: 0.65,
      skyHex: 0x1e293b,
      fogHex: 0x1e293b,
    };
  }
  if (isGoldenHour) {
    return {
      sunPosition: { x, y, z },
      sunIntensity: 1.55,
      skyHex: 0xead6c0,
      fogHex: 0xead6c0,
    };
  }
  return {
    sunPosition: { x, y, z },
    sunIntensity: 1.9,
    skyHex: 0xdbeafe,
    fogHex: 0xdbeafe,
  };
}

/**
 * Derives the complete 3D visual state from live telemetry, thermal decay,
 * and controllable micro-grid load schedule.
 *
 * @param telemetry - Active FPO telemetry snapshot.
 * @param thermal - Active deterministic thermal decay result.
 * @param loadSchedule - Active controllable micro-grid load schedule.
 * @param hourOverride - Optional interactive hour scrub in the 3D dock.
 * @returns MicroGrid3DVisualState for the Three.js digital twin.
 */
export function computeMicroGrid3DState(
  telemetry: TelemetrySnapshot,
  thermal: ThermalDecayResult,
  loadSchedule: LoadScheduleResult,
  hourOverride?: number
): MicroGrid3DVisualState {
  const effectiveHour = hourOverride ?? telemetry.currentHour;
  const lighting = computeSunLightingForHour(effectiveHour);

  const batteryFillRatio = Math.max(0.05, Math.min(1, telemetry.batterySocPct / 100));
  const batteryColorHex =
    telemetry.batterySocPct >= 55
      ? 0x0d9488
      : telemetry.batterySocPct >= 30
        ? 0xd97706
        : 0xdc2626;

  const thermalBeaconHex =
    thermal.riskSeverity === 'CRITICAL'
      ? 0xdc2626
      : thermal.riskSeverity === 'WATCH'
        ? 0xd97706
        : 0x0f766e;

  const solarPanelGlowRatio = Math.max(
    0,
    Math.min(1, telemetry.solarGenerationKw / Math.max(1, telemetry.solarCapacityKw))
  );

  const findSlot = (keyword: string) =>
    loadSchedule.loadDecisions.find((slot) =>
      slot.loadName.toLowerCase().includes(keyword)
    );

  const irrigationSlot = findSlot('irrigation');
  const millSlot = findSlot('mill');
  const preCoolSlot = findSlot('pre-cool') ?? findSlot('compressor');

  const irrigationActive =
    irrigationSlot ? irrigationSlot.action === 'MAINTAIN' || irrigationSlot.action === 'RUN_BOOST' : false;
  const grainMillActive =
    millSlot ? millSlot.action === 'MAINTAIN' || millSlot.action === 'RUN_BOOST' : false;
  const preCoolBoostActive =
    preCoolSlot ? preCoolSlot.action === 'RUN_BOOST' : false;

  const compressorFanSpeed = preCoolBoostActive ? 6.5 : 3.2;

  return {
    ...lighting,
    solarPanelGlowRatio,
    batteryFillRatio,
    batteryColorHex,
    thermalBeaconHex,
    compressorFanSpeed,
    irrigationActive,
    grainMillActive,
    preCoolBoostActive,
  };
}
