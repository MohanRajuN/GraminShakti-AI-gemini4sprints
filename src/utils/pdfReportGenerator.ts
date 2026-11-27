/**
 * ============================================================================
 * FEATURE: Offline PDF Snapshot Generator (`jsPDF`)
 * ============================================================================
 * Renders a structured, print-ready A4 PDF snapshot of the Command Center's
 * current telemetry, engineering impact, visual 36-month LiFePO4 battery
 * health degradation forecast chart & maintenance KPIs, calibrated
 * `gemini-decision-1` Decision Gate & Operator Sign-Off summary, active
 * controllable load schedule, prioritized dispatch directives, and latest
 * Google Search grounded mandi/weather advisory key points with verified web
 * citations for offline field use by rural FPO managers.
 *
 * Use Cases:
 * 1. Triggering instant browser PDF downloads (`Download Report`) with zero
 *    network dependency so FPO managers keep a hard-copy / WhatsApp reference
 *    during feeder outages and low-connectivity shifts.
 * 2. Visualizing unshifted vs. load-shifted battery State-of-Health (SOH %)
 *    degradation curves and 80% preventive maintenance crossing dates directly
 *    inside the offline report using crisp jsPDF vector primitives.
 * 3. Packaging bulleted, verified Google Search grounded mandi & weather key
 *    points alongside live micro-grid load schedules.
 * ============================================================================
 */

import { jsPDF } from 'jspdf';
import { logFunctionCall } from './logger';
import {
  buildFpoReportSnapshot,
  type BuildFpoReportInput,
  type FpoReportSnapshot,
  type ReportBatteryHealthSummary,
  type ReportGroundedAdvisorySummary,
  type ReportShelfLifeExtensionSummary,
} from './pdfReportBuilder';

const MARGIN_X = 14;
const PAGE_WIDTH = 210;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const PAGE_HEIGHT = 297;
const FOOTER_LIMIT_Y = PAGE_HEIGHT - 18;

/**
 * Adds a new page if the vertical cursor is within `neededMm` of the footer
 * margin and returns the updated vertical cursor position.
 *
 * @param doc - Active jsPDF document instance.
 * @param cursorY - Current vertical position in millimeters.
 * @param neededMm - Estimated height required for the next block.
 * @returns Safe vertical cursor Y position.
 */
function ensurePageSpace(doc: jsPDF, cursorY: number, neededMm: number): number {
  if (cursorY + neededMm > FOOTER_LIMIT_Y) {
    doc.addPage();
    return 18;
  }
  return cursorY;
}

/**
 * Draws a crisp section heading bar with an orange accent rule.
 *
 * @param doc - Active jsPDF document instance.
 * @param title - Section title string.
 * @param cursorY - Starting vertical position in mm.
 * @returns Updated vertical cursor position below the section header.
 */
function drawSectionHeader(doc: jsPDF, title: string, cursorY: number): number {
  const y = ensurePageSpace(doc, cursorY, 14);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.roundedRect(MARGIN_X, y, CONTENT_WIDTH, 7.5, 1, 1, 'FD');

  doc.setFillColor(234, 88, 12);
  doc.rect(MARGIN_X, y, 2.2, 7.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title, MARGIN_X + 5, y + 5.1);

  return y + 11;
}

/**
 * Renders a two-column key-value grid table inside the PDF report.
 *
 * @param doc - Active jsPDF document instance.
 * @param rows - Array of `{ label, value }` pairs.
 * @param startY - Starting vertical position in mm.
 * @returns Updated vertical cursor position below the rows.
 */
