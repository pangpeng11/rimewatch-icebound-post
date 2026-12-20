// Nordic winter fjord world: continuous glacial terrain heightfield, deep fjord water with
// instanced drift ice floes, 12 lit strips, instanced snow pines, harbour cabins, moving
// trawlers with wakes, visible volumetric icing cloud band, snowfall, aurora & waypoints.

import { FJORD_STRIPS } from './sortie-generator.js';

const THREE = globalThis.THREE;
const FT_TO_M = 0.3048;

function fbm2(x, z) {
  let v = 0;
  let amp = 1.0;
  let freq = 0.00024;
  for (let i = 0; i < 4; i++) {
    v += amp * (Math.sin(x * freq + Math.cos(z * freq * 1.17) * 1.4) * Math.cos(z * freq * 0.91 - Math.sin(x * freq * 0.83)));
    amp *= 0.48;
    freq *= 2.08;
  }
  return v;
}

export function sampleTerrainHeight(x, z) {
  // Carve dramatic main winding glacial fjord + two branching arms so sea channels run between snow cliffs
  const mainChannelX = Math.sin(z * 0.00038) * 1850 + Math.cos(z * 0.00019) * 900 - 800;
  const dMain = Math.abs(x - mainChannelX);
  const arm1Dist = Math.abs((z + 1150) - Math.sin(x * 0.00045) * 950);
  const arm2Dist = Math.abs((z - 3350) + Math.cos(x * 0.0005) * 700);
  const channelDist = Math.min(dMain, arm1Dist * 1.15, arm2Dist * 1.25);

  // Smooth glacial U-valley carving
  const valleyMask = Math.max(0, Math.min(1, (channelDist - 680) / 1450));
  const steepWall = Math.pow(valleyMask, 1.35);
  const n = fbm2(x, z);
  const ridge = Math.abs(Math.sin(x * 0.00031 + z * 0.00027)) * 210;
  let h = -28 + steepWall * (320 + ridge + (n + 1.1) * 145);

  // Flatten terrain smoothly around every one of the 12 fjord strips at its exact elevation
  for (const s of FJORD_STRIPS) {
    const dx = x - s.x;
    const dz = z - s.z;
    const d = Math.hypot(dx, dz);
    const flatR = Math.max(460, s.lengthM * 0.65);
    const blendR = flatR + 580;
    if (d < blendR) {
      const targetH = s.surface === 'water' ? -14 : s.elevFt * FT_TO_M;
      const t = d <= flatR ? 1 : 1 - (d - flatR) / (blendR - flatR);
      const smooth = t * t * (3 - 2 * t);
      h = h * (1 - smooth) + targetH * smooth;
    }
  }
  return h;
}

