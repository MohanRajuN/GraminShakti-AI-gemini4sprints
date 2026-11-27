/**
 * ============================================================================
 * FEATURE: Composite 3–12 Part Procedural 3D Rural Solar Micro-Grid Builder
 * ============================================================================
 * Constructs the interactive Three.js 3D Digital Twin of a rural Indian FPO
 * solar micro-grid and cold-storage compound using composite multi-part
 * `THREE.Group` models (primary silhouettes, secondary architectural details,
 * and bevel/lathe/tube accents) with varied PBR roughness/metalness, bottom-
 * center grounding, radial contact shadows, and `InstancedMesh` batching for
 * repeated fence posts, solar mounting clamps, and agricultural crate stacks.
 *
 * Use Cases:
 * 1. Visualizing the live operational state of the active FPO cold-room,
 *    solar PV array banks, LiFePO4 battery inverter shed, 3-phase irrigation
 *    pump house, and village grain mill chakki in real time.
 * 2. Exposing dynamic handles (`evaporatorFans`, `thermalBeaconMat`,
 *    `batteryBarMesh`, `batteryBarMat`, `irrigationLineMat`, `millLineMat`,
 *    `roofGroup`) so telemetry updates and cutaway inspection never rebuild
 *    the Three.js scene or allocate per-frame GC objects.
 * ============================================================================
 */

import * as THREE from 'three';
import type { ProceduralTextureBundle } from './proceduralTextures';

export interface MicroGridSceneHandles {
  rootGroup: THREE.Group;
  coldRoomRoofGroup: THREE.Group;
  evaporatorFans: THREE.Group[];
  thermalBeaconMat: THREE.MeshStandardMaterial;
  batteryFillMesh: THREE.Mesh;
  batteryFillMat: THREE.MeshStandardMaterial;
  solarConduitMat: THREE.MeshStandardMaterial;
  irrigationLineMat: THREE.MeshStandardMaterial;
  millLineMat: THREE.MeshStandardMaterial;
  energyPulses: Array<{
    mesh: THREE.Mesh;
    curve: THREE.CatmullRomCurve3;
    speed: number;
    phase: number;
    channel: 'solar' | 'coldroom' | 'irrigation' | 'mill';
  }>;
  dispose: () => void;
}

/**
 * Creates a grounded soft radial contact shadow disc sitting cleanly above the
 * courtyard plane (`y = 0.025`) to anchor structures visually without Z-fighting.
 *
 * @param width - Shadow footprint X width.
 * @param depth - Shadow footprint Z depth.
 * @param shadowMap - Radial alpha CanvasTexture.
 * @returns Contact shadow `THREE.Mesh`.
 */