function drawKeyValueList(
  doc: jsPDF,
  rows: Array<{ label: string; value: string }>,
  startY: number
): number {
  let y = startY;
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const wrappedVal = doc.splitTextToSize(row.value, CONTENT_WIDTH - 62);
    const rowHeight = Math.max(6, wrappedVal.length * 4.2 + 2);
    y = ensurePageSpace(doc, y, rowHeight + 1);

    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(MARGIN_X, y - 3.6, CONTENT_WIDTH, rowHeight, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    doc.text(row.label, MARGIN_X + 2, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(wrappedVal, MARGIN_X + 60, y);

    y += rowHeight;
  }
  return y + 3;
}

/**
 * Draws the visual 36-month LiFePO4 battery health degradation forecast block:
 * a 4-card KPI callout strip, a crisp jsPDF vector SOH trend chart comparing
 * unshifted vs. load-shifted cycling against the 80% preventive maintenance
 * floor, and a recommended technician maintenance action callout.
 *
 * @param doc - Active jsPDF document instance.
 * @param summary - Structured battery degradation metrics and monthly SOH points.
 * @param startY - Starting vertical cursor position in mm.
 * @returns Updated vertical cursor position below the visual block.
 */
function drawBatteryDegradationVisual(
  doc: jsPDF,
  summary: ReportBatteryHealthSummary,
  startY: number
): number {
  // Keep KPI strip + chart + service action note cleanly together on one page
  let y = ensurePageSpace(doc, startY, 84);

  // 1) Four compact KPI summary cards
  const gap = 3;
  const cardW = (CONTENT_WIDTH - gap * 3) / 4;
  const cardH = 16.5;

  const statusAccent: [number, number, number] =
    summary.maintenanceStatus === 'SERVICE_SOON'
      ? [220, 38, 38]
      : summary.maintenanceStatus === 'PLAN_SERVICE'
        ? [217, 119, 6]
        : [15, 118, 110];

  const kpiCards: Array<{
    title: string;
    primary: string;
    subtext: string;
    accent: [number, number, number];
  }> = [
    {
      title: 'UNSHIFTED MAINT DUE',
      primary: summary.baselineMaintenanceDateLabel,
      subtext: `~${summary.baselineMonthsToMaintenance}m | DoD ${summary.baselineDailyDodPct}%`,
      accent: [220, 38, 38],
    },
    {
      title: 'LOAD-SHIFTED MAINT',
      primary: summary.optimizedMaintenanceDateLabel,
      subtext: `+${summary.lifeExtensionMonths} mo life ext.`,
      accent: [109, 40, 217],
    },
    {
      title: 'MONTHLY SOH FADE',
      primary: `${summary.baselineMonthlyFadePct.toFixed(2)}% -> ${summary.optimizedMonthlyFadePct.toFixed(2)}%`,
      subtext: `${summary.optimizedDailyEfc.toFixed(2)} EFC/day shifted`,
      accent: [15, 118, 110],
    },
    {
      title: 'PACK HEALTH STATUS',
      primary: summary.maintenanceStatusLabel,
      subtext: `${summary.thermalStressMultiplier.toFixed(2)}x thermal @ ${summary.ambientTempC.toFixed(0)} C`,
      accent: statusAccent,
    },
  ];

  for (let i = 0; i < kpiCards.length; i += 1) {
    const card = kpiCards[i];
    const x = MARGIN_X + i * (cardW + gap);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cardW, cardH, 1.2, 1.2, 'FD');

    doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.rect(x, y, cardW, 1.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(card.title, x + 2.2, y + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(card.primary, x + 2.2, y + 10.4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    doc.text(card.subtext, x + 2.2, y + 14.5);
  }

  y += cardH + 3.5;

  // 2) Vector 36-Month SOH Trend Chart Frame
  const boxH = 49;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, y, CONTENT_WIDTH, boxH, 1.5, 1.5, 'FD');

  // Chart header & inline legend
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('36-Month LiFePO4 Battery State-of-Health (SOH %) Forecast', MARGIN_X + 3.5, y + 5.3);

  // Legend items right-aligned
  const legendY = y + 4.5;
  const legendStartX = MARGIN_X + 98;

  // Violet solid: Load-Shifted
  doc.setDrawColor(109, 40, 217);
  doc.setLineWidth(0.75);
  doc.setLineDashPattern([], 0);
  doc.line(legendStartX, legendY, legendStartX + 5.5, legendY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.7);
  doc.setTextColor(51, 65, 85);
  doc.text('Load-Shifted', legendStartX + 6.8, legendY + 1);

  // Crimson dashed: Unshifted Baseline
  const leg2X = legendStartX + 27;
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(0.55);
  doc.setLineDashPattern([1.6, 1.1], 0);
  doc.line(leg2X, legendY, leg2X + 5.5, legendY);
  doc.setLineDashPattern([], 0);
  doc.text('Unshifted', leg2X + 6.8, legendY + 1);

  // Amber dashed: 80% Maint Floor
  const leg3X = leg2X + 23;
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.5);
  doc.setLineDashPattern([1.8, 1.2], 0);
  doc.line(leg3X, legendY, leg3X + 5.5, legendY);
  doc.setLineDashPattern([], 0);
  doc.text(`${summary.maintenanceThresholdSohPct}% Maint Floor`, leg3X + 6.8, legendY + 1);

  // Plot geometry
  const plotLeft = MARGIN_X + 12.5;
  const plotRight = MARGIN_X + CONTENT_WIDTH - 4.5;
  const plotTop = y + 9.2;
  const plotBottom = y + boxH - 8.5;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const yMin = 65;
  const yMax = 100;
  const maxMonth = Math.max(1, summary.horizonMonths);

  const mapX = (month: number): number =>
    plotLeft + (Math.max(0, Math.min(maxMonth, month)) / maxMonth) * plotW;
  const mapY = (sohPct: number): number => {
    const clamped = Math.max(yMin, Math.min(yMax, sohPct));
    return plotBottom - ((clamped - yMin) / (yMax - yMin)) * plotH;
  };

  // Shaded maintenance service zone (<80% SOH)
  const thresholdY = mapY(summary.maintenanceThresholdSohPct);
  doc.setFillColor(254, 242, 242);
  doc.rect(plotLeft, thresholdY, plotW, plotBottom - thresholdY, 'F');

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.5);
  doc.setTextColor(185, 28, 28);
  doc.text(
    `Preventive Maintenance & BMS Service Zone (<${summary.maintenanceThresholdSohPct}% SOH)`,
    plotRight - 1.5,
    plotBottom - 1.8,
    { align: 'right' }
  );

  // Horizontal gridlines and Y-axis ticks
  const yTicks = [100, 90, 80, 70, 65];
  for (const tick of yTicks) {
    const gy = mapY(tick);
    if (tick === summary.maintenanceThresholdSohPct) {
      doc.setDrawColor(217, 119, 6);
      doc.setLineWidth(0.5);
      doc.setLineDashPattern([2, 1.3], 0);
      doc.line(plotLeft, gy, plotRight, gy);
      doc.setLineDashPattern([], 0);
    } else {
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(plotLeft, gy, plotRight, gy);
    }

    doc.setFont('helvetica', tick === summary.maintenanceThresholdSohPct ? 'bold' : 'normal');
    doc.setFontSize(6.7);
    doc.setTextColor(
      tick === summary.maintenanceThresholdSohPct ? 180 : 100,
      tick === summary.maintenanceThresholdSohPct ? 83 : 116,
      tick === summary.maintenanceThresholdSohPct ? 9 : 139
    );
    doc.text(`${tick}%`, plotLeft - 1.8, gy + 1.1, { align: 'right' });
  }

  // Vertical gridlines and X-axis month ticks
  const xTickMonths = [0, 6, 12, 18, 24, 30, 36].filter((m) => m <= maxMonth);
  for (const m of xTickMonths) {
    const gx = mapX(m);
    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.2);
    doc.line(gx, plotTop, gx, plotBottom);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    doc.setTextColor(100, 116, 139);
    doc.text(m === 0 ? 'Now' : `+${m}m`, gx, plotBottom + 4.2, { align: 'center' });
  }

  // Outer axes border
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.25);
  doc.line(plotLeft, plotTop, plotLeft, plotBottom);
  doc.line(plotLeft, plotBottom, plotRight, plotBottom);

  // Plot curves
  const pts = summary.monthlyPoints;
  if (pts.length >= 2) {
    // Crimson dashed: Unshifted Baseline SOH curve
    doc.setDrawColor(220, 38, 38);
    doc.setLineWidth(0.55);
    doc.setLineDashPattern([1.8, 1.2], 0);
    for (let i = 1; i < pts.length; i += 1) {
      doc.line(
        mapX(pts[i - 1].month),
        mapY(pts[i - 1].baselineSohPct),
        mapX(pts[i].month),
        mapY(pts[i].baselineSohPct)
      );
    }

    // Violet solid: Load-Shifted Optimized SOH curve
    doc.setLineDashPattern([], 0);
    doc.setDrawColor(109, 40, 217);
    doc.setLineWidth(0.8);
    for (let i = 1; i < pts.length; i += 1) {
      doc.line(
        mapX(pts[i - 1].month),
        mapY(pts[i - 1].optimizedSohPct),
        mapX(pts[i].month),
        mapY(pts[i].optimizedSohPct)
      );
    }

    // Endpoint markers at horizon end
    const lastPt = pts[pts.length - 1];
    doc.setFillColor(220, 38, 38);
    doc.circle(mapX(lastPt.month), mapY(lastPt.baselineSohPct), 0.9, 'F');
    doc.setFillColor(109, 40, 217);
    doc.circle(mapX(lastPt.month), mapY(lastPt.optimizedSohPct), 1.0, 'F');
  }

  // Maintenance threshold crossing drop lines & callouts (when crossing occurs within horizon)
  const baseCrossWithin = summary.baselineMonthsToMaintenance <= maxMonth;
  const optCrossWithin = summary.optimizedMonthsToMaintenance <= maxMonth;

  if (baseCrossWithin) {
    const cx = mapX(summary.baselineMonthsToMaintenance);
    doc.setDrawColor(220, 38, 38);
    doc.setLineWidth(0.35);
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.line(cx, thresholdY, cx, plotBottom);
    doc.setLineDashPattern([], 0);

    doc.setFillColor(220, 38, 38);
    doc.circle(cx, thresholdY, 1.35, 'F');

    const alignRight = cx > plotRight - 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(185, 28, 28);
    doc.text(
      `Unshifted Due: ${summary.baselineMaintenanceDateLabel}`,
      alignRight ? cx - 2 : cx + 2,
      thresholdY + 3.6,
      { align: alignRight ? 'right' : 'left' }
    );
  }

  if (optCrossWithin) {
    const cx = mapX(summary.optimizedMonthsToMaintenance);
    doc.setDrawColor(109, 40, 217);
    doc.setLineWidth(0.35);
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.line(cx, thresholdY, cx, plotBottom);
    doc.setLineDashPattern([], 0);

    doc.setFillColor(109, 40, 217);
    doc.circle(cx, thresholdY, 1.35, 'F');

    const alignRight = cx > plotRight - 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(91, 33, 182);
    doc.text(
      `Shifted Due: ${summary.optimizedMaintenanceDateLabel}`,
      alignRight ? cx - 2 : cx + 2,
      thresholdY - 2.1,
      { align: alignRight ? 'right' : 'left' }
    );
  }

  // Always reset stroke style after vector plotting
  doc.setLineDashPattern([], 0);
  doc.setLineWidth(0.2);

  y += boxH + 3;

  // 3) Recommended Service Action Callout Strip
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  const actionText = `Recommended Maintenance Action: ${summary.recommendedServiceAction}`;
  const actionLines = doc.splitTextToSize(actionText, CONTENT_WIDTH - 6);
  const actionBoxH = Math.max(8, actionLines.length * 3.8 + 3.5);
  y = ensurePageSpace(doc, y, actionBoxH + 2);

  doc.setFillColor(245, 243, 255);
  doc.setDrawColor(221, 214, 254);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, y, CONTENT_WIDTH, actionBoxH, 1.2, 1.2, 'FD');

  doc.setTextColor(59, 7, 100);
  doc.text(actionLines, MARGIN_X + 3, y + 4.4);

  return y + actionBoxH + 4;
}