export function createFjordWorld(scene) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // 1. Lighting & Sky Dome (tuned dynamically per weather front)
  const hemiLight = new THREE.HemisphereLight(0xa7c7e7, 0x3b4d63, 0.92);
  const sunLight = new THREE.DirectionalLight(0xffe0b2, 1.45);
  sunLight.position.set(1600, 1100, 1200);
  scene.add(hemiLight, sunLight);

  const skyGeo = new THREE.SphereGeometry(17500, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true, fog: false });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  worldGroup.add(skyMesh);

  // Sun disc glow + Aurora Borealis ribbon
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(460, 20),
    new THREE.MeshBasicMaterial({ color: 0xffe4b8, transparent: true, opacity: 0.9, fog: false })
  );
  worldGroup.add(sunDisc);

  const auroraGeo = new THREE.PlaneGeometry(14000, 1700, 28, 3);
  const aPos = auroraGeo.attributes.position;
  for (let i = 0; i < aPos.count; i++) {
    const ax = aPos.getX(i);
    aPos.setZ(i, Math.sin(ax * 0.00055) * 1400);
  }
  auroraGeo.computeVertexNormals();
  const auroraMat = new THREE.MeshBasicMaterial({
    color: 0x4cf0b8,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
  auroraMesh.position.set(0, 3200, -6800);
  worldGroup.add(auroraMesh);

  // 2. Glacial Fjord Terrain Mesh (196 x 196 vertex-colored heightfield across 22 km)
  const TERRAIN_SIZE = 22000;
  const SEG = 176;
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEG, SEG);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSnow = new THREE.Color(0xeaf3fa);
  const cShadowSnow = new THREE.Color(0xb2c9de);
  const cSlate = new THREE.Color(0x3a4859);
  const cShore = new THREE.Color(0x273340);
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const h = sampleTerrainHeight(vx, vz);
    pos.setY(i, h);
  }
  terrainGeo.computeVertexNormals();
  const norm = terrainGeo.attributes.normal;

  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i);
    const ny = norm.getY(i);
    if (h < 4) {
      cTmp.copy(cShore);
    } else if (ny < 0.72) {
      // Exposed steep basalt cliff face
      const rockMix = Math.max(0, Math.min(1, (0.72 - ny) * 3.8));
      cTmp.copy(cShadowSnow).lerp(cSlate, rockMix);
    } else if (h > 140) {
      cTmp.copy(cShadowSnow).lerp(cSnow, Math.min(1, (h - 120) / 180));
    } else {
      cTmp.copy(cShadowSnow).lerp(cSnow, 0.45);
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.04, flatShading: true })
  );
  worldGroup.add(terrainMesh);

  // 3. Fjord Water Plane + Instanced Glacial Drift Ice Floes
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0f2d47,
    roughness: 0.22,
    metalness: 0.42,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0;
  worldGroup.add(waterMesh);

  const floeMat = new THREE.MeshStandardMaterial({ color: 0xd9eef9, roughness: 0.55 });
  const floeMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.12, 0.55, 6), floeMat, 180);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let fIdx = 0;
  for (let i = 0; i < 650 && fIdx < 180; i++) {
    const fx = (((i * 2654435761) % 10000) / 10000 - 0.5) * 16500;
    const fz = (((i * 1597334677) % 10000) / 10000 - 0.5) * 16500;
    if (sampleTerrainHeight(fx, fz) < -4) {
      const r = 10 + (i % 7) * 5.5;
      v3.set(fx, 0.25, fz);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.1);
      sc.set(r, 1, r * 0.72);
      m4.compose(v3, q, sc);
      floeMesh.setMatrixAt(fIdx++, m4);
    }
  }
  floeMesh.count = fIdx;
  floeMesh.instanceMatrix.needsUpdate = true;
  worldGroup.add(floeMesh);

  // 4. All 12 Lit Fjord Strips + Approach Rabbit Lights
  const rabbitLights = [];
  buildAllFjordStrips(worldGroup, rabbitLights);

  // 5. Instanced Snow Pine Forest + Nordic Harbour Cabins + Moving Trawlers with Wakes
  buildInstancedForestAndHarbours(worldGroup);
  const boats = buildFjordBoats(worldGroup);

  // 6. Visible Volumetric Icing Cloud Band (positioned dynamically by front's icingBaseFt..icingTopFt!)
  const cloudGroup = buildIcingCloudDeck(worldGroup);

  // 7. Falling Snow Particle Field (wraps smoothly around camera)
  const snowField = buildSnowField(worldGroup);

  // 8. Active Mission Waypoints / Approach Rings & Parachute Markers
  const missionGroup = new THREE.Group();
  worldGroup.add(missionGroup);

  return {
    worldGroup,
    hemiLight,
    sunLight,
    skyMesh,
    sunDisc,
    auroraMesh,
    auroraMat,
    waterMat,
    cloudGroup,
    snowField,
    boats,
    rabbitLights,
    missionGroup,
    waypointMeshes: [],
    chuteMeshes: [],
    activeFront: null,
  };
}