function createContactShadowDisc(
  width: number,
  depth: number,
  shadowMap: THREE.CanvasTexture
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Builds the 10-part insulated rural FPO Cold-Storage Warehouse (`THREE.Group`)
 * with raised concrete plinth, corrugated insulated walls, detachable pitched
 * galvanized roof (for thermal cutaway view), stainless insulated door, dual
 * spinning condenser fans, refrigerant conduit tubes, thermal status beacon,
 * and harvest produce crates inside & on the loading bay.
 *
 * @param textures - Procedural PBR texture bundle.
 * @param castShadow - Whether meshes cast directional shadows (false on software WebGL).
 * @returns Cold-storage group plus dynamic fan/beacon/roof handles.
 */
function buildColdStorageUnit(
  textures: ProceduralTextureBundle,
  castShadow: boolean
): {
  group: THREE.Group;
  roofGroup: THREE.Group;
  fans: THREE.Group[];
  thermalBeaconMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.name = 'ColdStorageCompound';

  // Varied PBR materials (roughness differs by >= 0.25 across adjacent surfaces)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.88,
    metalness: 0.05,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.corrugatedColorMap,
    bumpMap: textures.corrugatedBumpMap,
    bumpScale: 0.06,
    roughness: 0.52,
    metalness: 0.22,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    bumpMap: textures.corrugatedBumpMap,
    bumpScale: 0.04,
    roughness: 0.34,
    metalness: 0.68,
  });
  const trimOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.42,
    metalness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.85,
  });
  const interiorCoolMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.65,
    metalness: 0.1,
  });
  const thermalBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    emissive: 0x0f766e,
    emissiveIntensity: 1.15,
    roughness: 0.18,
    metalness: 0.1,
  });

  // 1. Contact shadow + Concrete Plinth (bottom-center grounded at y = 0)
  group.add(createContactShadowDisc(11.4, 8.2, textures.contactShadowMap));
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.42, 6.2), plinthMat);
  plinth.position.y = 0.21;
  plinth.receiveShadow = true;
  plinth.castShadow = castShadow;
  group.add(plinth);

  // Loading bay concrete ramp
  const rampShape = new THREE.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(1.4, 0);
  rampShape.lineTo(0, 0.42);
  rampShape.closePath();
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, {
    depth: 2.2,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  rampGeo.rotateY(-Math.PI / 2);
  const ramp = new THREE.Mesh(rampGeo, plinthMat);
  ramp.position.set(1.1, 0, 3.1);
  ramp.receiveShadow = true;
  group.add(ramp);

  // 2. Main insulated chamber walls (open-top shell so cutaway reveals crates inside)
  const wallH = 3.4;
  const wallT = 0.26;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.8, wallH, wallT), wallMat);
  backWall.position.set(0, 0.42 + wallH / 2, -2.75);
  backWall.castShadow = castShadow;
  backWall.receiveShadow = true;
  group.add(backWall);

  const frontWallLeft = new THREE.Mesh(new THREE.BoxGeometry(3.2, wallH, wallT), wallMat);
  frontWallLeft.position.set(-2.8, 0.42 + wallH / 2, 2.75);
  frontWallLeft.castShadow = castShadow;
  group.add(frontWallLeft);

  const frontWallRight = new THREE.Mesh(new THREE.BoxGeometry(3.2, wallH, wallT), wallMat);
  frontWallRight.position.set(2.8, 0.42 + wallH / 2, 2.75);
  frontWallRight.castShadow = castShadow;
  group.add(frontWallRight);

  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, wallT), wallMat);
  frontHeader.position.set(0, 0.42 + wallH - 0.425, 2.75);
  group.add(frontHeader);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, 5.76), wallMat);
  leftWall.position.set(-4.27, 0.42 + wallH / 2, 0);
  leftWall.castShadow = castShadow;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, 5.76), wallMat);
  rightWall.position.set(4.27, 0.42 + wallH / 2, 0);
  rightWall.castShadow = castShadow;
  group.add(rightWall);

  // Interior cold floor + stacked harvest crates visible in cutaway view
  const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 5.2), interiorCoolMat);
  innerFloor.position.set(0, 0.46, 0);
  group.add(innerFloor);

  const crateGeo = new THREE.BoxGeometry(0.75, 0.48, 0.56);
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.78,
    metalness: 0.05,
  });
  const cratePositions: Array<[number, number, number]> = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      for (let stack = 0; stack < 2; stack += 1) {
        cratePositions.push([
          -2.8 + col * 1.15,
          0.74 + stack * 0.5,
          -1.6 + row * 0.95,
        ]);
      }
    }
  }
  const crateInstanced = new THREE.InstancedMesh(crateGeo, crateMat, cratePositions.length);
  const dummy = new THREE.Object3D();
  const cTint = new THREE.Color();
  cratePositions.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ((idx % 3) - 1) * 0.04, 0);
    dummy.scale.setScalar(0.95 + (idx % 4) * 0.03);
    dummy.updateMatrix();
    crateInstanced.setMatrixAt(idx, dummy.matrix);
    cTint.setHex(idx % 3 === 0 ? 0xd97706 : idx % 3 === 1 ? 0x15803d : 0xc2410c);
    crateInstanced.setColorAt(idx, cTint);
  });
  crateInstanced.computeBoundingSphere();
  group.add(crateInstanced);

  // 3. Insulated Heavy Cold-Room Door + Stainless Locking Bar + FPO Accent Trim
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.45, 0.18), steelMat);
  doorPanel.position.set(0, 0.42 + 1.24, 2.86);
  doorPanel.castShadow = castShadow;
  group.add(doorPanel);

  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 0.34), trimOrangeMat);
  doorFrameTop.position.set(0, 0.42 + 2.55, 2.82);
  group.add(doorFrameTop);

  const lockBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 10), trimOrangeMat);
  lockBar.position.set(0.72, 0.42 + 1.25, 2.99);
  group.add(lockBar);

  // 4. Exterior Thermal Status Beacon Light Housing
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.18, 16), steelMat);
  beaconBase.position.set(0, 0.42 + 3.02, 2.98);
  beaconBase.rotation.x = Math.PI / 2;
  group.add(beaconBase);

  const beaconDome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), thermalBeaconMat);
  beaconDome.position.set(0, 0.42 + 3.02, 3.1);
  group.add(beaconDome);

  // 5. Pitched Overhanging Roof Group (lifts smoothly in cutaway mode)
  const roofGroup = new THREE.Group();
  const slopeGeo = new THREE.BoxGeometry(9.8, 0.16, 3.7);
  const leftSlope = new THREE.Mesh(slopeGeo, roofMat);
  leftSlope.position.set(0, 4.38, -1.62);
  leftSlope.rotation.x = -0.26;
  leftSlope.castShadow = castShadow;
  roofGroup.add(leftSlope);

  const rightSlope = new THREE.Mesh(slopeGeo, roofMat);
  rightSlope.position.set(0, 4.38, 1.62);
  rightSlope.rotation.x = 0.26;
  rightSlope.castShadow = castShadow;
  roofGroup.add(rightSlope);

  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.22, 0.42), trimOrangeMat);
  ridgeCap.position.set(0, 4.88, 0);
  roofGroup.add(ridgeCap);

  // Front fascia accent stripe
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.22, 0.08), trimOrangeMat);
  fascia.position.set(0, 3.76, 2.91);
  roofGroup.add(fascia);
  group.add(roofGroup);

  // 6. External Dual-Fan Evaporator / Condenser Unit + Refrigerant TubeGeometry Pipes
  const condHousing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.85, 2.6), steelMat);
  condHousing.position.set(4.95, 1.38, -0.4);
  condHousing.castShadow = castShadow;
  group.add(condHousing);

  const condStand = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.46, 2.7), plinthMat);
  condStand.position.set(4.95, 0.23, -0.4);
  group.add(condStand);

  const fans: THREE.Group[] = [];
  const fanBladeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.6,
  });
  const shroudMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.38,
    metalness: 0.72,
  });

  [-0.68, 0.68].forEach((zOff) => {
    const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 10, 20), shroudMat);
    shroud.rotation.y = Math.PI / 2;
    shroud.position.set(5.49, 1.48, -0.4 + zOff);
    group.add(shroud);

    const fanHub = new THREE.Group();
    fanHub.position.set(5.5, 1.48, -0.4 + zOff);
    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), trimOrangeMat);
    centerCap.rotation.z = Math.PI / 2;
    fanHub.add(centerCap);

    for (let b = 0; b < 4; b += 1) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.12), fanBladeMat);
      const angle = (b * Math.PI) / 2;
      blade.position.set(0, Math.cos(angle) * 0.22, Math.sin(angle) * 0.22);
      blade.rotation.x = angle;
      fanHub.add(blade);
    }
    group.add(fanHub);
    fans.push(fanHub);
  });

  // Refrigerant copper/insulated conduit tubes connecting condenser into chamber
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.9, 2.25, -0.9),
    new THREE.Vector3(4.9, 2.85, -0.9),
    new THREE.Vector3(4.35, 2.85, -0.9),
  ]);
  const pipeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(pipeCurve, 14, 0.07, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.3, metalness: 0.85 })
  );
  group.add(pipeMesh);

  return { group, roofGroup, fans, thermalBeaconMat };
}

