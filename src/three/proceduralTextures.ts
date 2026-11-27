/**
 * ============================================================================
 * FEATURE: Procedural PBR Canvas Textures for 3D Solar Micro-Grid Twin
 * ============================================================================
 * Synthesizes 100% procedural `THREE.CanvasTexture` color maps, linear bump/
 * roughness maps, and soft radial contact-shadow textures on offscreen HTML5
 * canvases so the Three.js digital twin has crisp metallic/photovoltaic micro-
 * detail with zero external texture or `.hdr` network requests (zero 404s).
 *
 * Use Cases:
 * 1. Generating realistic monocrystalline solar PV cell grids with silver
 *    busbars and `SRGBColorSpace` + max anisotropy for grazing-angle sharpness.
 * 2. Generating insulated corrugated steel cladding bump/color textures for
 *    rural cold-storage chambers.
 * 3. Generating compacted Deccan agricultural soil & concrete courtyard
 *    textures plus soft radial contact shadows beneath grounded structures.
 * ============================================================================
 */

import * as THREE from 'three';

export interface ProceduralTextureBundle {
  solarColorMap: THREE.CanvasTexture;
  solarRoughnessMap: THREE.CanvasTexture;
  corrugatedColorMap: THREE.CanvasTexture;
  corrugatedBumpMap: THREE.CanvasTexture;
  groundColorMap: THREE.CanvasTexture;
  groundBumpMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates a tileable monocrystalline photovoltaic solar panel texture with
 * chamfered dark silicon cells, silver busbars, and hairline sub-fingers.
 *
 * @param maxAnisotropy - Renderer anisotropy cap for grazing-angle crispness.
 * @returns Color (`SRGBColorSpace`) and linear roughness `CanvasTexture` pair.
 */
function createSolarPanelTextures(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Deep monocrystalline navy-indigo silicon backing
  ctx.fillStyle = '#0f2042';
  ctx.fillRect(0, 0, size, size);

  const cols = 6;
  const rows = 10;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = c * cellW;
      const y = r * cellH;
      const grad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
      grad.addColorStop(0, '#132a57');
      grad.addColorStop(0.5, '#0e1f45');
      grad.addColorStop(1, '#17346b');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);

      // Subtle diamond-cut cell corners
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, y, 4, 4);
      ctx.fillRect(x + cellW - 4, y, 4, 4);

      // Fine horizontal collector fingers
      ctx.fillStyle = 'rgba(186, 210, 245, 0.16)';
      for (let f = 8; f < cellH - 4; f += 7) {
        ctx.fillRect(x + 3, y + f, cellW - 6, 1);
      }

      // Twin vertical silver busbars per cell
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + cellW * 0.3, y + 2, 1.8, cellH - 4);
      ctx.fillRect(x + cellW * 0.7, y + 2, 1.8, cellH - 4);
    }
  }

  // White backsheet grid lines
  ctx.strokeStyle = '#dbeafe';
  ctx.lineWidth = 2;
  for (let c = 0; c <= cols; c += 1) {
    ctx.beginPath();
    ctx.moveTo(c * cellW, 0);
    ctx.lineTo(c * cellW, size);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r += 1) {
    ctx.beginPath();
    ctx.moveTo(0, r * cellH);
    ctx.lineTo(size, r * cellH);
    ctx.stroke();
  }

  // Linear roughness map: glassy silicon cells (low roughness), matte backsheet seams (higher roughness)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#282828';
  rctx.fillRect(0, 0, 256, 256);
  rctx.strokeStyle = '#aaaaaa';
  rctx.lineWidth = 2;
  for (let c = 0; c <= cols; c += 1) {
    rctx.beginPath();
    rctx.moveTo((c * 256) / cols, 0);
    rctx.lineTo((c * 256) / cols, 256);
    rctx.stroke();
  }
  for (let r = 0; r <= rows; r += 1) {
    rctx.beginPath();
    rctx.moveTo(0, (r * 256) / rows);
    rctx.lineTo(256, (r * 256) / rows);
    rctx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, roughnessMap };
}

/**
 * Generates corrugated insulated steel cladding color + linear bump textures
 * for the rural cold-storage warehouse walls and galvanized roofs.
 *
 * @param maxAnisotropy - Renderer anisotropy cap.
 * @returns Color (`SRGBColorSpace`) and linear bump `CanvasTexture` pair.
 */
function createCorrugatedCladdingTextures(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const ribWidth = 16;
  for (let x = 0; x < size; x += 1) {
    const phase = ((x % ribWidth) / ribWidth) * Math.PI * 2;
    const wave = 0.5 + 0.5 * Math.sin(phase);
    const shade = Math.round(224 + wave * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${Math.min(255, shade + 5)})`;
    ctx.fillRect(x, 0, 1, size);

    const bVal = Math.round(90 + wave * 150);
    bctx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
    bctx.fillRect(x, 0, 1, size);
  }

  // Subtle horizontal panel seam
  ctx.fillStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.fillRect(0, 126, size, 2);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(3, 1);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

/**
 * Generates tileable rural agricultural earth & gravel ground textures with
 * deterministic seeded pebble grain (zero external asset URLs).
 *
 * @param maxAnisotropy - Renderer anisotropy cap.
 * @returns Color (`SRGBColorSpace`) and linear bump `CanvasTexture` pair.
 */
function createRuralGroundTextures(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Warm sun-baked Deccan loam base (calibrated for bright PBR solar exposure)
  ctx.fillStyle = '#9e8869';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.5;
    const tone = rand();
    if (tone > 0.72) {
      ctx.fillStyle = 'rgba(104, 122, 74, 0.34)'; // dry grass tuft
    } else if (tone > 0.35) {
      ctx.fillStyle = 'rgba(138, 108, 76, 0.38)'; // ochre gravel
    } else {
      ctx.fillStyle = 'rgba(92, 72, 50, 0.28)'; // dark soil speck
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.round(95 + rand() * 80);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, r, r);
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(16, 16);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

/**
 * Generates a soft radial alpha gradient texture used on contact-shadow planes
 * beneath grounded buildings and equipment.
 *
 * @returns Soft radial shadow `CanvasTexture`.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.12,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Allocates all procedural textures for the 3D Micro-Grid Digital Twin and
 * returns a unified `dispose()` cleanup hook.
 *
 * @param maxAnisotropy - Maximum supported texture anisotropy from WebGLRenderer.
 * @returns ProceduralTextureBundle with all maps and disposal callback.
 */
export function createProceduralTextureBundle(
  maxAnisotropy: number
): ProceduralTextureBundle {
  const solar = createSolarPanelTextures(maxAnisotropy);
  const cladding = createCorrugatedCladdingTextures(maxAnisotropy);
  const ground = createRuralGroundTextures(maxAnisotropy);
  const contactShadowMap = createContactShadowTexture();

  return {
    solarColorMap: solar.colorMap,
    solarRoughnessMap: solar.roughnessMap,
    corrugatedColorMap: cladding.colorMap,
    corrugatedBumpMap: cladding.bumpMap,
    groundColorMap: ground.colorMap,
    groundBumpMap: ground.bumpMap,
    contactShadowMap,
    dispose: () => {
      solar.colorMap.dispose();
      solar.roughnessMap.dispose();
      cladding.colorMap.dispose();
      cladding.bumpMap.dispose();
      ground.colorMap.dispose();
      ground.bumpMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