function buildAllFjordStrips(parent, rabbitLights) {
  const pavedMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.88 });
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0x5c5750, roughness: 0.95 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xdcebf7, roughness: 0.72 });
  const waterLaneMat = new THREE.MeshBasicMaterial({ color: 0x1e5c82, transparent: true, opacity: 0.42 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fa });
  const amberLightMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  const greenLightMat = new THREE.MeshBasicMaterial({ color: 0x3bf07b });
  const redLightMat = new THREE.MeshBasicMaterial({ color: 0xff473d });
  const rabbitMat = new THREE.MeshBasicMaterial({ color: 0xfff5cc });
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xc93f24, roughness: 0.65 });

  // Collect runway edge light positions for one fast InstancedMesh
  const edgePositions = [];
  const threshGreen = [];
  const threshRed = [];

  for (const s of FJORD_STRIPS) {
    const g = new THREE.Group();
    const y = s.surface === 'water' ? 0.35 : s.elevFt * FT_TO_M + 0.35;
    g.position.set(s.x, y, s.z);
    g.rotation.y = -(s.headingDeg * Math.PI) / 180;

    const rwyW = s.surface === 'water' ? 54 : 26;
    const mat = s.surface === 'paved' ? pavedMat : s.surface === 'gravel' ? gravelMat : s.surface === 'snow' ? snowMat : waterLaneMat;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(rwyW, 0.5, s.lengthM), mat);
    g.add(strip);

    // Centerline & threshold markings
    if (s.surface !== 'water') {
      const dashes = Math.floor(s.lengthM / 46);
      for (let i = 0; i < dashes; i++) {
        const dz = -s.lengthM * 0.44 + (i / Math.max(1, dashes - 1)) * s.lengthM * 0.88;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 16), stripeMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(0, 0.3, dz);
        g.add(dash);
      }
      // Small control hut + beacon mast beside strip
      const hut = new THREE.Mesh(new THREE.BoxGeometry(10, 5.5, 14), towerMat);
      hut.position.set(rwyW * 0.5 + 18, 2.75, -s.lengthM * 0.15);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), amberLightMat);
      beacon.position.set(rwyW * 0.5 + 18, 9.2, -s.lengthM * 0.15);
      g.add(hut, beacon);
    }

    // Approach rabbit strobes extending 450m before landing threshold (+Z local is approach end)
    for (let r = 1; r <= 6; r++) {
      const rb = new THREE.Mesh(new THREE.SphereGeometry(1.75, 8, 8), rabbitMat.clone());
      rb.position.set(0, 2.4, s.lengthM * 0.5 + r * 72);
      g.add(rb);
      rabbitLights.push({ mesh: rb, seq: r });
    }

    parent.add(g);

    // Compute world coordinates for instanced runway edge & threshold lights
    const rad = (s.headingDeg * Math.PI) / 180;
    const sinR = Math.sin(rad);
    const cosR = Math.cos(rad);
    const lightsAlong = 9;
    for (let i = 0; i < lightsAlong; i++) {
      const along = -s.lengthM * 0.48 + (i / (lightsAlong - 1)) * s.lengthM * 0.96;
      for (const side of [-1, 1]) {
        const cross = side * (rwyW * 0.54);
        const wx = s.x + sinR * along + cosR * cross;
        const wz = s.z - cosR * along + sinR * cross;
        edgePositions.push([wx, y + 1.4, wz]);
      }
    }
    for (let k = -2; k <= 2; k++) {
      const cross = k * 5.2;
      // Approach threshold green lights (back end along -heading)
      threshGreen.push([s.x - sinR * (s.lengthM * 0.5) + cosR * cross, y + 1.4, s.z + cosR * (s.lengthM * 0.5) + sinR * cross]);
      // Departure end red lights
      threshRed.push([s.x + sinR * (s.lengthM * 0.5) + cosR * cross, y + 1.4, s.z - cosR * (s.lengthM * 0.5) + sinR * cross]);
    }
  }

  const addLightInstances = (pts, mat, rad) => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(rad, 6, 6), mat, pts.length);
    const m = new THREE.Matrix4();
    pts.forEach((p, i) => {
      m.makeTranslation(p[0], p[1], p[2]);
      im.setMatrixAt(i, m);
    });
    im.instanceMatrix.needsUpdate = true;
    parent.add(im);
  };
  addLightInstances(edgePositions, amberLightMat, 1.35);
  addLightInstances(threshGreen, greenLightMat, 1.55);
  addLightInstances(threshRed, redLightMat, 1.55);
}