/**
 * Builds two rows of ground-mounted rural Solar PV Array Banks with galvanized
 * A-frame steel stanchions, beveled aluminum frames, monocrystalline silicon
 * texture, DC combiner box, and instanced clamping hardware.
 *
 * @param textures - Procedural PBR texture bundle.
 * @param castShadow - Whether meshes cast shadows.
 * @returns Composite `THREE.Group` of the solar farm zone.
 */
function buildSolarPvFarm(
  textures: ProceduralTextureBundle,
  castShadow: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SolarPvFarm';

  const steelPostMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.78,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.28,
    metalness: 0.82,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.solarColorMap,
    roughnessMap: textures.solarRoughnessMap,
    roughness: 0.22,
    metalness: 0.35,
  });
  const footingMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
    metalness: 0.05,
  });

  const bankOffsets = [
    { x: -10.5, z: -2.4 },
    { x: -10.5, z: 2.8 },
  ];

  // Instanced concrete footings + aluminum clamp brackets (24+ repeated parts)
  const clampGeo = new THREE.BoxGeometry(0.14, 0.08, 0.14);
  const clampMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  bankOffsets.forEach(({ x, z }) => {
    const bank = new THREE.Group();
    bank.position.set(x, 0, z);

    bank.add(createContactShadowDisc(8.4, 3.8, textures.contactShadowMap));

    // 4 concrete footings & steel stanchion legs per rack
    [-3.1, -1.05, 1.05, 3.1].forEach((lx) => {
      const footFront = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 8), footingMat);
      footFront.position.set(lx, 0.11, 0.85);
      bank.add(footFront);

      const footBack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 8), footingMat);
      footBack.position.set(lx, 0.11, -0.85);
      bank.add(footBack);

      const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.15, 0.11), steelPostMat);
      frontLeg.position.set(lx, 0.68, 0.85);
      frontLeg.castShadow = castShadow;
      bank.add(frontLeg);

      const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.05, 0.11), steelPostMat);
      backLeg.position.set(lx, 1.12, -0.85);
      backLeg.castShadow = castShadow;
      bank.add(backLeg);
    });

    // Horizontal torque rail
    const torqueRail = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.12, 0.12), steelPostMat);
    torqueRail.position.set(0, 1.62, 0);
    bank.add(torqueRail);

    // Tilted solar array deck (frame + 4 modular PV glass faces)
    const deck = new THREE.Group();
    deck.position.set(0, 1.72, 0);
    deck.rotation.x = 0.44;

    const aluBacking = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.08, 2.7), frameMat);
    aluBacking.castShadow = castShadow;
    aluBacking.receiveShadow = true;
    deck.add(aluBacking);

    for (let p = 0; p < 4; p += 1) {
      const px = -2.85 + p * 1.9;
      const pvFace = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.04, 2.52), panelMat);
      pvFace.position.set(px, 0.055, 0);
      deck.add(pvFace);

      // Record clamp locations in world coordinates for InstancedMesh
      [-1.15, 0, 1.15].forEach((cz) => {
        dummy.position.set(x + px + 0.88, 1.78 - cz * 0.42, z + cz * 0.9);
        dummy.rotation.set(0.44, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        clampMatrices.push(dummy.matrix.clone());
      });
    }

    bank.add(deck);
    group.add(bank);
  });

  // InstancedMesh for all 24 aluminum module clamps
  const clampInstanced = new THREE.InstancedMesh(clampGeo, frameMat, clampMatrices.length);
  clampMatrices.forEach((m, idx) => clampInstanced.setMatrixAt(idx, m));
  clampInstanced.computeBoundingSphere();
  group.add(clampInstanced);

  return group;
}

