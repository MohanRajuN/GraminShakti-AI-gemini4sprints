/**
 * ============================================================================
 * FEATURE: Interactive Three.js 3D Solar Micro-Grid & Cold-Room Digital Twin
 * ============================================================================
 * Renders a full-bleed, real-time PBR Three.js Digital Twin of the active
 * rural Indian FPO Solar Micro-Grid & Cold-Storage Compound:
 *   - Composite 3–12 part procedural `THREE.Group` models (Insulated Cold
 *     Storage with detachable cutaway roof & spinning condenser fans, Tilted
 *     Solar PV Array Banks, LiFePO4 Battery Shed with live SOC% gauge, 3-Phase
 *     Irrigation Pump House + Water Tank, Village Grain Mill Chakki, and
 *     extended rural terrain with natural fence/tree perimeter & horizon fog).
 *   - Studio PBR lighting: `ACESFilmicToneMapping`, `RoomEnvironment` via
 *     `PMREMGenerator`, warm solar directional key light synchronized with
 *     time-of-day, and cool `HemisphereLight` fill.
 *   - Strict Software-WebGL Guard (`isSoftwareGl` via `UNMASKED_RENDERER_WEBGL`):
 *     paces headless/software WebGL via `afterDraw()` (never `setTimeout` right
 *     after `render()`), disables software shadows/antialias while preserving
 *     100% of scene geometry, environment reflections, and lighting.
 *   - Ergonomic Collapsible Bottom Control Dock (`<= 15%` viewport footprint,
 *     solid `rgba` surfaces with zero `backdrop-filter` over WebGL, keyboard
 *     shortcut `H`, and zero pulsating dots).
 *
 * Use Cases:
 * 1. Inspecting live FPO battery SOC, solar generation, thermal cutaway crate
 *    storage, and active vs. deferred feeder lines spatially in 3D.
 * 2. Scrubbing hour-of-day solar lighting and gliding smoothly between
 *    equipment camera presets with exponential damping.
 * ============================================================================
 */

import { ChevronDown, ChevronUp, Layers, Sun } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { APP_CONFIG } from '../config/appConfig';
import { buildMicroGridDigitalTwin } from '../three/microGridBuilder';
import { createProceduralTextureBundle } from '../three/proceduralTextures';
import type {
  LoadScheduleResult,
  SupportedLanguage,
  TelemetrySnapshot,
  ThermalDecayResult,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import { computeMicroGrid3DState } from '../utils/microGrid3DMetrics';
import { getUiCopy } from '../utils/uiTranslations';

type CameraPresetId = 'overview' | 'coldroom' | 'solar' | 'battery' | 'loads';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: {
    label: 'Compound Overview',
    pos: [17, 13.5, 22],
    target: [0, 1.8, -1.5],
  },
  coldroom: {
    label: 'Cold Room',
    pos: [8.4, 9.2, 9.6],
    target: [0.5, 1.4, 0.1],
  },
  solar: {
    label: 'Solar Array',
    pos: [-18.5, 7.2, 9.8],
    target: [-10.5, 1.4, 0.2],
  },
  battery: {
    label: 'Battery Shed',
    pos: [-1.5, 5.2, -1.5],
    target: [-4.2, 1.5, -8.2],
  },
  loads: {
    label: 'Village Loads',
    pos: [21.5, 8.0, 4.0],
    target: [10.2, 1.8, -0.5],
  },
};

// Module-scope scratch vectors for zero GC allocations inside the render loop
const _scratchPos = new THREE.Vector3();
const _scratchTargetPos = new THREE.Vector3();
const _scratchLook = new THREE.Vector3();

interface MicroGrid3DViewProps {
  telemetry: TelemetrySnapshot;
  thermal: ThermalDecayResult;
  loadSchedule: LoadScheduleResult;
  language: SupportedLanguage;
}

/**
 * Probes WebGL2 renderer info to detect software rasterizers (SwiftShader,
 * llvmpipe, WARP) for frame-pacing and cost scaling only.
 *
 * @returns True if software WebGL is detected.
 */
function detectSoftwareWebGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Renders the full-viewport Three.js 3D Rural Micro-Grid & Cold-Room Digital
 * Twin with a compact, collapsible bottom control dock.
 *
 * @param props - Live FPO telemetry, thermal decay result, and load schedule.
 * @returns Interactive 3D digital twin JSX element.
 */