function buildInstancedForestAndHarbours(parent) {
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const sc = new THREE.Vector3();

  // Instanced snow-dusted Nordic pines (1 draw call for foliage + 1 for snow crown)
  const MAX_TREES = 780;
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1e3b33, roughness: 0.92, flatShading: true });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xdfeef7, roughness: 0.85, flatShading: true });
  const pineIm = new THREE.InstancedMesh(new THREE.ConeGeometry(4.8, 17, 6), pineMat, MAX_TREES);
  const capIm = new THREE.InstancedMesh(new THREE.ConeGeometry(3.4, 7.5, 6), snowCapMat, MAX_TREES);

  let tIdx = 0;
  for (let i = 0; i < 3600 && tIdx < MAX_TREES; i++) {
    const tx = (((i * 2246822519) % 10000) / 10000 - 0.5) * 17500;
    const tz = (((i * 3266489917) % 10000) / 10000 - 0.5) * 17500;
    const h = sampleTerrainHeight(tx, tz);
    if (h < 10 || h > 165) continue;
    // Keep clear of runways
    let nearStrip = false;
    for (const s of FJORD_STRIPS) {
      if (Math.hypot(tx - s.x, tz - s.z) < 420) { nearStrip = true; break; }
    }
    if (nearStrip) continue;
    const scale = 0.75 + (i % 7) * 0.16;
    v3.set(tx, h + 7.5 * scale, tz);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.7);
    sc.set(scale, scale, scale);
    m4.compose(v3, q, sc);
    pineIm.setMatrixAt(tIdx, m4);
    v3.set(tx, h + 12.6 * scale, tz);
    m4.compose(v3, q, sc);
    capIm.setMatrixAt(tIdx, m4);
    tIdx++;
  }
  pineIm.count = tIdx;
  capIm.count = tIdx;
  pineIm.instanceMatrix.needsUpdate = true;
  capIm.instanceMatrix.needsUpdate = true;
  parent.add(pineIm, capIm);

  // Instanced Nordic harbour wooden cabins + glowing warm amber windows around each strip
  const cabins = [];
  for (const s of FJORD_STRIPS) {
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2 + (s.headingDeg * Math.PI) / 180;
      const dist = 210 + (k % 3) * 115;
      const cx = s.x + Math.cos(ang) * dist;
      const cz = s.z + Math.sin(ang) * dist;
      const ch = sampleTerrainHeight(cx, cz);
      if (ch < 2) continue;
      cabins.push({ x: cx, y: ch, z: cz, rot: ang, red: k % 3 !== 0 });
    }
  }
  const cabinIm = new THREE.InstancedMesh(
    new THREE.BoxGeometry(11, 7.5, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }),
    cabins.length
  );
  const winIm = new THREE.InstancedMesh(
    new THREE.BoxGeometry(11.4, 2.2, 7.5),
    new THREE.MeshBasicMaterial({ color: 0xffc766 }),
    cabins.length
  );
  const cRed = new THREE.Color(0x9e3022);
  const cOchre = new THREE.Color(0xc98a2c);
  cabins.forEach((c, i) => {
    v3.set(c.x, c.y + 3.6, c.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.rot);
    sc.set(1, 1, 1);
    m4.compose(v3, q, sc);
    cabinIm.setMatrixAt(i, m4);
    cabinIm.setColorAt(i, c.red ? cRed : cOchre);
    v3.set(c.x, c.y + 3.9, c.z);
    m4.compose(v3, q, sc);
    winIm.setMatrixAt(i, m4);
  });
  cabinIm.instanceMatrix.needsUpdate = true;
  if (cabinIm.instanceColor) cabinIm.instanceColor.needsUpdate = true;
  winIm.instanceMatrix.needsUpdate = true;
  parent.add(cabinIm, winIm);
}