/**
 * Builds the 8-part LiFePO4 Battery & Hybrid Inverter Shed with a dynamic
 * illuminated State-of-Charge (SOC %) level indicator bar.
 *
 * @param textures - Procedural PBR texture bundle.
 * @param castShadow - Whether meshes cast shadows.
 * @returns Battery shed group plus dynamic SOC bar mesh & material handles.
 */
function buildBatteryInverterShed(
  textures: ProceduralTextureBundle,
  castShadow: boolean
): {
  group: THREE.Group;
  batteryFillMesh: THREE.Mesh;
  batteryFillMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.name = 'BatteryInverterShed';
  group.position.set(-4.2, 0, -8.2);

  group.add(createContactShadowDisc(5.6, 4.4, textures.contactShadowMap));

  const padMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, metalness: 0.05 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.55 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.65 });
  const inverterMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });

  // 1. Concrete Pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 3.0), padMat);
  pad.position.y = 0.14;
  pad.receiveShadow = true;
  group.add(pad);

  // 2. Main LiFePO4 Battery Cabinet
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 1.8), cabinetMat);
  cabinet.position.set(-0.55, 1.38, 0);
  cabinet.castShadow = castShadow;
  group.add(cabinet);

  // 3. Ventilated Louver Slats
  const louverMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });
  for (let i = 0; i < 4; i += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.06), louverMat);
    slat.position.set(-0.55, 0.72 + i * 0.22, 0.92);
    group.add(slat);
  }

  // 4. Hybrid Solar Inverter Box mounted alongside cabinet
  const inverter = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.45, 0.85), inverterMat);
  inverter.position.set(1.38, 1.25, 0);
  inverter.castShadow = castShadow;
  group.add(inverter);

  // Inverter LCD bezel accent
  const lcdBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.36, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    })
  );
  lcdBezel.position.set(1.38, 1.48, 0.44);
  group.add(lcdBezel);

  // 5. Overhead Sun-Shade Canopy Roof + Support Pillars
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 3.4), canopyMat);
  canopy.position.set(0, 2.95, 0);
  canopy.rotation.x = 0.1;
  canopy.castShadow = castShadow;
  group.add(canopy);

  [
    [-2.0, -1.3],
    [2.0, -1.3],
    [-2.0, 1.3],
    [2.0, 1.3],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.75, 8), louverMat);
    post.position.set(px, 1.55, pz);
    group.add(post);
  });

  // 6. Dynamic Illuminated Battery SOC Progress Column on front face
  const gaugeHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 1.68, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.5 })
  );
  gaugeHousing.position.set(-1.58, 1.42, 0.92);
  group.add(gaugeHousing);

  const batteryFillMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    emissive: 0x0d9488,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.1,
  });
  // Pivot fill bar from bottom using unit height scaled in Y
  const fillGeo = new THREE.BoxGeometry(0.24, 1.52, 0.09);
  fillGeo.translate(0, 0.76, 0);
  const batteryFillMesh = new THREE.Mesh(fillGeo, batteryFillMat);
  batteryFillMesh.position.set(-1.58, 0.66, 0.94);
  group.add(batteryFillMesh);

  return { group, batteryFillMesh, batteryFillMat };
}

