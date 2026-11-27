/**
 * ============================================================================
 * FEATURE: HTML5 Canvas 2D Self-Explanatory Walkthrough & Photo Clip Renderer
 * ============================================================================
 * Draws crisp, high-contrast video frames onto an HTML5 `<canvas>` for:
 *   1. The 4-chapter interactive **Self-Explanatory Video Walkthrough Player**
 *      (`renderWalkthroughFrame`), blending smooth Ken-Burns motion over our
 *      generated 16:9 reference illustrations with measured dark scrims,
 *      numbered step callouts, UI target pointers, and bottom captions.
 *   2. The **Field Training Photo-to-Clip Builder** (`renderPhotoClipFrame`),
 *      animating any operator-uploaded site photo (or preset reference visual)
 *      into either `16:9` landscape or `9:16` portrait training clips with
 *      clean headline and caption overlays ready for `.webm` export.
 *
 * Use Cases:
 * 1. Real-time smooth playback in the User Guide tab with zero paid video API
 *    dependency.
 * 2. Exporting shareable offline `.webm` training videos via
 *    `canvas.captureStream()` + `MediaRecorder`.
 * ============================================================================
 */

import type { ClipAspectRatio, WalkthroughChapter } from '../types/graminshakti';
import { getActiveCueForTime } from './operatorGuideContent';