function buildFjordBoats(parent) {
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x22384c, roughness: 0.65 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xd94826, roughness: 0.6 });
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xcbe5f5, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd170 });

  const routes = [
    { x: -750, z: 2200, heading: 0.15, speed: 9 },
    { x: -1200, z: -200, heading: -0.22, speed: 8 },
    { x: -3200, z: 3800, heading: 1.25, speed: 7.5 },
    { x: 600, z: 1650, heading: 0.72, speed: 8.5 },
    { x: -5200, z: -1100, heading: 1.55, speed: 7 },
    { x: 1150, z: 3300, heading: -1.4, speed: 8 },
  ];
  return routes.map((r) => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.2, 22), hullMat);
    hull.position.y = 1.4;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.4, 7), deckMat);
    bridge.position.set(0, 4.8, 2);
    const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.9, 6, 6), lampMat);
    mastLight.position.set(0, 9.2, 2);
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(11, 78), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.35, 48);
    g.add(hull, bridge, mastLight, wake);
    g.position.set(r.x, 0, r.z);
    g.rotation.y = -r.heading;
    parent.add(g);
    return { group: g, ...r, originX: r.x, originZ: r.z };
  });
}

function buildIcingCloudDeck(parent) {
  // Instanced translucent low-poly cloud slabs that visibly delineate the freezing icing altitude band!
  const group = new THREE.Group();
  const count = 92;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xcad8e6,
    emissive: 0x3b5875,
    emissiveIntensity: 0.22,
    roughness: 0.95,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    flatShading: true,
  });
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, count);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const slots = [];
  for (let i = 0; i < count; i++) {
    const cx = (((i * 2654435761) % 10000) / 10000 - 0.5) * 16500;
    const cz = (((i * 1597334677) % 10000) / 10000 - 0.5) * 16500;
    const fracY = ((i * 73) % 100) / 100;
    const rx = 280 + (i % 6) * 115;
    const ry = 42 + (i % 4) * 18;
    const rz = 240 + ((i * 3) % 5) * 105;
    slots.push({ cx, cz, fracY, rx, ry, rz, rot: i * 0.4 });
    v3.set(cx, 500 + fracY * 300, cz);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.4);
    sc.set(rx, ry, rz);
    m4.compose(v3, q, sc);
    im.setMatrixAt(i, m4);
  }
  im.instanceMatrix.needsUpdate = true;
  group.add(im);
  parent.add(group);
  return { group, im, mat, slots };
}

function buildSnowField(parent) {
  const N = 700;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 220;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 110;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 220;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xeef7ff, size: 1.5, transparent: true, opacity: 0.72, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  parent.add(pts);
  return { pts, mat, pos, count: N };
}

export function applyWeatherFrontVisuals(world, scene, front) {
  world.activeFront = front;
  // Paint vertical gradient onto sky dome vertices
  const pos = world.skyMesh.geometry.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color(front.skyTopHex);
  const cMid = new THREE.Color(front.skyMidHex);
  const cHor = new THREE.Color(front.skyHorizonHex);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = Math.max(0, Math.min(1, pos.getY(i) / 17500));
    if (ny < 0.26) c.copy(cHor).lerp(cMid, ny / 0.26);
    else c.copy(cMid).lerp(cTop, (ny - 0.26) / 0.74);
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  world.skyMesh.geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3));

  // Sun & hemisphere lighting + exponential fog
  const elev = (front.sunElevDeg * Math.PI) / 180;
  const azim = (front.sunAzimDeg * Math.PI) / 180;
  const sx = Math.sin(azim) * Math.cos(elev) * 13500;
  const sy = Math.sin(elev) * 13500;
  const sz = -Math.cos(azim) * Math.cos(elev) * 13500;
  world.sunLight.position.set(sx, sy, sz);
  world.sunLight.color.set(front.sunColorHex);
  world.sunLight.intensity = 1.65 - front.darkFactor * 0.9;
  world.hemiLight.intensity = 1.0 - front.darkFactor * 0.45;

  world.sunDisc.position.set(sx * 0.95, sy * 0.95, sz * 0.95);
  world.sunDisc.lookAt(0, 0, 0);
  world.sunDisc.material.color.set(front.sunColorHex);
  world.sunDisc.visible = front.darkFactor < 0.46;

  world.auroraMat.opacity = front.auroraStrength * 0.42;
  world.auroraMesh.visible = front.auroraStrength > 0.05;

  scene.fog = new THREE.FogExp2(front.fogHex, 1 / Math.max(3200, front.visibilityM * 1.45));
  scene.background = new THREE.Color(front.fogHex);

  // Position cloud band accurately to the front's real icing altitude band!
  const baseM = front.icingBaseFt * FT_TO_M;
  const topM = front.icingTopFt * FT_TO_M;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  world.cloudGroup.slots.forEach((s, i) => {
    const y = baseM + s.fracY * (topM - baseM);
    v3.set(s.cx, y, s.cz);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.rot);
    sc.set(s.rx, s.ry, s.rz);
    m4.compose(v3, q, sc);
    world.cloudGroup.im.setMatrixAt(i, m4);
  });
  world.cloudGroup.im.instanceMatrix.needsUpdate = true;
  world.cloudGroup.mat.opacity = 0.44 + front.moisturePeak * 0.24;
  world.snowField.mat.opacity = 0.25 + front.snowDensity * 0.65;
}