/**
 * Builds the Community Deferrable Loads zone: a 3-Phase Rural Irrigation Pump
 * House with elevated cylindrical water tank (`LatheGeometry`) and a Village
 * Grain Mill (Flour Chakki) outbuilding with conical grain hopper.
 *
 * @param textures - Procedural PBR texture bundle.
 * @param castShadow - Whether meshes cast shadows.
 * @returns Composite `THREE.Group` of the deferrable village loads.
 */
function buildCommunityLoadsZone(
  textures: ProceduralTextureBundle,
  castShadow: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CommunityDeferrableLoads';

  const brickMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85, metalness: 0.04 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.82, metalness: 0.04 });
  const tinRoofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.65 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.25 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.78 });

  // --- Structure A: 3-Phase Irrigation Pump House & Water Tank ---
  const pumpGroup = new THREE.Group();
  pumpGroup.position.set(10.2, 0, -5.6);
  pumpGroup.add(createContactShadowDisc(5.6, 5.2, textures.contactShadowMap));

  const pumpPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 2.8), steelMat);
  pumpPlinth.position.y = 0.12;
  pumpGroup.add(pumpPlinth);

  const pumpBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.9, 2.4), plasterMat);
  pumpBody.position.y = 1.18;
  pumpBody.castShadow = castShadow;
  pumpGroup.add(pumpBody);

  const pumpRoof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.14, 2.8), tinRoofMat);
  pumpRoof.position.y = 2.22;
  pumpRoof.rotation.z = -0.14;
  pumpRoof.castShadow = castShadow;
  pumpGroup.add(pumpRoof);

  // Elevated Water Tank via LatheGeometry
  const tankProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.85, 0.0),
    new THREE.Vector2(0.92, 0.18),
    new THREE.Vector2(0.92, 1.35),
    new THREE.Vector2(0.76, 1.58),
    new THREE.Vector2(0.28, 1.65),
    new THREE.Vector2(0.28, 1.78),
    new THREE.Vector2(0.0, 1.78),
  ];
  const tankMesh = new THREE.Mesh(new THREE.LatheGeometry(tankProfile, 20), tankMat);
  tankMesh.position.set(2.15, 2.05, 0);
  tankMesh.castShadow = castShadow;
  pumpGroup.add(tankMesh);

  // Tank steel support tower legs
  [
    [-0.62, -0.62],
    [0.62, -0.62],
    [-0.62, 0.62],
    [0.62, 0.62],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.1, 8), steelMat);
    leg.position.set(2.15 + lx, 1.05, lz);
    pumpGroup.add(leg);
  });

  // Delivery pipe connecting pump house to tank
  const waterPipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.25, 1.0, 0),
    new THREE.Vector3(1.65, 1.0, 0),
    new THREE.Vector3(1.65, 3.25, 0),
    new THREE.Vector3(2.15, 3.45, 0),
  ]);
  pumpGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(waterPipeCurve, 14, 0.07, 8, false), steelMat)
  );
  group.add(pumpGroup);

  // --- Structure B: Village Grain Mill (Flour Chakki) ---
  const millGroup = new THREE.Group();
  millGroup.position.set(10.5, 0, 4.4);
  millGroup.add(createContactShadowDisc(5.2, 4.8, textures.contactShadowMap));

  const millBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.25, 3.0), brickMat);
  millBase.position.y = 1.125;
  millBase.castShadow = castShadow;
  millGroup.add(millBase);

  const millRoof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 3.5), tinRoofMat);
  millRoof.position.y = 2.38;
  millRoof.rotation.x = 0.12;
  millRoof.castShadow = castShadow;
  millGroup.add(millRoof);

  // Exterior grain silo hopper via LatheGeometry
  const hopperPts = [
    new THREE.Vector2(0.05, 0.0),
    new THREE.Vector2(0.22, 0.35),
    new THREE.Vector2(0.62, 0.95),
    new THREE.Vector2(0.62, 1.55),
    new THREE.Vector2(0.0, 1.82),
  ];
  const hopper = new THREE.Mesh(new THREE.LatheGeometry(hopperPts, 16), steelMat);
  hopper.position.set(-2.35, 0.65, 0.2);
  hopper.castShadow = castShadow;
  millGroup.add(hopper);

  const hopperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.72, 10), steelMat);
  hopperLeg.position.set(-2.35, 0.36, 0.2);
  millGroup.add(hopperLeg);

  group.add(millGroup);

  return group;
}

