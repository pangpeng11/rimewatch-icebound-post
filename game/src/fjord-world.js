// Nordic winter fjord world: continuous glacial heightfield, reflective fjord water + drift
// ice floes, 12 lit strips + rabbit strobes, instanced snow pines, harbour cabins, moving
// trawlers with wakes, volumetric icing cloud band, snowfall, aurora & target rings.
import { FJORD_STRIPS } from './sortie-generator.js';

const THREE = globalThis.THREE, FT_TO_M = 0.3048, UP = new THREE.Vector3(0, 1, 0);
const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const bas = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

function fbm2(x, z) {
  let v = 0, a = 1, f = 0.00024;
  for (let i = 0; i < 4; i++) { v += a * Math.sin(x * f + Math.cos(z * f * 1.17) * 1.4) * Math.cos(z * f * 0.91 - Math.sin(x * f * 0.83)); a *= 0.48; f *= 2.08; }
  return v;
}

export function sampleTerrainHeight(x, z) {
  const mX = Math.sin(z * 0.00038) * 1850 + Math.cos(z * 0.00019) * 900 - 800;
  const chD = Math.min(Math.abs(x - mX), Math.abs(z + 1150 - Math.sin(x * 0.00045) * 950) * 1.15, Math.abs(z - 3350 + Math.cos(x * 0.0005) * 700) * 1.25);
  const w = Math.pow(Math.max(0, Math.min(1, (chD - 680) / 1450)), 1.35);
  let h = -28 + w * (320 + Math.abs(Math.sin(x * 0.00031 + z * 0.00027)) * 210 + (fbm2(x, z) + 1.1) * 145);
  for (const s of FJORD_STRIPS) {
    const d = Math.hypot(x - s.x, z - s.z), fR = Math.max(460, s.lengthM * 0.65), bR = fR + 580;
    if (d < bR) {
      const t = d <= fR ? 1 : 1 - (d - fR) / (bR - fR), sm = t * t * (3 - 2 * t);
      h = h * (1 - sm) + (s.surface === 'water' ? -14 : s.elevFt * FT_TO_M) * sm;
    }
  }
  return h;
}

export function createFjordWorld(scene) {
  const wg = new THREE.Group(); scene.add(wg);
  const hemiLight = new THREE.HemisphereLight(0xd2e7fc, 0x6c86a3, 1.32);
  const sunLight = new THREE.DirectionalLight(0xffe4bd, 1.55); sunLight.position.set(1600, 1100, 1200);
  const fill = new THREE.DirectionalLight(0x9bc4e8, 0.55); fill.position.set(-1400, 800, -1200);
  scene.add(hemiLight, sunLight, fill);

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(17500, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true, fog: false }));
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(480, 20), bas(0xffe6bd, { transparent: true, opacity: 0.92, fog: false }));
  const aGeo = new THREE.PlaneGeometry(14000, 1700, 24, 3);
  for (let i = 0; i < aGeo.attributes.position.count; i++) aGeo.attributes.position.setZ(i, Math.sin(aGeo.attributes.position.getX(i) * 0.00055) * 1400);
  const auroraMat = bas(0x4cf0b8, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const auroraMesh = new THREE.Mesh(aGeo, auroraMat); auroraMesh.position.set(0, 3200, -6800);
  wg.add(skyMesh, sunDisc, auroraMesh);

  // Vertex-colored glacial terrain heightfield
  const SIZE = 22000, tGeo = new THREE.PlaneGeometry(SIZE, SIZE, 168, 168); tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, sampleTerrainHeight(pos.getX(i), pos.getZ(i)));
  tGeo.computeVertexNormals();
  const nrm = tGeo.attributes.normal, cols = new Float32Array(pos.count * 3);
  const cS = new THREE.Color(0xf2f8fd), cM = new THREE.Color(0xc2d7eb), cR = new THREE.Color(0x46586b), cSh = new THREE.Color(0x324150), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i), ny = nrm.getY(i);
    if (h < 4) tmp.copy(cSh); else if (ny < 0.72) tmp.copy(cM).lerp(cR, Math.min(1, (0.72 - ny) * 3.6)); else tmp.copy(cM).lerp(cS, Math.min(1, Math.max(0.45, (h - 90) / 180)));
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  wg.add(new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04, flatShading: true })));

  // Fjord water + drift ice floes
  const waterMat = std(0x123654, 0.2, { metalness: 0.44 });
  const wMesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), waterMat); wMesh.rotation.x = -Math.PI / 2; wg.add(wMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
  const floeIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.12, 0.55, 6), std(0xe2f3fc, 0.52), 165);
  let fi = 0;
  for (let i = 0; i < 620 && fi < 165; i++) {
    const fx = (((i * 2654435761) % 10000) / 10000 - 0.5) * 16500, fz = (((i * 1597334677) % 10000) / 10000 - 0.5) * 16500;
    if (sampleTerrainHeight(fx, fz) < -4) { const r = 10 + (i % 7) * 5.5; v3.set(fx, 0.25, fz); q.setFromAxisAngle(UP, i * 1.1); sc.set(r, 1, r * 0.72); m4.compose(v3, q, sc); floeIm.setMatrixAt(fi++, m4); }
  }
  floeIm.count = fi; floeIm.instanceMatrix.needsUpdate = true; wg.add(floeIm);

  const rabbitLights = [];
  buildAllFjordStrips(wg, rabbitLights);
  buildInstancedForestAndHarbours(wg);
  const boats = buildFjordBoats(wg), cloudGroup = buildIcingCloudDeck(wg), snowField = buildSnowField(wg);
  const missionGroup = new THREE.Group(); wg.add(missionGroup);
  return { worldGroup: wg, hemiLight, sunLight, skyMesh, sunDisc, auroraMesh, auroraMat, waterMat, cloudGroup, snowField, boats, rabbitLights, missionGroup, waypointMeshes: [], chuteMeshes: [], activeFront: null };
}