export function syncMissionMarkers(world, state) {
  while (world.missionGroup.children.length > 0) {
    world.missionGroup.remove(world.missionGroup.children[0]);
  }
  world.waypointMeshes = [];
  world.chuteMeshes = [];

  for (const wp of state.waypoints) {
    const color = wp.kind === 'drop' ? 0xff9f2e : wp.kind === 'flare' ? 0xff453a : 0x4de2ff;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(48, 3.6, 8, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: wp.done ? 0.14 : 0.88 })
    );
    const y = Math.max(sampleTerrainHeight(wp.x, wp.z) + 38, wp.altFt * FT_TO_M);
    ring.position.set(wp.x, y, wp.z);
    world.missionGroup.add(ring);
    world.waypointMeshes.push({ mesh: ring, wp });
  }
}

export function updateWorldAnimation(world, state, camera, dt, timeSec) {
  // Approach rabbit strobes cascade toward runway threshold
  const stepSeq = Math.floor(timeSec * 12) % 7;
  for (const r of world.rabbitLights) {
    const lit = (7 - r.seq) === stepSeq;
    r.mesh.material.color.setHex(lit ? 0xffffff : 0x5c5340);
    r.mesh.scale.setScalar(lit ? 1.55 : 0.8);
  }

  // Move boats smoothly along fjord channels
  for (const b of world.boats) {
    const drift = ((timeSec * b.speed) % 1400) - 700;
    b.group.position.x = b.originX + Math.sin(b.heading) * drift;
    b.group.position.z = b.originZ - Math.cos(b.heading) * drift;
  }

  // Rotate & fade mission rings + render active mail parachutes
  for (const item of world.waypointMeshes) {
    item.mesh.rotation.y = timeSec * 0.8;
    item.mesh.material.opacity = item.wp.done ? 0.1 : 0.72 + 0.22 * Math.sin(timeSec * 4);
  }
  while (world.chuteMeshes.length < state.activeParachutes.length) {
    const cg = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshBasicMaterial({ color: 0xff8c2b, side: THREE.DoubleSide })
    );
    const bag = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), new THREE.MeshBasicMaterial({ color: 0xf4eee1 }));
    bag.position.y = -7;
    cg.add(dome, bag);
    world.missionGroup.add(cg);
    world.chuteMeshes.push(cg);
  }
  state.activeParachutes.forEach((p, idx) => {
    const m = world.chuteMeshes[idx];
    if (m) m.position.set(p.x, p.y + 6, p.z);
  });

  // Aurora shimmer
  if (world.auroraMesh.visible && world.activeFront) {
    world.auroraMat.opacity = world.activeFront.auroraStrength * (0.34 + 0.12 * Math.sin(timeSec * 1.1));
  }

  // Wrap falling snow around camera
  const sf = world.snowField;
  const cx = camera.position.x;
  const cy = camera.position.y;
  const cz = camera.position.z;
  sf.pts.position.set(cx, cy, cz);
  const p = sf.pos;
  const fall = 16 * dt;
  for (let i = 0; i < sf.count; i++) {
    let py = p[i * 3 + 1] - fall;
    let px = p[i * 3] - 9 * dt;
    if (py < -55) py += 110;
    if (px < -110) px += 220;
    p[i * 3] = px;
    p[i * 3 + 1] = py;
  }
  sf.pts.geometry.attributes.position.needsUpdate = true;
}
