// 5 procedural 3D airframes, articulated control surfaces, growing jagged rime ice meshes,
// pulsing pneumatic de-ice boots, instanced shedding ice chunks, cockpit-view exterior split,
// and warm-lit 3D Nordic hangar diorama.
const THREE = globalThis.THREE;
const std = (color, roughness = 0.45, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const bas = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

function mk(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  return m;
}

export function buildAirframeMesh(af) {
  const root = new THREE.Group(), cabinShell = new THREE.Group(); root.add(cabinShell);
  const mainM = std(af.liveryMain, 0.4, { metalness: 0.16 }), trimM = std(af.liveryTrim, 0.45, { metalness: 0.12 });
  const darkM = std(0x222a34, 0.6, { metalness: 0.35 }), metalM = std(0xa4b2c0, 0.3, { metalness: 0.72 });
  const glassM = std(0x1a3047, 0.14, { metalness: 0.65, transparent: true, opacity: 0.78 }), winM = bas(0xffcf70);
  const bootM = std(0x15181d, 0.85), rimeM = std(0xf4fbff, 0.28, { emissive: 0x7ab8e6, emissiveIntensity: 0.38, flatShading: true });

  const isTwin = af.id === 'twin', isSki = af.id === 'skiplane', isFloat = af.id === 'floatplane', isAmphib = af.id === 'amphibian';
  const span = isTwin ? 13.8 : isAmphib ? 13.0 : isFloat ? 11.8 : 11.2, fLen = isTwin ? 10.6 : isAmphib ? 10.2 : 8.6;
  const wingY = isAmphib ? 1.28 : 1.02, chord = isTwin ? 2.05 : 1.78, leadZ = -0.55 - chord * 0.5, vTailZ = fLen * 0.48 + 0.2;
  const tY = isAmphib ? 1.55 : 0.62;

  cabinShell.add(
    mk(new THREE.BoxGeometry(1.5, 1.38, fLen * 0.44), trimM, 0, 0.25, -0.35),
    mk(new THREE.BoxGeometry(1.54, 0.5, fLen * 0.46), mainM, 0, -0.18, -0.35),
    mk(new THREE.CylinderGeometry(0.46, 0.75, 2.25, 8), mainM, 0, 0.14, -fLen * 0.22 - 1.35, Math.PI / 2),
    mk(new THREE.BoxGeometry(0.92, 0.14, 1.7), darkM, 0, 0.64, -fLen * 0.22 - 1.15),
    mk(new THREE.BoxGeometry(1.38, 0.64, 0.95), glassM, 0, 0.78, -fLen * 0.22 - 0.12, 0.48),
    mk(new THREE.CylinderGeometry(0.24, 0.68, fLen * 0.48, 8), trimM, 0, 0.3, fLen * 0.24 + 0.55, -Math.PI / 2),
    mk(new THREE.BoxGeometry(0.16, 2.05, 1.45), mainM, 0, 1.35, vTailZ),
    mk(new THREE.BoxGeometry(4.2, 0.14, 0.92), trimM, 0, tY, vTailZ - 0.1)
  );
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) cabinShell.add(mk(new THREE.PlaneGeometry(0.56, 0.35), winM, s * 0.77, 0.42, -1.1 + i * 0.85, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2));

  const rudder = mk(new THREE.BoxGeometry(0.14, 1.85, 0.62), trimM, 0, 1.32, vTailZ + 0.82);
  const elevator = mk(new THREE.BoxGeometry(4.0, 0.11, 0.42), mainM, 0, tY, vTailZ + 0.52);
  const leftFlap = mk(new THREE.BoxGeometry(span * 0.22, 0.1, 0.48), mainM, -span * 0.18, wingY - 0.04, -0.55 + chord * 0.5 + 0.18);
  const rightFlap = mk(new THREE.BoxGeometry(span * 0.22, 0.1, 0.48), mainM, span * 0.18, wingY - 0.04, -0.55 + chord * 0.5 + 0.18);
  const leftAileron = mk(new THREE.BoxGeometry(span * 0.18, 0.1, 0.42), trimM, -span * 0.39, wingY - 0.02, -0.55 + chord * 0.5 + 0.15);
  const rightAileron = mk(new THREE.BoxGeometry(span * 0.18, 0.1, 0.42), trimM, span * 0.39, wingY - 0.02, -0.55 + chord * 0.5 + 0.15);
  root.add(rudder, elevator, mk(new THREE.BoxGeometry(span, 0.22, chord), trimM, 0, wingY, -0.55), leftFlap, rightFlap, leftAileron, rightAileron);
  for (const s of [-1, 1]) root.add(mk(new THREE.BoxGeometry(1.2, 0.24, chord * 0.94), mainM, s * (span * 0.5 - 0.58), wingY + 0.04, -0.52), mk(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 6), darkM, s * 2.08, wingY - 0.72, -0.45, 0, 0, s * 0.98));

  const bootMeshes = [
    mk(new THREE.CylinderGeometry(0.125, 0.125, span * 0.42, 8), bootM, -span * 0.25, wingY, leadZ - 0.02, 0, 0, Math.PI / 2),
    mk(new THREE.CylinderGeometry(0.125, 0.125, span * 0.42, 8), bootM, span * 0.25, wingY, leadZ - 0.02, 0, 0, Math.PI / 2),
    mk(new THREE.CylinderGeometry(0.08, 0.08, 3.8, 6), bootM, 0, tY, vTailZ - 0.58, 0, 0, Math.PI / 2),
  ];
  root.add(...bootMeshes);

  const rimeGroup = new THREE.Group(), rimePieces = [];
  for (let i = 0; i < 18; i++) {
    const xP = ((i + 0.5) / 18 - 0.5) * (span - 0.7); if (Math.abs(xP) < 0.85) continue;
    const sh = mk(new THREE.DodecahedronGeometry(0.34, 0), rimeM, xP, wingY + ((i % 3) - 1) * 0.05, leadZ - 0.16, i * 0.5, i * 0.8, i * 0.3);
    sh.scale.set(1.8 + ((i * 37) % 7) * 0.15, 1.05 + (i % 4) * 0.16, 1.65 + (i % 5) * 0.18);
    rimeGroup.add(sh); rimePieces.push({ mesh: sh, baseScale: sh.scale.clone(), baseZ: sh.position.z });
  }
  for (const s of [-1, 1]) {
    const cr = mk(new THREE.BoxGeometry(span * 0.44, 0.11, chord * 0.46), rimeM, s * (span * 0.25), wingY + 0.14, leadZ + chord * 0.24);
    rimeGroup.add(cr); rimePieces.push({ mesh: cr, baseScale: cr.scale.clone(), baseZ: cr.position.z });
  }
  for (let i = -3; i <= 3; i++) {
    const ts = mk(new THREE.DodecahedronGeometry(0.19, 0), rimeM, i * 0.54, tY, vTailZ - 0.68); ts.scale.set(1.5, 0.9, 1.35);
    rimeGroup.add(ts); rimePieces.push({ mesh: ts, baseScale: ts.scale.clone(), baseZ: ts.position.z });
  }
  rimeGroup.visible = false; root.add(rimeGroup);

  const props = [];
  const addProp = (px, py, pz, r) => {
    const pg = new THREE.Group(); pg.position.set(px, py, pz);
    pg.add(mk(new THREE.ConeGeometry(0.22, 0.52, 8), mainM, 0, 0, 0, -Math.PI / 2), mk(new THREE.CircleGeometry(r, 18), bas(0xd9e8f5, { transparent: true, opacity: 0.22, side: THREE.DoubleSide })));
    for (let b = 0; b < 3; b++) pg.add(mk(new THREE.BoxGeometry(0.15, r * 2, 0.04), darkM, 0, 0, 0, 0, 0, (b * Math.PI) / 3));
    root.add(pg); props.push(pg);
  };
  if (isTwin) for (const s of [-1, 1]) { root.add(mk(new THREE.CylinderGeometry(0.38, 0.44, 2.35, 8), mainM, s * 2.58, wingY - 0.28, -1.35, Math.PI / 2)); addProp(s * 2.58, wingY - 0.28, -2.65, 1.18); }
  else if (isAmphib) { root.add(mk(new THREE.BoxGeometry(0.45, 1.15, 1.5), darkM, 0, wingY + 0.65, -0.75), mk(new THREE.CylinderGeometry(0.38, 0.42, 2.1, 8), mainM, 0, wingY + 1.18, -0.95, Math.PI / 2)); addProp(0, wingY + 1.18, -2.1, 1.2); }
  else addProp(0, 0.14, -fLen * 0.22 - 2.52, 1.18);

  const gearGroup = new THREE.Group();
  if (isFloat) for (const s of [-1, 1]) gearGroup.add(mk(new THREE.BoxGeometry(0.72, 0.64, 5.8), metalM, s * 1.45, -1.38, -0.35), mk(new THREE.ConeGeometry(0.46, 1.3, 6), mainM, s * 1.45, -1.35, -3.8, -Math.PI / 2), mk(new THREE.CylinderGeometry(0.06, 0.06, 1.55, 6), darkM, s * 1.12, -0.72, -1.2, 0, 0, -s * 0.36), mk(new THREE.CylinderGeometry(0.06, 0.06, 1.55, 6), darkM, s * 1.12, -0.72, 0.7, 0, 0, -s * 0.36));
  else if (isSki) for (const s of [-1, 1]) gearGroup.add(mk(new THREE.BoxGeometry(0.54, 0.11, 3.1), mainM, s * 1.25, -1.32, -0.55), mk(new THREE.BoxGeometry(0.54, 0.11, 0.58), mainM, s * 1.25, -1.16, -2.28, 0.55), mk(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 6), darkM, s * 0.96, -0.72, -0.55, 0, 0, -s * 0.42));
  else {
    if (isAmphib) { cabinShell.add(mk(new THREE.BoxGeometry(1.64, 0.62, fLen * 0.62), darkM, 0, -0.68, -0.4)); for (const s of [-1, 1]) root.add(mk(new THREE.BoxGeometry(0.42, 0.34, 1.9), mainM, s * (span * 0.42), wingY - 1.1, -0.5)); }
    for (const s of [-1, 1]) gearGroup.add(mk(new THREE.CylinderGeometry(0.065, 0.065, 1.2, 6), darkM, s * 1.15, -0.78, -0.45, 0, 0, -s * 0.35), mk(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12), darkM, s * 1.35, -1.28, -0.45, 0, 0, Math.PI / 2));
    gearGroup.add(mk(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 10), darkM, 0, -1.22, isTwin ? -3.1 : 3.2, 0, 0, Math.PI / 2));
  }
  root.add(gearGroup);

  const strobe = mk(new THREE.SphereGeometry(0.17, 8, 8), bas(0xffffff), 0, 2.42, vTailZ);
  const landingBeam = mk(new THREE.ConeGeometry(4.4, 38, 12, 1, true), bas(0xfff0c2, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }), 0, -0.25, -21, Math.PI / 2);
  root.add(mk(new THREE.SphereGeometry(0.18, 8, 8), bas(0xff3b30), -span * 0.5, wingY + 0.06, -0.6), mk(new THREE.SphereGeometry(0.18, 8, 8), bas(0x34f078), span * 0.5, wingY + 0.06, -0.6), strobe, landingBeam);

  const MAX = 84, chunkMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.32, 0), rimeM, MAX);
  chunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); chunkMesh.frustumCulled = false;
  const chunks = Array.from({ length: MAX }, () => ({ alive: false, age: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, scale: 1 }));
  const zm = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) chunkMesh.setMatrixAt(i, zm);
  chunkMesh.instanceMatrix.needsUpdate = true;

  return { root, cabinShell, chunkMesh, chunks, props, bootMeshes, rimeGroup, rimePieces, gearGroup, leftFlap, rightFlap, leftAileron, rightAileron, elevator, rudder, strobe, landingBeam, span, wingY, leadZ, isAmphib };
}