function buildAllFjordStrips(parent, rabbits) {
  const mats = { paved: std(0x262d36, 0.86), gravel: std(0x5d574f, 0.94), snow: std(0xdcebf7, 0.7), water: bas(0x236a94, { transparent: true, opacity: 0.45 }) };
  const sM = bas(0xf7fbff), aM = bas(0xffc24d), gM = bas(0x3ef782), rM = bas(0xff4940), rbM = bas(0xfff8d6), hM = std(0xc93f24, 0.65);
  const edges = [], greens = [], reds = [];

  for (const s of FJORD_STRIPS) {
    const g = new THREE.Group(), y = s.surface === 'water' ? 0.35 : s.elevFt * FT_TO_M + 0.35, rW = s.surface === 'water' ? 54 : 28;
    g.position.set(s.x, y, s.z); g.rotation.y = -(s.headingDeg * Math.PI) / 180;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(rW, 0.55, s.lengthM), mats[s.surface]));
    if (s.surface !== 'water') {
      const n = Math.floor(s.lengthM / 46);
      for (let i = 0; i < n; i++) {
        const d = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 17), sM); d.rotation.x = -Math.PI / 2;
        d.position.set(0, 0.34, -s.lengthM * 0.44 + (i / Math.max(1, n - 1)) * s.lengthM * 0.88); g.add(d);
      }
      const hut = new THREE.Mesh(new THREE.BoxGeometry(10, 5.5, 14), hM); hut.position.set(rW * 0.5 + 18, 2.75, -s.lengthM * 0.15);
      const bcn = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 8), aM); bcn.position.set(rW * 0.5 + 18, 9.6, -s.lengthM * 0.15);
      g.add(hut, bcn);
    }
    for (let r = 1; r <= 6; r++) {
      const rb = new THREE.Mesh(new THREE.SphereGeometry(2.35, 8, 8), rbM.clone()); rb.position.set(0, 2.8, s.lengthM * 0.5 + r * 72);
      g.add(rb); rabbits.push({ mesh: rb, seq: r });
    }
    parent.add(g);
    const rad = (s.headingDeg * Math.PI) / 180, sR = Math.sin(rad), cR = Math.cos(rad);
    for (let i = 0; i < 10; i++) {
      const al = -s.lengthM * 0.48 + (i / 9) * s.lengthM * 0.96;
      for (const sd of [-1, 1]) { const cr = sd * (rW * 0.56); edges.push([s.x + sR * al + cR * cr, y + 1.8, s.z - cR * al + sR * cr]); }
    }
    for (let k = -2; k <= 2; k++) {
      const cr = k * 5.6;
      greens.push([s.x - sR * (s.lengthM * 0.5) + cR * cr, y + 1.9, s.z + cR * (s.lengthM * 0.5) + sR * cr]);
      reds.push([s.x + sR * (s.lengthM * 0.5) + cR * cr, y + 1.9, s.z - cR * (s.lengthM * 0.5) + sR * cr]);
    }
  }
  const inst = (pts, mat, rad) => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(rad, 6, 6), mat, pts.length), m = new THREE.Matrix4();
    pts.forEach((p, i) => { m.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, m); });
    im.instanceMatrix.needsUpdate = true; parent.add(im);
  };
  inst(edges, aM, 2.05); inst(greens, gM, 2.45); inst(reds, rM, 2.35);
}