/**
 * Builds the extended agricultural terrain, courtyard pad, natural perimeter
 * wooden fence (`InstancedMesh`), and multi-part neem/acacia trees so the
 * outdoor compound blends smoothly into horizon fog with zero floating void.
 *
 * @param textures - Procedural PBR texture bundle.
 * @param castShadow - Whether trees cast shadows.
 * @returns Landscape `THREE.Group`.
 */
function buildRuralLandscape(
  textures: ProceduralTextureBundle,
  castShadow: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'RuralLandscape';

  // Extended terrain plane grounded at y = 0
  const groundGeo = new THREE.CircleGeometry(78, 48);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.groundColorMap,
    bumpMap: textures.groundBumpMap,
    bumpScale: 0.05,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // Compacted FPO concrete courtyard apron offset at y = 0.018 (prevents Z-fighting)
  const yardGeo = new THREE.PlaneGeometry(31, 23);
  yardGeo.rotateX(-Math.PI / 2);
  const yardMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc2,
    roughness: 0.9,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const yard = new THREE.Mesh(yardGeo, yardMat);
  yard.position.set(0.2, 0.018, -1.2);
  yard.receiveShadow = true;
  group.add(yard);

  // Natural perimeter agricultural fence posts using InstancedMesh (>20 posts)
  const postCoords: Array<[number, number]> = [];
  for (let x = -16; x <= 16; x += 2.6) {
    postCoords.push([x, -13.5]);
    if (Math.abs(x) > 3.5) postCoords.push([x, 11.2]);
  }
  for (let z = -11; z <= 9; z += 2.6) {
    postCoords.push([-16, z]);
    postCoords.push([16, z]);
  }
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.88, metalness: 0.05 });
  const postsInstanced = new THREE.InstancedMesh(postGeo, postMat, postCoords.length);
  const dummy = new THREE.Object3D();
  postCoords.forEach(([x, z], idx) => {
    dummy.position.set(x, 0.675, z);
    dummy.rotation.set(0, idx * 0.4, 0);
    dummy.scale.set(1, 0.94 + (idx % 3) * 0.05, 1);
    dummy.updateMatrix();
    postsInstanced.setMatrixAt(idx, dummy.matrix);
  });
  postsInstanced.computeBoundingSphere();
  group.add(postsInstanced);

  // Multi-part stylized rural neem/acacia trees framing the natural perimeter
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92, metalness: 0.02 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.86, metalness: 0.02 });
  const foliageLightMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.84, metalness: 0.02 });

  const treeSpots: Array<[number, number, number]> = [
    [-19.5, -14.5, 1.15],
    [-14.5, -17.0, 0.95],
    [2.5, -17.2, 1.2],
    [18.8, -12.5, 1.08],
    [19.5, 1.5, 1.12],
    [18.2, 11.5, 0.92],
    [-19.2, 9.8, 1.1],
    [-10.5, 14.5, 1.0],
  ];

  treeSpots.forEach(([tx, tz, scale], idx) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(scale);

    // Tapered trunk + primary fork + 3 overlapping canopy lobes (5-part tree)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.6, 8), trunkMat);
    trunk.position.y = 1.3;
    trunk.castShadow = castShadow;
    tree.add(trunk);

    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.3, 6), trunkMat);
    branch.position.set(0.35, 2.4, 0.12);
    branch.rotation.z = -0.45;
    tree.add(branch);

    const lobe1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), foliageMat);
    lobe1.position.set(0, 3.4, 0);
    lobe1.scale.set(1.15, 0.82, 1.05);
    lobe1.castShadow = castShadow;
    tree.add(lobe1);

    const lobe2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), foliageLightMat);
    lobe2.position.set(0.95, 3.05, 0.35);
    lobe2.scale.set(1.0, 0.78, 1.0);
    tree.add(lobe2);

    const lobe3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), foliageMat);
    lobe3.position.set(-0.85, 3.1, -0.45);
    tree.add(lobe3);

    tree.rotation.y = idx * 1.1;
    group.add(tree);
  });

  return group;
}