/**
 * Wraps prose text cleanly into lines that fit inside a maximum pixel width
 * for Canvas 2D rendering.
 *
 * @param ctx - Active 2D rendering context with font already set.
 * @param text - Input text to wrap.
 * @param maxWidth - Maximum line width in canvas pixels.
 * @param maxLines - Maximum number of wrapped lines to return.
 * @returns Array of wrapped text lines.
 */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        break;
      }
    }
  }
  if (lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Draws a rounded rectangle path onto a Canvas 2D context.
 *
 * @param ctx - Active 2D rendering context.
 * @param x - Left coordinate.
 * @param y - Top coordinate.
 * @param w - Rectangle width.
 * @param h - Rectangle height.
 * @param r - Corner radius.
 */
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws an image covering the full canvas viewport with smooth Ken-Burns zoom
 * and subtle pan driven by normalized playback progress (`0..1`).
 *
 * @param ctx - Active 2D rendering context.
 * @param img - Loaded HTMLImageElement or null fallback.
 * @param width - Canvas width.
 * @param height - Canvas height.
 * @param progress - Normalized playback progress between 0 and 1.
 */
function drawKenBurnsBackground(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  width: number,
  height: number,
  progress: number
): void {
  if (!img || !img.complete || img.naturalWidth === 0) {
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#0F172A');
    bgGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const zoom = 1.02 + clamped * 0.08;
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const canvasAspect = width / height;

  let drawW: number;
  let drawH: number;
  if (imgAspect > canvasAspect) {
    drawH = height * zoom;
    drawW = drawH * imgAspect;
  } else {
    drawW = width * zoom;
    drawH = drawW / imgAspect;
  }

  const panX = (width - drawW) * (0.35 + clamped * 0.3);
  const panY = (height - drawH) * (0.45 + clamped * 0.1);
  ctx.drawImage(img, panX, panY, drawW, drawH);
}

/**
 * Renders one video frame of a self-explanatory operator walkthrough chapter
 * onto a 16:9 canvas with smooth motion, contrast scrim, step indicator,
 * target UI callout, and bottom captions.
 *
 * @param ctx - Active 2D rendering context.
 * @param width - Canvas width in pixels (e.g. 960 or 1280).
 * @param height - Canvas height in pixels (e.g. 540 or 720).
 * @param chapter - Active `WalkthroughChapter` metadata and cue sequence.
 * @param elapsedSec - Current playback position in seconds.
 * @param loadedImage - Preloaded chapter illustration image.
 */
export function renderWalkthroughFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  chapter: WalkthroughChapter,
  elapsedSec: number,
  loadedImage: HTMLImageElement | null
): void {
  const progress = Math.max(0, Math.min(1, elapsedSec / Math.max(1, chapter.durationSec)));
  const activeCue = getActiveCueForTime(chapter, elapsedSec);
  const cueDuration = Math.max(1, activeCue.endSec - activeCue.startSec);
  const cueLocalProgress = Math.max(
    0,
    Math.min(1, (elapsedSec - activeCue.startSec) / cueDuration)
  );
  // Subtle fade-in for the first 0.35s of each step cue
  const cueAlpha = Math.min(1, cueLocalProgress / 0.12);

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Animated reference visual backdrop
  drawKenBurnsBackground(ctx, loadedImage, width, height, progress);

  // 2. Measured contrast scrims (top + bottom for >=4.5:1 legibility)
  const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.34);
  topScrim.addColorStop(0, 'rgba(15, 23, 42, 0.84)');
  topScrim.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, height * 0.34);

  const bottomScrim = ctx.createLinearGradient(0, height * 0.48, 0, height);
  bottomScrim.addColorStop(0, 'rgba(15, 23, 42, 0)');
  bottomScrim.addColorStop(0.45, 'rgba(15, 23, 42, 0.78)');
  bottomScrim.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, height * 0.48, width, height * 0.52);

  const pad = Math.round(width * 0.038);

  // 3. Top Header Bar (Chapter label + audience context)
  ctx.fillStyle = '#FB923C';
  ctx.font = `600 ${Math.round(height * 0.024)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(
    `GRAMINSHAKTI AI GUIDE · CHAPTER 0${chapter.chapterNumber}`,
    pad,
    pad + Math.round(height * 0.018)
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(height * 0.036)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(chapter.title, pad, pad + Math.round(height * 0.062));

  // Top-right Step Indicator (4 segmented bars)
  const segW = Math.round(width * 0.055);
  const segGap = 8;
  const totalSegW = chapter.cues.length * segW + (chapter.cues.length - 1) * segGap;
  const segStartX = width - pad - totalSegW;
  const segY = pad + 4;

  chapter.cues.forEach((cue, idx) => {
    const x = segStartX + idx * (segW + segGap);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    traceRoundedRect(ctx, x, segY, segW, 6, 3);
    ctx.fill();

    let fillRatio = 0;
    if (elapsedSec >= cue.endSec) {
      fillRatio = 1;
    } else if (elapsedSec >= cue.startSec) {
      fillRatio = (elapsedSec - cue.startSec) / Math.max(0.1, cue.endSec - cue.startSec);
    }
    if (fillRatio > 0) {
      ctx.fillStyle = '#EA580C';
      traceRoundedRect(ctx, x, segY, Math.max(6, segW * fillRatio), 6, 3);
      ctx.fill();
    }
  });

  ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
  ctx.font = `500 ${Math.round(height * 0.022)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.fillText(
    `Step ${activeCue.stepNumber}/${chapter.cues.length} · ${chapter.targetTabLabel}`,
    width - pad,
    segY + 26
  );
  ctx.textAlign = 'left';

  // 4. Active Step Callout Overlay Card (bottom section with smooth entry)
  const slideOffset = (1 - cueAlpha) * 14;
  ctx.globalAlpha = cueAlpha;

  const cardH = Math.round(height * 0.295);
  const cardY = height - pad - cardH - 12 + slideOffset;
  const cardW = width - pad * 2;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.25;
  traceRoundedRect(ctx, pad, cardY, cardW, cardH, 14);
  ctx.fill();
  ctx.stroke();

  // Step number square + step headline
  const innerPad = Math.round(width * 0.024);
  const badgeSize = Math.round(height * 0.062);
  ctx.fillStyle = '#EA580C';
  traceRoundedRect(ctx, pad + innerPad, cardY + innerPad, badgeSize, badgeSize, 9);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(height * 0.032)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(
    `0${activeCue.stepNumber}`,
    pad + innerPad + badgeSize / 2,
    cardY + innerPad + badgeSize * 0.66
  );
  ctx.textAlign = 'left';

  const textStartX = pad + innerPad + badgeSize + 16;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(height * 0.036)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(activeCue.shortTitle, textStartX, cardY + innerPad + badgeSize * 0.44);

  ctx.fillStyle = '#5EEAD4';
  ctx.font = `500 ${Math.round(height * 0.022)}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `Where: ${activeCue.uiTargetHint}   ·   ${activeCue.metricHighlight}`,
    textStartX,
    cardY + innerPad + badgeSize * 0.88
  );

  // Wrapped instructional caption
  ctx.fillStyle = '#E2E8F0';
  ctx.font = `400 ${Math.round(height * 0.028)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const captionLines = wrapCanvasText(
    ctx,
    activeCue.caption,
    cardW - innerPad * 2,
    2
  );
  const lineH = Math.round(height * 0.041);
  captionLines.forEach((line, idx) => {
    ctx.fillText(
      line,
      pad + innerPad,
      cardY + innerPad + badgeSize + 28 + idx * lineH
    );
  });

  ctx.globalAlpha = 1;

  // 5. Bottom linear playback progress rail
  const barY = height - 8;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(0, barY, width, 8);
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(0, barY, width * progress, 8);

  ctx.restore();
}

/**
 * Renders one video frame for the Field Training Photo-to-Clip Builder in
 * either `16:9` landscape or `9:16` portrait format.
 *
 * @param ctx - Active 2D rendering context.
 * @param width - Canvas pixel width.
 * @param height - Canvas pixel height.
 * @param params - Uploaded/selected photo, headline, caption, role tag, aspect ratio, and normalized progress.
 */
export function renderPhotoClipFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: {
    image: HTMLImageElement | null;
    title: string;
    caption: string;
    roleLabel: string;
    aspectRatio: ClipAspectRatio;
    progress: number;
  }
): void {
  const isPortrait = params.aspectRatio === '9:16';
  const progress = Math.max(0, Math.min(1, params.progress));
  const pad = Math.round(Math.min(width, height) * 0.055);

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Animated background photo
  drawKenBurnsBackground(ctx, params.image, width, height, progress);

  // Scrims for legible text
  const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.25);
  topScrim.addColorStop(0, 'rgba(15, 23, 42, 0.8)');
  topScrim.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, height * 0.25);

  const bottomScrim = ctx.createLinearGradient(0, height * 0.5, 0, height);
  bottomScrim.addColorStop(0, 'rgba(15, 23, 42, 0)');
  bottomScrim.addColorStop(0.5, 'rgba(15, 23, 42, 0.82)');
  bottomScrim.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, height * 0.5, width, height * 0.5);

  // Top label
  ctx.fillStyle = '#FB923C';
  ctx.font = `700 ${Math.round(Math.min(width, height) * 0.03)}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `GRAMINSHAKTI AI · ${params.roleLabel.toUpperCase()}`,
    pad,
    pad + Math.round(Math.min(width, height) * 0.025)
  );

  // Bottom instructional panel
  const titleSize = Math.round(Math.min(width, height) * (isPortrait ? 0.056 : 0.052));
  const bodySize = Math.round(Math.min(width, height) * (isPortrait ? 0.038 : 0.034));
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const titleLines = wrapCanvasText(ctx, params.title, width - pad * 2, 2);

  ctx.font = `400 ${bodySize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const bodyLines = wrapCanvasText(ctx, params.caption, width - pad * 2, isPortrait ? 4 : 3);

  const bodyBlockH = bodyLines.length * Math.round(bodySize * 1.42);
  const titleBlockH = titleLines.length * Math.round(titleSize * 1.24);
  const startY = height - pad - 24 - bodyBlockH - titleBlockH - 12;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, pad, startY + (idx + 1) * Math.round(titleSize * 1.2));
  });

  ctx.fillStyle = '#E2E8F0';
  ctx.font = `400 ${bodySize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  bodyLines.forEach((line, idx) => {
    ctx.fillText(
      line,
      pad,
      startY + titleBlockH + 14 + (idx + 1) * Math.round(bodySize * 1.38)
    );
  });

  // Progress rail
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(0, height - 8, width, 8);
  ctx.fillStyle = '#0D9488';
  ctx.fillRect(0, height - 8, width * progress, 8);

  ctx.restore();
}