function buildInstancedForestAndHarbours(parent) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(), MAX = 720;
  const pineIm = new THREE.InstancedMesh(new THREE.ConeGeometry(4.8, 17, 6), std(0x1f3f36, 0.9, { flatShading: true }), MAX);
  const capIm = new THREE.InstancedMesh(new THREE.ConeGeometry(3.4, 7.5, 6), std(0xe3f1fa, 0.82, { flatShading: true }), MAX);
  let ti = 0;
  for (let i = 0; i < 3300 && ti < MAX; i++) {
    const tx = (((i * 2246822519) % 10000) / 10000 - 0.5) * 17500, tz = (((i * 3266489917) % 10000) / 10000 - 0.5) * 17500, h = sampleTerrainHeight(tx, tz);
    if (h < 10 || h > 165 || FJORD_STRIPS.some((s) => Math.hypot(tx - s.x, tz - s.z) < 420)) continue;
    const s = 0.75 + (i % 7) * 0.16; q.setFromAxisAngle(UP, i * 0.7); sc.set(s, s, s);
    v3.set(tx, h + 7.5 * s, tz); m4.compose(v3, q, sc); pineIm.setMatrixAt(ti, m4);
    v3.set(tx, h + 12.6 * s, tz); m4.compose(v3, q, sc); capIm.setMatrixAt(ti++, m4);
  }
  pineIm.count = capIm.count = ti; pineIm.instanceMatrix.needsUpdate = capIm.instanceMatrix.needsUpdate = true; parent.add(pineIm, capIm);

  const cabs = [];
  for (const s of FJORD_STRIPS) for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + (s.headingDeg * Math.PI) / 180, d = 210 + (k % 3) * 115;
    const cx = s.x + Math.cos(a) * d, cz = s.z + Math.sin(a) * d, ch = sampleTerrainHeight(cx, cz);
    if (ch >= 2) cabs.push({ x: cx, y: ch, z: cz, rot: a, red: k % 3 !== 0 });
  }
  const cabIm = new THREE.InstancedMesh(new THREE.BoxGeometry(11, 7.5, 14), std(0xffffff, 0.8), cabs.length);
  const winIm = new THREE.InstancedMesh(new THREE.BoxGeometry(11.4, 2.3, 7.6), bas(0xffcf6e), cabs.length);
  const cR = new THREE.Color(0xb03626), cO = new THREE.Color(0xd69630);
  cabs.forEach((c, i) => {
    q.setFromAxisAngle(UP, c.rot); sc.set(1, 1, 1);
    v3.set(c.x, c.y + 3.6, c.z); m4.compose(v3, q, sc); cabIm.setMatrixAt(i, m4); cabIm.setColorAt(i, c.red ? cR : cO);
    v3.set(c.x, c.y + 3.9, c.z); m4.compose(v3, q, sc); winIm.setMatrixAt(i, m4);
  });
  cabIm.instanceMatrix.needsUpdate = winIm.instanceMatrix.needsUpdate = true;
  if (cabIm.instanceColor) cabIm.instanceColor.needsUpdate = true;
  parent.add(cabIm, winIm);
}