/**
 * Assembles the complete GraminShakti AI 3D Solar Micro-Grid & Cold-Storage
 * Digital Twin, including armored feeder conduit lines and moving power-flow
 * energy pulses linking solar -> battery -> cold-room -> community loads.
 *
 * @param textures - Procedural PBR texture bundle.
 * @param castShadow - True on GPU devices, false on software WebGL.
 * @returns MicroGridSceneHandles for animation, telemetry updates, and disposal.
 */
export function buildMicroGridDigitalTwin(
  textures: ProceduralTextureBundle,
  castShadow: boolean
): MicroGridSceneHandles {
  const rootGroup = new THREE.Group();

  const landscape = buildRuralLandscape(textures, castShadow);
  const coldStorage = buildColdStorageUnit(textures, castShadow);
  const solarFarm = buildSolarPvFarm(textures, castShadow);
  const batteryShed = buildBatteryInverterShed(textures, castShadow);
  const communityLoads = buildCommunityLoadsZone(textures, castShadow);

  rootGroup.add(landscape, coldStorage.group, solarFarm, batteryShed.group, communityLoads);

  // Armored power feeder conduits with status emissive materials
  const solarConduitMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.4,
  });
  const coldConduitMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    emissive: 0x0d9488,
    emissiveIntensity: 0.6,
    roughness: 0.35,
    metalness: 0.4,
  });
  const irrigationLineMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0x0284c7,
    emissiveIntensity: 0.1,
    roughness: 0.42,
    metalness: 0.5,
  });
  const millLineMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0xea580c,
    emissiveIntensity: 0.1,
    roughness: 0.42,
    metalness: 0.5,
  });

  const solarToBatteryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.2, 0.25, -2.2),
    new THREE.Vector3(-7.4, 0.25, -6.2),
    new THREE.Vector3(-4.2, 0.25, -7.2),
  ]);
  const batteryToColdCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.6, 0.25, -7.2),
    new THREE.Vector3(-0.6, 0.25, -5.2),
    new THREE.Vector3(0.0, 0.25, -2.8),
  ]);
  const batteryToIrrigationCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.0, 0.25, -8.2),
    new THREE.Vector3(4.5, 0.25, -8.0),
    new THREE.Vector3(8.8, 0.25, -5.8),
  ]);
  const coldToMillCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.4, 0.25, 1.8),
    new THREE.Vector3(7.2, 0.25, 3.2),
    new THREE.Vector3(8.8, 0.25, 4.4),
  ]);

  const addConduit = (curve: THREE.CatmullRomCurve3, mat: THREE.MeshStandardMaterial) => {
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.085, 8, false), mat);
    rootGroup.add(mesh);
  };
  addConduit(solarToBatteryCurve, solarConduitMat);
  addConduit(batteryToColdCurve, coldConduitMat);
  addConduit(batteryToIrrigationCurve, irrigationLineMat);
  addConduit(coldToMillCurve, millLineMat);

  // Moving energy packet spheres traveling along active feeder lines
  const pulseGeo = new THREE.SphereGeometry(0.18, 12, 10);
  const pulseSpecs: Array<{
    curve: THREE.CatmullRomCurve3;
    mat: THREE.MeshStandardMaterial;
    channel: 'solar' | 'coldroom' | 'irrigation' | 'mill';
    speed: number;
  }> = [
    { curve: solarToBatteryCurve, mat: solarConduitMat, channel: 'solar', speed: 0.36 },
    { curve: batteryToColdCurve, mat: coldConduitMat, channel: 'coldroom', speed: 0.42 },
    { curve: batteryToIrrigationCurve, mat: irrigationLineMat, channel: 'irrigation', speed: 0.3 },
    { curve: coldToMillCurve, mat: millLineMat, channel: 'mill', speed: 0.3 },
  ];

  const energyPulses: MicroGridSceneHandles['energyPulses'] = [];
  pulseSpecs.forEach((spec) => {
    for (let k = 0; k < 2; k += 1) {
      const mesh = new THREE.Mesh(pulseGeo, spec.mat);
      rootGroup.add(mesh);
      energyPulses.push({
        mesh,
        curve: spec.curve,
        speed: spec.speed,
        phase: k * 0.5,
        channel: spec.channel,
      });
    }
  });

  return {
    rootGroup,
    coldRoomRoofGroup: coldStorage.roofGroup,
    evaporatorFans: coldStorage.fans,
    thermalBeaconMat: coldStorage.thermalBeaconMat,
    batteryFillMesh: batteryShed.batteryFillMesh,
    batteryFillMat: batteryShed.batteryFillMat,
    solarConduitMat,
    irrigationLineMat,
    millLineMat,
    energyPulses,
    dispose: () => {
      rootGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