export function setAircraftCockpitMode(craft, isCockpit) {
  if (!craft) return;
  craft.cabinShell.visible = !isCockpit;
  for (const p of craft.rimePieces) p.mesh.visible = !isCockpit || (p.mesh.position.x < -2.3 && p.mesh.position.z < 0);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

export function spawnShedIceChunks(craft, st, count = 28) {
  let n = 0;
  const sY = Math.sin(st.yawRad), cY = Math.cos(st.yawRad);
  for (let i = 0; i < craft.chunks.length && n < count; i++) {
    const c = craft.chunks[i]; if (c.alive) continue;
    const sf = ((n * 0.61803) % 1) * 2 - 1, off = sf * (craft.span * 0.45);
    if (Math.abs(off) < 0.75) continue;
    c.alive = true; c.age = 0; c.life = 1.3 + (n % 5) * 0.28;
    c.x = st.x + cY * off + sY * -craft.leadZ; c.y = st.y + craft.wingY + ((n % 3) - 1) * 0.16; c.z = st.z + sY * off - cY * -craft.leadZ;
    const bk = 13 + (n % 7) * 3.4;
    c.vx = st.vx - sY * bk + cY * sf * 3.2; c.vy = st.vy + 2.1 - (n % 4) * 1.1; c.vz = st.vz + cY * bk + sY * sf * 3.2;
    c.rx = n * 0.7; c.ry = n * 1.1; c.rz = n * 0.4; c.scale = 0.8 + (n % 5) * 0.36; n++;
  }
}

export function updateAircraftVisuals(craft, st, dt, t) {
  const bX = st.buffet > 0.05 ? Math.sin(t * 41) * st.buffet * 0.04 : 0, bR = st.buffet > 0.05 ? Math.cos(t * 33) * st.buffet * 0.035 : 0;
  craft.root.position.set(st.x, st.y, st.z); craft.root.rotation.order = 'YXZ';
  craft.root.rotation.set(st.pitchRad + bX, -st.yawRad, -st.rollRad + bR);
  for (const p of craft.props) p.rotation.z += (18 + st.throttle * 46) * dt;

  craft.leftFlap.rotation.x = craft.rightFlap.rotation.x = st.flaps === 2 ? 0.58 : st.flaps === 1 ? 0.28 : 0;
  craft.leftAileron.rotation.x = st.controlAileron * 0.36; craft.rightAileron.rotation.x = -st.controlAileron * 0.36;
  craft.elevator.rotation.x = -st.controlElevator * 0.34; craft.rudder.rotation.y = st.controlRudder * 0.38;
  if (craft.isAmphib) craft.gearGroup.visible = st.gearDown;

  const pulse = st.bootActiveTimer > 0 ? 1 + 0.42 * Math.abs(Math.sin(t * 8.5)) : 1;
  for (const b of craft.bootMeshes) b.scale.set(pulse, 1, pulse);

  const ice = Math.max(0, Math.min(1, st.iceLoad));
  craft.rimeGroup.visible = ice > 0.03;
  if (craft.rimeGroup.visible) {
    const th = 0.32 + ice * 1.52;
    for (const p of craft.rimePieces) { p.mesh.scale.set(p.baseScale.x * (0.68 + ice * 0.54), p.baseScale.y * th, p.baseScale.z * th); p.mesh.position.z = p.baseZ - ice * 0.14; }
  }
  if (st.shedBurstPending > 0) { spawnShedIceChunks(craft, st, Math.min(38, st.shedBurstPending)); st.shedBurstPending = 0; }

  let dirty = false;
  for (let i = 0; i < craft.chunks.length; i++) {
    const c = craft.chunks[i]; if (!c.alive) continue;
    dirty = true; c.age += dt;
    if (c.age >= c.life) { c.alive = false; _m.makeScale(0, 0, 0); craft.chunkMesh.setMatrixAt(i, _m); continue; }
    c.vy -= 9.5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += 5.2 * dt; c.ry += 4.1 * dt;
    _p.set(c.x, c.y, c.z); _e.set(c.rx, c.ry, c.rz); _q.setFromEuler(_e); _s.setScalar(c.scale * (1 - Math.pow(c.age / c.life, 2)));
    _m.compose(_p, _q, _s); craft.chunkMesh.setMatrixAt(i, _m);
  }
  if (dirty) craft.chunkMesh.instanceMatrix.needsUpdate = true;
  craft.strobe.visible = Math.floor(t * 3.5) % 4 === 0; craft.landingBeam.visible = Boolean(st.landingLights);
}

export function buildHangarDiorama() {
  const g = new THREE.Group();
  const flM = std(0x454e59, 0.85, { metalness: 0.12 }), tmM = std(0x6b4e38, 0.82), stM = std(0x333f4d, 0.52, { metalness: 0.45 });
  const lmM = bas(0xffdf99), fuM = std(0xd94126, 0.48), icM = std(0x32bde8, 0.42), spM = bas(0xf2b63d);
  g.add(
    mk(new THREE.BoxGeometry(36, 0.7, 36), flM, 0, -1.78, 0),
    mk(new THREE.PlaneGeometry(0.4, 28), spM, -9.2, -1.41, 0, -Math.PI / 2), mk(new THREE.PlaneGeometry(0.4, 28), spM, 9.2, -1.41, 0, -Math.PI / 2),
    mk(new THREE.BoxGeometry(0.7, 11.5, 28), tmM, -14.2, 4.1, 0), mk(new THREE.BoxGeometry(0.7, 11.5, 28), tmM, 14.2, 4.1, 0),
    mk(new THREE.BoxGeometry(29.2, 0.6, 28.4), stM, 0, 9.8, 0), mk(new THREE.BoxGeometry(29, 2.2, 0.9), stM, 0, 8.6, 13.8),
    mk(new THREE.BoxGeometry(3.2, 10.5, 0.9), tmM, -12.6, 3.8, 13.8), mk(new THREE.BoxGeometry(3.2, 10.5, 0.9), tmM, 12.6, 3.8, 13.8),
    mk(new THREE.BoxGeometry(2.8, 1.1, 1.2), std(0xa67c52, 0.85), 11.2, -0.86, 0.4)
  );
  for (let z = -9; z <= 9; z += 6) { g.add(mk(new THREE.BoxGeometry(28.5, 0.45, 0.45), stM, 0, 9.1, z)); for (const x of [-5.2, 5.2]) g.add(mk(new THREE.BoxGeometry(2.2, 0.22, 0.7), lmM, x, 8.75, z)); }
  for (let i = 0; i < 3; i++) g.add(mk(new THREE.CylinderGeometry(0.48, 0.48, 1.32, 10), fuM, 8.2 + i * 1.15, -0.76, -5.2 + (i % 2) * 0.7), mk(new THREE.CylinderGeometry(0.44, 0.44, 1.22, 10), icM, 1.8 + i * 1.05, -0.8, -6.4));
  const l1 = new THREE.PointLight(0xffcf87, 3.4, 52, 1); l1.position.set(-2, 7.2, -5.5);
  const l2 = new THREE.PointLight(0xffe1b5, 2.6, 48, 1); l2.position.set(5, 6.4, 4.5);
  g.add(l1, l2); g.visible = false;
  return g;
}