function buildFjordBoats(parent) {
  const hM = std(0x22384c, 0.65), dM = std(0xd94826, 0.6), wM = bas(0xd4ecfa, { transparent: true, opacity: 0.5, side: THREE.DoubleSide }), lM = bas(0xffd170);
  return [[-750, 2200, 0.15, 9], [-1200, -200, -0.22, 8], [-3200, 3800, 1.25, 7.5], [600, 1650, 0.72, 8.5], [-5200, -1100, 1.55, 7], [1150, 3300, -1.4, 8]].map(([x, z, heading, speed]) => {
    const g = new THREE.Group();
    const h = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.2, 22), hM); h.position.y = 1.4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.4, 7), dM); b.position.set(0, 4.8, 2);
    const l = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 6), lM); l.position.set(0, 9.4, 2);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 82), wM); w.rotation.x = -Math.PI / 2; w.position.set(0, 0.35, 50);
    g.add(h, b, l, w); g.position.set(x, 0, z); g.rotation.y = -heading; parent.add(g);
    return { group: g, heading, speed, originX: x, originZ: z };
  });
}

function buildIcingCloudDeck(parent) {
  const mat = std(0xd6e5f2, 0.94, { emissive: 0x4b6f91, emissiveIntensity: 0.25, transparent: true, opacity: 0.56, depthWrite: false, flatShading: true });
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, 86), slots = [];
  for (let i = 0; i < 240 && slots.length < 86; i++) {
    const cx = (((i * 2654435761) % 10000) / 10000 - 0.5) * 16500, cz = (((i * 1597334677) % 10000) / 10000 - 0.5) * 16500;
    if (FJORD_STRIPS.some((s) => Math.hypot(cx - s.x, cz - s.z) < 1250)) continue;
    slots.push({ cx, cz, fracY: ((i * 73) % 100) / 100, rx: 280 + (i % 6) * 110, ry: 40 + (i % 4) * 16, rz: 240 + ((i * 3) % 5) * 100, rot: i * 0.4 });
  }
  im.count = slots.length; parent.add(im);
  return { im, mat, slots };
}

function buildSnowField(parent) {
  const N = 660, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 220; pos[i * 3 + 1] = (Math.random() - 0.5) * 110; pos[i * 3 + 2] = (Math.random() - 0.5) * 220; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xf0f8ff, size: 1.5, transparent: true, opacity: 0.7, depthWrite: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; parent.add(pts);
  return { pts, mat, pos, count: N };
}

export function applyWeatherFrontVisuals(world, scene, f) {
  world.activeFront = f;
  const pos = world.skyMesh.geometry.attributes.position, cols = new Float32Array(pos.count * 3);
  const cT = new THREE.Color(f.skyTopHex), cM = new THREE.Color(f.skyMidHex), cH = new THREE.Color(f.skyHorizonHex), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = Math.max(0, Math.min(1, pos.getY(i) / 17500));
    if (ny < 0.26) c.copy(cH).lerp(cM, ny / 0.26); else c.copy(cM).lerp(cT, (ny - 0.26) / 0.74);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  world.skyMesh.geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3));

  const el = (f.sunElevDeg * Math.PI) / 180, az = (f.sunAzimDeg * Math.PI) / 180;
  const sx = Math.sin(az) * Math.cos(el) * 13500, sy = Math.sin(el) * 13500, sz = -Math.cos(az) * Math.cos(el) * 13500;
  world.sunLight.position.set(sx, sy, sz); world.sunLight.color.set(f.sunColorHex);
  world.sunLight.intensity = 1.7 - f.darkFactor * 0.75; world.hemiLight.intensity = 1.32 - f.darkFactor * 0.42;
  world.sunDisc.position.set(sx * 0.95, sy * 0.95, sz * 0.95); world.sunDisc.lookAt(0, 0, 0);
  world.sunDisc.material.color.set(f.sunColorHex); world.sunDisc.visible = f.darkFactor < 0.42;
  world.auroraMat.opacity = f.auroraStrength * 0.42; world.auroraMesh.visible = f.auroraStrength > 0.05;
  scene.fog = new THREE.FogExp2(f.fogHex, 1 / Math.max(3800, f.visibilityM * 1.55));
  scene.background = new THREE.Color(f.fogHex);

  const bM = f.icingBaseFt * FT_TO_M, tM = f.icingTopFt * FT_TO_M, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
  world.cloudGroup.slots.forEach((s, i) => { v3.set(s.cx, bM + s.fracY * (tM - bM), s.cz); q.setFromAxisAngle(UP, s.rot); sc.set(s.rx, s.ry, s.rz); m4.compose(v3, q, sc); world.cloudGroup.im.setMatrixAt(i, m4); });
  world.cloudGroup.im.instanceMatrix.needsUpdate = true;
  world.cloudGroup.mat.opacity = 0.42 + f.moisturePeak * 0.24; world.snowField.mat.opacity = 0.25 + f.snowDensity * 0.6;
}

