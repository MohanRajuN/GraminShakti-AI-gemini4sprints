/**
 * ============================================================================
 * FEATURE: Realistic Rural Field Meter & Mandi Receipt Canvas Photo Generator
 * ============================================================================
 * Generates crisp, high-resolution PNG data URLs in the browser depicting
 * realistic rural Indian solar inverter LCD displays, cold-room temperature
 * controllers, and mandi crate arrival weighbridge receipts.
 *
 * Use Cases:
 * 1. Allowing live hackathon judges to test real multimodal `gemini-4-hydrogen`
 *    Vision + JSON extraction with one click even when they do not have a
 *    physical inverter or cold-room photo saved on their laptop.
 * 2. Producing authentic PNG images (sent as real `inlineData` to Gemini Vision)
 *    with crisp LCD segments, Indian APMC receipt typography, and legible
 *    telemetry numbers.
 * ============================================================================
 */

import type { SampleFieldPhotoSpec } from '../types/graminshakti';
import { logFunctionCall } from './logger';

/**
 * Renders a realistic sample field capture PNG data URL on an offscreen HTML
 * canvas based on the given SampleFieldPhotoSpec.
 *
 * @param spec - Sample field capture specification (inverter, coldroom, or mandi_receipt).
 * @returns PNG data URL (`data:image/png;base64,...`) ready for display and Gemini Vision upload.
 */
export function generateSampleFieldPhotoDataUrl(spec: SampleFieldPhotoSpec): string {
  logFunctionCall('generateSampleFieldPhotoDataUrl', {
    sampleId: spec.id,
    kind: spec.kind,
  });

  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }

  const { readings } = spec;

  if (spec.kind === 'mandi_receipt') {
    // Paper APMC mandi arrival slip on wooden weighbridge desk
    ctx.fillStyle = '#E2DDD3';
    ctx.fillRect(0, 0, 960, 600);

    // Paper sheet with subtle shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(102, 46, 764, 514);
    ctx.fillStyle = '#FDFBF5';
    ctx.fillRect(94, 38, 764, 514);

    // Top orange APMC header bar
    ctx.fillStyle = '#C2410C';
    ctx.fillRect(94, 38, 764, 62);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('APMC MANDI COLD-CHAIN ARRIVAL SLIP', 124, 78);

    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`FPO HUB : ${readings.fpoName}`, 124, 144);
    ctx.fillText(`CROP    : ${readings.cropLabel.toUpperCase()}`, 124, 186);
    ctx.fillText(`WEIGHT  : ${readings.tonnageMt.toFixed(1)} MT (METRIC TONS)`, 124, 228);
    ctx.fillText(`CHAMBER : ${readings.coldRoomTempC.toFixed(1)} C   |   AMBIENT: ${readings.ambientTempC.toFixed(1)} C`, 124, 270);
    ctx.fillText(`BATTERY : ${readings.batterySocPct}% SOC  |   SOLAR PV: ${readings.solarKw.toFixed(1)} kW`, 124, 312);

    // Divider line
    ctx.strokeStyle = '#94A3B8';
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(124, 348);
    ctx.lineTo(824, 348);
    ctx.stroke();
    ctx.setLineDash([]);

    // Alert stamp
    ctx.strokeStyle = '#B91C1C';
    ctx.lineWidth = 3;
    ctx.strokeRect(124, 378, 700, 74);
    ctx.fillStyle = '#B91C1C';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`DISCOM ALERT: ${readings.alertText}`, 144, 424);

    ctx.fillStyle = '#475569';
    ctx.font = '16px monospace';
    ctx.fillText('WEIGHBRIDGE VERIFIED · GRAM PANCHAYAT SOLAR MICRO-GRID', 124, 510);

    return canvas.toDataURL('image/png');
  }

  // Industrial solar inverter / cold-room digital panel enclosure
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 960, 600);

  // Outer metallic faceplate
  ctx.fillStyle = '#334155';
  ctx.fillRect(42, 34, 876, 532);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 34, 876, 532);

  // Corner mounting bolts
  const bolts = [
    [68, 60],
    [892, 60],
    [68, 540],
    [892, 540],
  ];
  for (const [bx, by] of bolts) {
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brand nameplate
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(
    spec.kind === 'inverter'
      ? 'GRAMIN SOLAR HYBRID INVERTER · 25 kVA'
      : 'COLD-CHAIN DIGITAL THERMOSTAT CONTROLLER',
    102,
    84
  );
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '16px monospace';
  ctx.fillText(readings.fpoName.toUpperCase(), 102, 112);

  // Recessed backlit LCD display
  const lcdBg = spec.kind === 'inverter' ? '#0F2A2A' : '#0B1F33';
  const lcdAccent = spec.kind === 'inverter' ? '#5EEAD4' : '#FDBA74';
  ctx.fillStyle = '#090D16';
  ctx.fillRect(92, 134, 776, 338);
  ctx.fillStyle = lcdBg;
  ctx.fillRect(104, 146, 752, 314);

  // Grid lines inside LCD
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(480, 160);
  ctx.lineTo(480, 386);
  ctx.moveTo(120, 386);
  ctx.lineTo(840, 386);
  ctx.stroke();

  // Left LCD metric block
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('BATTERY STATE OF CHARGE', 132, 186);
  ctx.fillStyle = lcdAccent;
  ctx.font = 'bold 72px monospace';
  ctx.fillText(`${readings.batterySocPct}%`, 132, 266);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '20px monospace';
  ctx.fillText(`SOLAR PV: ${readings.solarKw.toFixed(1)} kW`, 132, 318);
  ctx.fillText(`CROP: ${readings.cropLabel} (${readings.tonnageMt.toFixed(1)} MT)`, 132, 356);

  // Right LCD metric block
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('COLD-ROOM CHAMBER TEMP', 508, 186);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 72px monospace';
  ctx.fillText(`${readings.coldRoomTempC.toFixed(1)}°C`, 508, 266);
  ctx.fillStyle = '#FDBA74';
  ctx.font = '20px monospace';
  ctx.fillText(`AMBIENT OUTSIDE: ${readings.ambientTempC.toFixed(1)}°C`, 508, 318);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText('MODE: HYBRID SOLAR + BATT', 508, 356);

  // Bottom LCD status banner
  ctx.fillStyle = '#F97316';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`! ${readings.alertText}`, 132, 430);

  // Physical status caption bar below LCD
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '15px monospace';
  ctx.fillText('FIELD TELEMETRY DISPLAY · CAPTURED FOR GRAMINSHAKTI AI VISION', 104, 520);

  return canvas.toDataURL('image/png');
}