export function MicroGrid3DView({
  telemetry,
  thermal,
  loadSchedule,
  language,
}: MicroGrid3DViewProps) {
  const copy = getUiCopy(language);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [cutawayRoof, setCutawayRoof] = useState<boolean>(false);
  const [hourScrub, setHourScrub] = useState<number>(telemetry.currentHour);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);

  // Sync hour scrub when active FPO preset changes
  useEffect(() => {
    setHourScrub(telemetry.currentHour);
  }, [telemetry.currentHour, telemetry.fpoName]);

  const visualState = useMemo(
    () => computeMicroGrid3DState(telemetry, thermal, loadSchedule, hourScrub),
    [telemetry, thermal, loadSchedule, hourScrub]
  );

  // Mutable refs keep React HUD updates from tearing down the WebGLRenderer
  const visualStateRef = useRef(visualState);
  visualStateRef.current = visualState;

  const cutawayRef = useRef(cutawayRoof);
  cutawayRef.current = cutawayRoof;

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: [number, number, number];
    target: [number, number, number];
  }>({
    active: false,
    pos: CAMERA_PRESETS.overview.pos,
    target: CAMERA_PRESETS.overview.target,
  });

  // Trigger smooth exponentially damped camera glide when preset button clicked
  const handleSelectCameraPreset = (presetId: CameraPresetId) => {
    logFunctionCall('MicroGrid3DView.selectCameraPreset', { presetId });
    setCameraPreset(presetId);
    const preset = CAMERA_PRESETS[presetId];
    cameraGoalRef.current = {
      active: true,
      pos: preset.pos,
      target: preset.target,
    };
  };

  // Keyboard shortcut 'H' toggles collapsible bottom control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Mount Three.js WebGLRenderer & PBR Scene ONCE (never rebuilt on HUD state updates)
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 680;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(visualStateRef.current.skyHex);
    scene.fog = new THREE.FogExp2(visualStateRef.current.fogHex, 0.012);

    // Mandatory studio RoomEnvironment via PMREMGenerator on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 220);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 6;
    controls.maxDistance = 48;
    controls.update();

    // Cancel scripted camera glide immediately when user drags controls
    const onControlStart = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Balanced warm/cool 3-point PBR lighting rig (single tight shadow caster)
    const hemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x7c5e3c, 0.85);
    hemiLight.position.set(0, 35, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
    sunLight.position.set(16, 24, 14);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rimLight.position.set(-18, 12, -16);
    scene.add(rimLight);

    // Build 100% procedural textures and composite multi-part digital twin
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const textures = createProceduralTextureBundle(maxAnisotropy);
    const twin = buildMicroGridDigitalTwin(textures, !isSoftwareGl);
    scene.add(twin.rootGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1280;
      const h = container.clientHeight || 680;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Animation loop paced properly for both GPU (60fps rAF) and software WebGL (afterDraw)
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsedSec = 0;
    let roofLiftCurrent = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      elapsedSec += dt;

      const st = visualStateRef.current;

      // Smoothly update solar key light & horizon-matched sky/fog
      sunLight.position.x = THREE.MathUtils.damp(sunLight.position.x, st.sunPosition.x, 5, dt);
      sunLight.position.y = THREE.MathUtils.damp(sunLight.position.y, st.sunPosition.y, 5, dt);
      sunLight.position.z = THREE.MathUtils.damp(sunLight.position.z, st.sunPosition.z, 5, dt);
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, st.sunIntensity, 5, dt);

      if (scene.background instanceof THREE.Color) {
        scene.background.setHex(st.skyHex);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(st.fogHex);
      }

      // Live battery SOC vertical gauge & thermal status beacon color
      twin.batteryFillMesh.scale.y = THREE.MathUtils.damp(
        twin.batteryFillMesh.scale.y,
        st.batteryFillRatio,
        6,
        dt
      );
      twin.batteryFillMat.color.setHex(st.batteryColorHex);
      twin.batteryFillMat.emissive.setHex(st.batteryColorHex);

      twin.thermalBeaconMat.color.setHex(st.thermalBeaconHex);
      twin.thermalBeaconMat.emissive.setHex(st.thermalBeaconHex);

      // Solar & Deferrable village load conduit emissive feedback
      twin.solarConduitMat.emissiveIntensity = 0.15 + st.solarPanelGlowRatio * 0.9;
      twin.irrigationLineMat.emissiveIntensity = st.irrigationActive ? 0.85 : 0.04;
      twin.irrigationLineMat.color.setHex(st.irrigationActive ? 0x0284c7 : 0x64748b);
      twin.millLineMat.emissiveIntensity = st.grainMillActive ? 0.85 : 0.04;
      twin.millLineMat.color.setHex(st.grainMillActive ? 0xea580c : 0x64748b);

      // Spin cold-room condenser fans proportional to compressor boost
      for (const fan of twin.evaporatorFans) {
        fan.rotation.x += dt * st.compressorFanSpeed;
      }

      // Smooth cutaway roof lift using exponential damping
      const roofLiftGoal = cutawayRef.current ? 3.2 : 0;
      roofLiftCurrent = THREE.MathUtils.damp(roofLiftCurrent, roofLiftGoal, 6, dt);
      twin.coldRoomRoofGroup.position.y = roofLiftCurrent;

      // Advance energy flow pulses along active conduit curves (zero allocations)
      for (const pulse of twin.energyPulses) {
        const isActive =
          pulse.channel === 'solar'
            ? st.solarPanelGlowRatio > 0.08
            : pulse.channel === 'coldroom'
              ? true
              : pulse.channel === 'irrigation'
                ? st.irrigationActive
                : st.grainMillActive;
        pulse.mesh.visible = isActive;
        if (isActive) {
          const t = (elapsedSec * pulse.speed + pulse.phase) % 1;
          pulse.curve.getPointAt(t, _scratchPos);
          pulse.mesh.position.copy(_scratchPos);
        }
      }

      // Exponentially damped camera preset transition
      if (cameraGoalRef.current.active) {
        _scratchTargetPos.set(...cameraGoalRef.current.pos);
        _scratchLook.set(...cameraGoalRef.current.target);
        const alpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_scratchTargetPos, alpha);
        controls.target.lerp(_scratchLook, alpha);
        if (
          camera.position.distanceTo(_scratchTargetPos) < 0.08 &&
          controls.target.distanceTo(_scratchLook) < 0.08
        ) {
          cameraGoalRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      window.removeEventListener('resize', handleResize);
      twin.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const crop = APP_CONFIG.crops[telemetry.cropType];

  return (
    <section
      aria-label={copy.twin3d.title}
      className="relative w-full h-[calc(100dvh-6rem)] lg:h-[calc(100dvh-4rem)] min-h-[520px] bg-slate-900 overflow-hidden"
      data-testid="microgrid-3d-viewport"
      data-camera-preset={cameraPreset}
      data-cutaway={cutawayRoof ? 'open' : 'closed'}
    >
      {/* Dedicated isolated WebGL canvas container (zero sibling React churn inside) */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {webglUnavailable && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 text-slate-200 p-6 text-center text-sm">
          WebGL2 rendering is unavailable in this browser context.
        </div>
      )}

      {/* Minimal Top-Left Spec Badge (solid rgba, NO backdrop-filter over WebGL, NO pulsating dots) */}
      <div
        className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10 max-w-[calc(100vw-1.5rem)] sm:max-w-md rounded-xl border border-slate-700/80 px-3.5 py-2.5 text-slate-100 pointer-events-auto"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
      >
        <p className="text-xs font-semibold text-white tracking-tight truncate">
          {telemetry.fpoName} · {copy.twin3d.title}
        </p>
        <p className="text-[11px] font-mono tabular-nums text-slate-300 mt-0.5">
          {telemetry.batterySocPct}% · {telemetry.solarGenerationKw.toFixed(1)} kW · {telemetry.coldRoomTempC.toFixed(1)}°C ({crop.namesVernacular[language]})
        </p>
      </div>

      {/* Unified Collapsible Bottom Control Dock (<= 15% viewport footprint, solid rgba, NO backdrop-filter) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(860px,calc(100vw-1.5rem))] flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => {
            logFunctionCall('MicroGrid3DView.toggleDock', { nextOpen: !dockOpen });
            setDockOpen((prev) => !prev);
          }}
          aria-expanded={dockOpen}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg border border-b-0 border-slate-700 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.94)' }}
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.twin3d.hideDock} (H)</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copy.twin3d.showControls} (H)</span>
            </>
          )}
        </button>

        {dockOpen && (
          <div
            className="pointer-events-auto w-full rounded-xl border border-slate-700 px-3.5 py-2.5 text-slate-100 shadow-xl flex flex-wrap items-center justify-between gap-2.5"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.94)' }}
          >
            {/* Camera View Presets */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={copy.twin3d.title}>
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => handleSelectCameraPreset(presetId)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    cameraPreset === presetId
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {copy.twin3d.presets[presetId]}
                </button>
              ))}
            </div>

            {/* Solar Time-of-Day Scrub + Thermal Roof Cutaway */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-200">
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums whitespace-nowrap">
                  {String(Math.floor(hourScrub)).padStart(2, '0')}:00
                </span>
                <input
                  type="range"
                  aria-label={copy.twin3d.hourLabel}
                  min={5}
                  max={21}
                  step={1}
                  value={hourScrub}
                  onChange={(e) => setHourScrub(Number(e.target.value))}
                  className="w-20 sm:w-24 cursor-pointer"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  logFunctionCall('MicroGrid3DView.toggleCutaway', { next: !cutawayRoof });
                  setCutawayRoof((prev) => !prev);
                }}
                aria-pressed={cutawayRoof}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  cutawayRoof
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{cutawayRoof ? copy.twin3d.cutawayOn : copy.twin3d.cutawayOff}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