/**
 * Renders Section 3: Suggested Parameters to Extend Crop Harvest Shelf-Life
 * with a compact shelf-life extension banner and a 4-column target parameter
 * comparison table.
 *
 * @param doc - Active jsPDF document instance.
 * @param summary - Structured crop shelf-life extension summary.
 * @param startY - Starting vertical cursor position in mm.
 * @returns Updated vertical cursor position below the section.
 */
function drawCropShelfLifeParametersSection(
  doc: jsPDF,
  summary: ReportShelfLifeExtensionSummary,
  startY: number
): number {
  let y = ensurePageSpace(doc, startY, 36);
  y = drawSectionHeader(
    doc,
    '3. Suggested Parameters to Extend Crop Harvest Shelf-Life',
    y
  );

  // Highlight banner showing shelf-life extension gain & chilling floor guardrail
  const bannerText = `${summary.cropName} | Spoilage Horizon: ${summary.baselineHoursToSpoilage.toFixed(1)}h -> ${summary.preCooledHoursToSpoilage.toFixed(1)}h (+${summary.holdoverExtensionHours.toFixed(1)}h holdover) | Safe Pre-Cool: ${summary.safePreCoolTargetC.toFixed(1)} C (Chilling Floor ${summary.chillingInjuryFloorC.toFixed(1)} C) | Target RH: ${summary.targetHumidityPctRange}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  const bannerLines = doc.splitTextToSize(bannerText, CONTENT_WIDTH - 6);
  const bannerH = Math.max(8, bannerLines.length * 3.8 + 3.5);
  y = ensurePageSpace(doc, y, bannerH + 12);

  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(153, 246, 228);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, y - 2.6, CONTENT_WIDTH, bannerH, 1.2, 1.2, 'FD');
  doc.setTextColor(17, 94, 89);
  doc.text(bannerLines, MARGIN_X + 3, y + 1.6);
  y += bannerH + 2;

  // 4-column Parameter Table Header
  y = ensurePageSpace(doc, y, 10);
  doc.setFillColor(226, 232, 240);
  doc.rect(MARGIN_X, y - 3.8, CONTENT_WIDTH, 6.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text('Shelf-Life Parameter', MARGIN_X + 2, y);
  doc.text('Current / Baseline', MARGIN_X + 44, y);
  doc.text('Suggested Target', MARGIN_X + 82, y);
  doc.text('Expected Shelf-Life Impact', MARGIN_X + 126, y);
  y += 5.4;

  for (let i = 0; i < summary.parameterRows.length; i += 1) {
    const row = summary.parameterRows[i];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    const paramLines = doc.splitTextToSize(row.parameter, 40);
    const baseLines = doc.splitTextToSize(row.currentBaseline, 36);
    const targetLines = doc.splitTextToSize(row.suggestedTarget, 42);
    const impactLines = doc.splitTextToSize(row.shelfLifeImpact, 54);
    const maxLines = Math.max(
      paramLines.length,
      baseLines.length,
      targetLines.length,
      impactLines.length
    );
    const rowH = Math.max(6.2, maxLines * 3.6 + 2.2);
    y = ensurePageSpace(doc, y, rowH + 1);

    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(MARGIN_X, y - 3.5, CONTENT_WIDTH, rowH, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(paramLines, MARGIN_X + 2, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(baseLines, MARGIN_X + 44, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 118, 110);
    doc.text(targetLines, MARGIN_X + 82, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(impactLines, MARGIN_X + 126, y);

    y += rowH;
  }

  return y + 4;
}

/**
 * Renders Section 4: Genuine Gemini AI Shelf-Life & Cold-Chain Suggestions,
 * showing live model provenance, executive AI strategy, prioritized actionable
 * suggestions with concrete parameter adjustments, and chilling/condensation
 * cautions — or an honest offline notice if live Gemini generation was
 * unavailable.
 *
 * @param doc - Active jsPDF document instance.
 * @param summary - Structured shelf-life extension and AI advisory summary.
 * @param startY - Starting vertical cursor position in mm.
 * @returns Updated vertical cursor position below the section.
 */
function drawGenuineAiSuggestionsSection(
  doc: jsPDF,
  summary: ReportShelfLifeExtensionSummary,
  startY: number
): number {
  let y = ensurePageSpace(doc, startY, 34);
  y = drawSectionHeader(
    doc,
    `4. Genuine Gemini AI Shelf-Life & Cold-Chain Suggestions (${summary.aiModelUsed})`,
    y
  );

  if (!summary.aiAdvisoryAvailable) {
    const notice = summary.aiUnavailableReason || 'Live Gemini AI suggestions unavailable offline.';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const noticeLines = doc.splitTextToSize(notice, CONTENT_WIDTH - 6);
    const boxH = Math.max(9, noticeLines.length * 3.9 + 4);
    y = ensurePageSpace(doc, y, boxH + 2);

    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(253, 230, 138);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGIN_X, y - 2.6, CONTENT_WIDTH, boxH, 1.2, 1.2, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.text(noticeLines, MARGIN_X + 3, y + 1.5);
    return y + boxH + 3;
  }

  // Live provenance metadata ribbon
  const provText = `Generated live via ${summary.aiModelUsed} (${summary.aiDurationMs} ms) | Captured: ${summary.aiGeneratedAtDisplay} | Grounded in active FPO telemetry & crop Q10 physics`;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  const provLines = doc.splitTextToSize(provText, CONTENT_WIDTH - 2);
  y = ensurePageSpace(doc, y, provLines.length * 3.7 + 4);
  doc.text(provLines, MARGIN_X + 1, y);
  y += provLines.length * 3.7 + 2;

  // Executive AI Strategy Box
  if (summary.aiExecutiveGuidance) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.1);
    const execLines = doc.splitTextToSize(
      `AI Strategy: ${summary.aiExecutiveGuidance}`,
      CONTENT_WIDTH - 6
    );
    const execH = Math.max(9, execLines.length * 3.9 + 4);
    y = ensurePageSpace(doc, y, execH + 2);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGIN_X, y - 2.6, CONTENT_WIDTH, execH, 1.2, 1.2, 'FD');
    doc.setTextColor(15, 23, 42);
    doc.text(execLines, MARGIN_X + 3, y + 1.5);
    y += execH + 2.5;
  }

  // Prioritized AI Suggestion Cards
  for (let i = 0; i < summary.aiSuggestions.length; i += 1) {
    const item = summary.aiSuggestions[i];
    const headerStr = `${String(i + 1).padStart(2, '0')}. ${item.title} [${item.priority} | ${item.category}]`;
    const paramStr = `Target Setting: ${item.parameterAdjustment}`;
    const impactStr = `Expected Impact: ${item.expectedShelfLifeImpact}`;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.1);
    const headerLines = doc.splitTextToSize(headerStr, CONTENT_WIDTH - 8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const paramLines = doc.splitTextToSize(paramStr, CONTENT_WIDTH - 10);
    const rationaleLines = doc.splitTextToSize(item.rationale, CONTENT_WIDTH - 10);
    const impactLines = doc.splitTextToSize(impactStr, CONTENT_WIDTH - 10);

    const cardH =
      headerLines.length * 3.9 +
      paramLines.length * 3.7 +
      rationaleLines.length * 3.7 +
      impactLines.length * 3.7 +
      5.2;

    y = ensurePageSpace(doc, y, cardH + 2);

    const accentColor: [number, number, number] =
      item.priority === 'CRITICAL'
        ? [220, 38, 38]
        : item.priority === 'HIGH'
          ? [234, 88, 12]
          : [15, 118, 110];

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.22);
    doc.roundedRect(MARGIN_X, y - 2.6, CONTENT_WIDTH, cardH, 1.1, 1.1, 'FD');

    doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.rect(MARGIN_X, y - 2.6, 1.8, cardH, 'F');

    let innerY = y + 1.3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.1);
    doc.setTextColor(15, 23, 42);
    doc.text(headerLines, MARGIN_X + 4.2, innerY);
    innerY += headerLines.length * 3.9;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.7);
    doc.setTextColor(15, 118, 110);
    doc.text(paramLines, MARGIN_X + 5.2, innerY);
    innerY += paramLines.length * 3.7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);
    doc.setTextColor(51, 65, 85);
    doc.text(rationaleLines, MARGIN_X + 5.2, innerY);
    innerY += rationaleLines.length * 3.7;

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text(impactLines, MARGIN_X + 5.2, innerY);

    y += cardH + 2;
  }

  // Chilling Injury & Condensation Caution Strip
  if (summary.aiChillingWarning) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);
    const warnLines = doc.splitTextToSize(
      `Chilling-Injury & Condensation Caution: ${summary.aiChillingWarning}`,
      CONTENT_WIDTH - 6
    );
    const warnH = Math.max(8, warnLines.length * 3.7 + 3.5);
    y = ensurePageSpace(doc, y, warnH + 2);

    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(254, 202, 202);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGIN_X, y - 2.6, CONTENT_WIDTH, warnH, 1.1, 1.1, 'FD');
    doc.setTextColor(153, 27, 27);
    doc.text(warnLines, MARGIN_X + 3, y + 1.4);
    y += warnH + 2.5;
  }

  return y + 2;
}

/**
 * Renders the latest Google Search grounded mandi & weather advisory key
 * points section with metadata ribbon, bulleted takeaways, optional regional
 * script notice, and verified web citations.
 *
 * @param doc - Active jsPDF document instance.
 * @param advisory - Structured grounded advisory summary.
 * @param startY - Starting vertical cursor position in mm.
 * @returns Updated vertical cursor position below the section.
 */
function drawGroundedAdvisorySection(
  doc: jsPDF,
  advisory: ReportGroundedAdvisorySummary,
  startY: number
): number {
  let y = drawSectionHeader(
    doc,
    '9. Latest Grounded Advisory Key Points (Google Search)',
    startY
  );

  // Metadata ribbon
  const metaText = advisory.available
    ? `${advisory.district} | Commodity: ${advisory.cropName} | Model: ${advisory.modelUsed} | ${advisory.sourcesCount} verified web source(s) | Captured: ${advisory.generatedAtDisplay}`
    : `${advisory.district} | Commodity: ${advisory.cropName} | Status: Live search advisory not yet captured in this session`;
  const metaLines = doc.splitTextToSize(metaText, CONTENT_WIDTH - 2);
  y = ensurePageSpace(doc, y, metaLines.length * 3.8 + 4);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(metaLines, MARGIN_X + 1, y);
  y += metaLines.length * 3.8 + 2.5;

  // Optional notice for non-ASCII vernacular advisories
  if (advisory.nonAsciiNotice) {
    const noticeLines = doc.splitTextToSize(advisory.nonAsciiNotice, CONTENT_WIDTH - 6);
    const noticeH = noticeLines.length * 3.7 + 3.5;
    y = ensurePageSpace(doc, y, noticeH + 2);
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(253, 230, 138);
    doc.setLineWidth(0.25);
    doc.roundedRect(MARGIN_X, y - 3, CONTENT_WIDTH, noticeH, 1, 1, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(146, 64, 14);
    doc.text(noticeLines, MARGIN_X + 3, y + 0.6);
    y += noticeH + 1;
  }

  // Bulleted key points
  for (const point of advisory.keyPoints) {
    const wrapped = doc.splitTextToSize(point, CONTENT_WIDTH - 8);
    const blockH = wrapped.length * 4 + 2.2;
    y = ensurePageSpace(doc, y, blockH);

    // Accent bullet dot
    if (advisory.available) {
      doc.setFillColor(15, 118, 110);
    } else {
      doc.setFillColor(148, 163, 184);
    }
    doc.circle(MARGIN_X + 2.6, y - 1.1, 0.95, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(wrapped, MARGIN_X + 6, y);
    y += blockH;
  }

  // Verified web citations list (compact inline or short URL rows)
  if (advisory.topSources.length > 0) {
    const hasPublicUris = advisory.topSources.some((s) => s.uri.length > 0);
    y = ensurePageSpace(doc, y + 1.5, 10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 118, 110);
    doc.text('Verified Google Search Sources:', MARGIN_X + 1, y);
    y += 4.3;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(71, 85, 105);

    if (!hasPublicUris) {
      const compactSources = advisory.topSources
        .map((src, idx) => `[${idx + 1}] ${src.title}`)
        .join('   |   ');
      const wrappedLine = doc.splitTextToSize(compactSources, CONTENT_WIDTH - 4);
      const blockH = wrappedLine.length * 3.8 + 1.5;
      y = ensurePageSpace(doc, y, blockH);
      doc.text(wrappedLine, MARGIN_X + 2.5, y);
      y += blockH;
    } else {
      for (let i = 0; i < advisory.topSources.length; i += 1) {
        const src = advisory.topSources[i];
        const citationLine = `[${i + 1}] ${src.title}${src.uri ? ` (${src.uri})` : ''}`;
        const wrappedSrc = doc.splitTextToSize(citationLine, CONTENT_WIDTH - 4);
        const srcH = wrappedSrc.length * 3.6 + 1.2;
        y = ensurePageSpace(doc, y, srcH);
        doc.text(wrappedSrc, MARGIN_X + 2.5, y);
        y += srcH;
      }
    }
  }

  return y + 3;
}

/**
 * Constructs the complete `jsPDF` document instance and structured snapshot
 * data without triggering browser download side-effects (useful for both
 * browser download execution and headless/server inspection).
 *
 * @param input - Current Command Center state objects.
 * @returns Object containing the built `jsPDF` instance and `FpoReportSnapshot`.
 */
export function buildFpoSnapshotPdfDocument(input: BuildFpoReportInput): {
  doc: jsPDF;
  snapshot: FpoReportSnapshot;
} {
  logFunctionCall('buildFpoSnapshotPdfDocument', {
    fpoName: input.telemetry.fpoName,
    hasBatteryDegradation: Boolean(input.batteryDegradation),
    hasDecisionGate: Boolean(input.decisionGate),
    hasAgentResult: Boolean(input.agentResult),
    hasGroundedAdvisory: Boolean(input.groundedAdvisory),
  });

  const snapshot = buildFpoReportSnapshot(input);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Top dark header banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, PAGE_WIDTH, 32, 'F');

  doc.setFillColor(234, 88, 12);
  doc.rect(0, 32, PAGE_WIDTH, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('GraminShakti AI', MARGIN_X, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Offline FPO Micro-Grid & Cold-Chain Operations Snapshot', MARGIN_X, 18.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `${snapshot.fpoName} | ${snapshot.district} | Generated: ${snapshot.generatedAtDisplay}`,
    MARGIN_X,
    25.5
  );

  // Severity badge on top right
  const sevColor: [number, number, number] =
    snapshot.riskSeverity === 'CRITICAL'
      ? [220, 38, 38]
      : snapshot.riskSeverity === 'WATCH'
        ? [217, 119, 6]
        : [15, 118, 110];
  doc.setFillColor(sevColor[0], sevColor[1], sevColor[2]);
  doc.roundedRect(PAGE_WIDTH - MARGIN_X - 38, 8, 38, 9, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(255, 255, 255);
  doc.text(`RISK: ${snapshot.riskSeverity}`, PAGE_WIDTH - MARGIN_X - 19, 13.7, {
    align: 'center',
  });

  let y = 41;

  // Section 1: Live Telemetry Snapshot
  y = drawSectionHeader(doc, '1. Live Micro-Grid & Cold-Chain Telemetry Snapshot', y);
  y = drawKeyValueList(doc, snapshot.telemetryRows, y);

  // Section 2: Engineering Spoilage & Diesel Impact
  y = drawSectionHeader(doc, '2. Projected Spoilage Protection & Diesel Savings', y);
  y = drawKeyValueList(doc, snapshot.impactRows, y);

  // Section 3: Suggested Parameters to Extend Crop Harvest Shelf-Life
  y = drawCropShelfLifeParametersSection(doc, snapshot.shelfLifeExtensionSummary, y);

  // Section 4: Genuine Gemini AI Shelf-Life & Cold-Chain Suggestions
  y = drawGenuineAiSuggestionsSection(doc, snapshot.shelfLifeExtensionSummary, y);

  // Section 5: Visual Battery Health Degradation Forecast
  y = drawSectionHeader(
    doc,
    '5. Battery Health Degradation Forecast & Visual Maintenance Summary',
    y
  );
  y = drawBatteryDegradationVisual(doc, snapshot.batteryHealthSummary, y);

  // Section 6: Calibrated Decisions Gate Summary (keep heading + summary block together)
  y = ensurePageSpace(doc, y, 42);
  y = drawSectionHeader(
    doc,
    `6. Calibrated Decisions Gate Summary (${snapshot.decisionGateSummary.modelUsed})`,
    y
  );
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const gateMetaLines = doc.splitTextToSize(
    `${snapshot.decisionGateSummary.latencyLabel} | Operator Approval: ${snapshot.decisionGateSummary.approvalStatusLabel} - ${snapshot.decisionGateSummary.approvalNote}`,
    CONTENT_WIDTH
  );
  y = ensurePageSpace(doc, y, gateMetaLines.length * 4 + 4);
  doc.text(gateMetaLines, MARGIN_X + 1, y);
  y += gateMetaLines.length * 4 + 3;
  y = drawKeyValueList(doc, snapshot.decisionGateSummary.metrics, y);

  // Section 7: Active Controllable Load Schedule
  y = drawSectionHeader(doc, '7. Active Controllable Micro-Grid Load Schedule', y);
  const budgetLine = `Outage Available: ${snapshot.loadScheduleSummary.availableCapacityKw} kW | Demand: ${snapshot.loadScheduleSummary.baselineDemandKw} kW -> ${snapshot.loadScheduleSummary.optimizedDemandKw} kW | Headroom: ${snapshot.loadScheduleSummary.headroomMarginKw >= 0 ? '+' : ''}${snapshot.loadScheduleSummary.headroomMarginKw} kW (${snapshot.loadScheduleSummary.gridStableLabel})`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.3);
  doc.setTextColor(15, 118, 110);
  y = ensurePageSpace(doc, y, 8);
  doc.text(budgetLine, MARGIN_X + 1, y);
  y += 6;

  // Table header
  y = ensurePageSpace(doc, y, 10);
  doc.setFillColor(226, 232, 240);
  doc.rect(MARGIN_X, y - 3.8, CONTENT_WIDTH, 6.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('Feeder Load', MARGIN_X + 2, y);
  doc.text('Rated', MARGIN_X + 51, y);
  doc.text('Action', MARGIN_X + 68, y);
  doc.text('Priority', MARGIN_X + 93, y);
  doc.text('Window', MARGIN_X + 112, y);
  doc.text('Rationale', MARGIN_X + 143, y);
  y += 5.5;

  for (let i = 0; i < snapshot.loadScheduleSummary.rows.length; i += 1) {
    const slot = snapshot.loadScheduleSummary.rows[i];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    const loadNameLines = doc.splitTextToSize(slot.loadName, 47);
    const timeWindowLines = doc.splitTextToSize(slot.timeWindow, 29);
    const rationaleLines = doc.splitTextToSize(slot.rationale, 38);
    const lineCount = Math.max(
      loadNameLines.length,
      timeWindowLines.length,
      rationaleLines.length
    );
    const rowH = Math.max(6.2, lineCount * 3.7 + 2.2);
    y = ensurePageSpace(doc, y, rowH + 1);

    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(MARGIN_X, y - 3.5, CONTENT_WIDTH, rowH, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(15, 23, 42);
    doc.text(loadNameLines, MARGIN_X + 2, y);

    doc.setFont('helvetica', 'normal');
    doc.text(slot.ratedKw, MARGIN_X + 51, y);
    doc.text(slot.action, MARGIN_X + 68, y);
    doc.text(slot.priority, MARGIN_X + 93, y);
    doc.text(timeWindowLines, MARGIN_X + 112, y);

    doc.setTextColor(71, 85, 105);
    doc.text(rationaleLines, MARGIN_X + 143, y);

    y += rowH;
  }
  y += 4;

  // Section 8: Operator Dispatch Plan
  y = drawSectionHeader(doc, '8. Operator Action Plan & Dispatch Directives', y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  const headlineLines = doc.splitTextToSize(snapshot.dispatchSummary.headline, CONTENT_WIDTH);
  y = ensurePageSpace(doc, y, headlineLines.length * 4.5 + 8);
  doc.text(headlineLines, MARGIN_X + 1, y);
  y += headlineLines.length * 4.5 + 1.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(
    snapshot.dispatchSummary.executiveSummary,
    CONTENT_WIDTH
  );
  y = ensurePageSpace(doc, y, summaryLines.length * 4 + 4);
  doc.text(summaryLines, MARGIN_X + 1, y);
  y += summaryLines.length * 4 + 3;

  for (const card of snapshot.dispatchSummary.cards) {
    const titleStr = `${String(card.stepNumber).padStart(2, '0')}. ${card.title} [${card.priority} | ${card.timeWindow} | ${card.kwImpact}]`;
    const titleLines = doc.splitTextToSize(titleStr, CONTENT_WIDTH - 4);
    const instrLines = doc.splitTextToSize(card.instruction, CONTENT_WIDTH - 6);
    const blockH = (titleLines.length + instrLines.length) * 4 + 4;
    y = ensurePageSpace(doc, y, blockH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(15, 23, 42);
    doc.text(titleLines, MARGIN_X + 2, y);
    y += titleLines.length * 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(instrLines, MARGIN_X + 4, y);
    y += instrLines.length * 3.9 + 2.5;
  }

  // Section 7: Latest Grounded Advisory Key Points & Citations
  y = drawGroundedAdvisorySection(doc, snapshot.groundedAdvisorySummary, y);

  // Footers across all pages
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(MARGIN_X, PAGE_HEIGHT - 13, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `GraminShakti AI Offline Field Report | ${snapshot.fpoName} | Language: ${snapshot.languageLabel}`,
      MARGIN_X,
      PAGE_HEIGHT - 8.5
    );
    doc.text(`Page ${p} of ${pageCount}`, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 8.5, {
      align: 'right',
    });
  }

  return { doc, snapshot };
}

/**
 * Generates and downloads an offline-ready PDF snapshot of the active Command
 * Center telemetry, visual 36-month battery health degradation forecast,
 * calibrated Decision Gate summary, controllable load schedule, and latest
 * grounded advisory key points.
 *
 * @param input - Current Command Center state objects.
 * @returns The generated FpoReportSnapshot metadata (including filename).
 */
export function downloadFpoSnapshotPdf(input: BuildFpoReportInput): FpoReportSnapshot {
  logFunctionCall('downloadFpoSnapshotPdf', {
    fpoName: input.telemetry.fpoName,
    hasBatteryDegradation: Boolean(input.batteryDegradation),
    hasDecisionGate: Boolean(input.decisionGate),
    hasAgentResult: Boolean(input.agentResult),
    hasGroundedAdvisory: Boolean(input.groundedAdvisory),
  });

  const { doc, snapshot } = buildFpoSnapshotPdfDocument(input);
  doc.save(snapshot.filename);
  return snapshot;
}