export function syncMissionMarkers(world, st, rwyHdg = 0) {
  while (world.missionGroup.children.length) world.missionGroup.remove(world.missionGroup.children[0]);
  world.waypointMeshes = []; world.chuteMeshes = [];
  for (const wp of st.waypoints) {
    const col = wp.kind === 'drop' ? 0xff9f2e : wp.kind === 'flare' ? 0xff453a : 0x5eeeff;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(46, 4.4, 8, 28), bas(col, { transparent: true, opacity: wp.done ? 0.14 : 0.92 }));
    ring.position.set(wp.x, Math.max(sampleTerrainHeight(wp.x, wp.z) + 42, wp.altFt * FT_TO_M), wp.z);
    ring.rotation.y = -(rwyHdg * Math.PI) / 180;
    world.missionGroup.add(ring); world.waypointMeshes.push({ mesh: ring, wp });
  }
}

export function updateWorldAnimation(world, st, camera, dt, t) {
  const seq = Math.floor(t * 12) % 7;
  for (const r of world.rabbitLights) { const lit = 7 - r.seq === seq; r.mesh.material.color.setHex(lit ? 0xffffff : 0x6e6248); r.mesh.scale.setScalar(lit ? 1.65 : 0.85); }
  for (const b of world.boats) { const dr = ((t * b.speed) % 1400) - 700; b.group.position.set(b.originX + Math.sin(b.heading) * dr, 0, b.originZ - Math.cos(b.heading) * dr); }
  for (const it of world.waypointMeshes) { if (it.wp.kind !== 'approach') it.mesh.rotation.y = t * 0.75; it.mesh.material.opacity = it.wp.done ? 0.1 : 0.78 + 0.2 * Math.sin(t * 4); }
  while (world.chuteMeshes.length < st.activeParachutes.length) {
    const cg = new THREE.Group();
    cg.add(new THREE.Mesh(new THREE.SphereGeometry(5.5, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), bas(0xff8c2b, { side: THREE.DoubleSide })));
    const bag = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), bas(0xf4eee1)); bag.position.y = -7;
    cg.add(bag); world.missionGroup.add(cg); world.chuteMeshes.push(cg);
  }
  st.activeParachutes.forEach((p, i) => { if (world.chuteMeshes[i]) world.chuteMeshes[i].position.set(p.x, p.y + 6, p.z); });
  if (world.auroraMesh.visible && world.activeFront) world.auroraMat.opacity = world.activeFront.auroraStrength * (0.34 + 0.12 * Math.sin(t * 1.1));
  const sf = world.snowField, p = sf.pos; sf.pts.position.copy(camera.position);
  for (let i = 0; i < sf.count; i++) {
    p[i * 3 + 1] -= 16 * dt; p[i * 3] -= 9 * dt;
    if (p[i * 3 + 1] < -55) p[i * 3 + 1] += 110; if (p[i * 3] < -110) p[i * 3] += 220;
  }
  sf.pts.geometry.attributes.position.needsUpdate = true;
}
