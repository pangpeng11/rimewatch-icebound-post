// Procedural 3D airframes (5 distinct models), articulated control surfaces,
// growing crystalline rime ice meshes, pulsing pneumatic de-ice boots,
// shedding 3D ice chunks, navigation/landing lights, and 3D hangar diorama.

const THREE = globalThis.THREE;

export function buildAirframeMesh(airframe) {
  const root = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color: airframe.liveryMain, roughness: 0.42, metalness: 0.18 });
  const trimMat = new THREE.MeshStandardMaterial({ color: airframe.liveryTrim, roughness: 0.48, metalness: 0.12 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222933, roughness: 0.62, metalness: 0.35 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x9aa7b5, roughness: 0.32, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x16293d, roughness: 0.12, metalness: 0.65, transparent: true, opacity: 0.78 });
  const glowCabinMat = new THREE.MeshBasicMaterial({ color: 0xffc766 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.85, metalness: 0.08 });
  const rimeMat = new THREE.MeshStandardMaterial({
    color: 0xeef8ff,
    emissive: 0x5d8eb8,
    emissiveIntensity: 0.28,
    roughness: 0.34,
    metalness: 0.05,
    flatShading: true,
  });

  const isTwin = airframe.id === 'twin';
  const isSki = airframe.id === 'skiplane';
  const isFloat = airframe.id === 'floatplane';
  const isAmphib = airframe.id === 'amphibian';
  const span = isTwin ? 13.6 : isAmphib ? 13.0 : isFloat ? 11.8 : 11.2;
  const fuseLen = isTwin ? 10.6 : isAmphib ? 10.2 : 8.6;

  // Fuselage cabin + nose + tapered tailcone
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.38, fuseLen * 0.44), trimMat);
  cabin.position.set(0, 0.25, -0.35);
  root.add(cabin);

  // Rescue orange belly stripe & top cowling
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, fuseLen * 0.46), mainMat);
  stripe.position.set(0, -0.18, -0.35);
  root.add(stripe);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.74, 2.2, 8), mainMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.14, -fuseLen * 0.22 - 1.35);
  root.add(nose);

  const glare = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 1.7), darkMat);
  glare.position.set(0, 0.64, -fuseLen * 0.22 - 1.15);
  root.add(glare);

  // Cockpit windshield & warm lit side windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.64, 0.95), glassMat);
  windshield.position.set(0, 0.78, -fuseLen * 0.22 - 0.12);
  windshield.rotation.x = 0.48;
  root.add(windshield);

  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.34), glowCabinMat);
      win.position.set(side * 0.76, 0.42, -1.1 + i * 0.85);
      win.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      root.add(win);
    }
  }

  // Tapered tailboom
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.68, fuseLen * 0.48, 8), trimMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.set(0, 0.3, fuseLen * 0.24 + 0.55);
  root.add(tailCone);

  // Vertical stabilizer & articulated rudder
  const vTailZ = fuseLen * 0.48 + 0.2;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.05, 1.45), mainMat);
  fin.position.set(0, 1.35, vTailZ);
  root.add(fin);

  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 0.62), trimMat);
  rudder.position.set(0, 1.32, vTailZ + 0.82);
  root.add(rudder);

  // Horizontal tailplane & elevator
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.92), trimMat);
  hStab.position.set(0, isAmphib ? 1.55 : 0.62, vTailZ - 0.1);
  root.add(hStab);

  const elevator = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.11, 0.42), mainMat);
  elevator.position.set(0, isAmphib ? 1.55 : 0.62, vTailZ + 0.52);
  root.add(elevator);

  // High main wing + angled wingtips + lift struts
  const wingY = isAmphib ? 1.25 : 0.96;
  const wingChord = isTwin ? 2.05 : 1.75;
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(span, 0.22, wingChord), trimMat);
  mainWing.position.set(0, wingY, -0.55);
  root.add(mainWing);

  // High-visibility rescue wingtips & shoulder bands
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, wingChord * 0.92), mainMat);
    tip.position.set(side * (span * 0.5 - 0.55), wingY + 0.04, -0.52);
    root.add(tip);

    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.9, 6), darkMat);
    strut.position.set(side * 2.05, wingY - 0.72, -0.45);
    strut.rotation.z = side * 0.98;
    root.add(strut);
  }

  // Articulated flaps & ailerons
  const leftFlap = new THREE.Mesh(new THREE.BoxGeometry(span * 0.22, 0.1, 0.48), mainMat);
  leftFlap.position.set(-span * 0.18, wingY - 0.04, -0.55 + wingChord * 0.5 + 0.18);
  const rightFlap = leftFlap.clone();
  rightFlap.position.x = span * 0.18;
  root.add(leftFlap, rightFlap);

  const leftAileron = new THREE.Mesh(new THREE.BoxGeometry(span * 0.18, 0.1, 0.42), trimMat);
  leftAileron.position.set(-span * 0.39, wingY - 0.02, -0.55 + wingChord * 0.5 + 0.15);
  const rightAileron = leftAileron.clone();
  rightAileron.position.x = span * 0.39;
  root.add(leftAileron, rightAileron);

  // Pneumatic black rubber de-ice boots on wing & tail leading edges
  const bootMeshes = [];
  const leadZ = -0.55 - wingChord * 0.5;
  for (const side of [-1, 1]) {
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, span * 0.42, 8), bootMat);
    boot.rotation.z = Math.PI / 2;
    boot.position.set(side * (span * 0.25), wingY, leadZ - 0.02);
    root.add(boot);
    bootMeshes.push(boot);
  }
  const tailBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 3.8, 6), bootMat);
  tailBoot.rotation.z = Math.PI / 2;
  tailBoot.position.set(0, isAmphib ? 1.55 : 0.62, vTailZ - 0.58);
  root.add(tailBoot);
  bootMeshes.push(tailBoot);

  // Growing crystalline rime ice group (jagged shards along both wing leading edges, tail & struts!)
  const rimeGroup = new THREE.Group();
  const rimePieces = [];
  const segCount = 16;
  for (let i = 0; i < segCount; i++) {
    const frac = (i + 0.5) / segCount;
    const xPos = (frac - 0.5) * (span - 0.8);
    if (Math.abs(xPos) < 0.85) continue;
    const w = 0.62 + ((i * 37) % 10) * 0.04;
    const h = 0.34 + ((i * 19) % 7) * 0.045;
    const d = 0.52 + ((i * 29) % 9) * 0.055;
    const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), rimeMat);
    shard.scale.set(w / 0.32, h / 0.32, d / 0.32);
    shard.position.set(xPos, wingY + ((i % 3) - 1) * 0.04, leadZ - 0.14);
    shard.rotation.set(i * 0.5, i * 0.8, i * 0.3);
    rimeGroup.add(shard);
    rimePieces.push({ mesh: shard, baseScale: shard.scale.clone(), baseZ: shard.position.z });
  }
  // Tailplane rime shards + prop-hub frost + dorsal frost ridge
  for (let i = -3; i <= 3; i++) {
    const tShard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), rimeMat);
    tShard.position.set(i * 0.54, isAmphib ? 1.55 : 0.62, vTailZ - 0.66);
    tShard.scale.set(1.5, 0.85, 1.3);
    rimeGroup.add(tShard);
    rimePieces.push({ mesh: tShard, baseScale: tShard.scale.clone(), baseZ: tShard.position.z });
  }
  // Wing upper-surface frosted crust plates
  for (const side of [-1, 1]) {
    const crust = new THREE.Mesh(new THREE.BoxGeometry(span * 0.44, 0.08, wingChord * 0.42), rimeMat);
    crust.position.set(side * (span * 0.25), wingY + 0.13, leadZ + wingChord * 0.22);
    rimeGroup.add(crust);
    rimePieces.push({ mesh: crust, baseScale: crust.scale.clone(), baseZ: crust.position.z });
  }
  rimeGroup.visible = false;
  root.add(rimeGroup);

  // Engines & spinning propellers
  const props = [];
  const addProp = (px, py, pz, radius) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, py, pz);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 8), mainMat);
    spinner.rotation.x = -Math.PI / 2;
    pGroup.add(spinner);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, radius * 2, 0.04), darkMat);
      blade.rotation.z = (b * Math.PI) / 3;
      pGroup.add(blade);
    }
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 18),
      new THREE.MeshBasicMaterial({ color: 0xcfdce8, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
    );
    pGroup.add(disc);
    root.add(pGroup);
    props.push(pGroup);
  };

  if (isTwin) {
    for (const side of [-1, 1]) {
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 2.3, 8), mainMat);
      nac.rotation.x = Math.PI / 2;
      nac.position.set(side * 2.55, wingY - 0.28, -1.35);
      root.add(nac);
      addProp(side * 2.55, wingY - 0.28, -2.62, 1.15);
    }
  } else if (isAmphib) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, 1.5), darkMat);
    pylon.position.set(0, wingY + 0.65, -0.75);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 2.1, 8), mainMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(0, wingY + 1.18, -0.95);
    root.add(pylon, pod);
    addProp(0, wingY + 1.18, -2.1, 1.2);
  } else {
    addProp(0, 0.14, -fuseLen * 0.22 - 2.52, 1.18);
  }

  // Undercarriage (wheels / snow skis / pontoons / amphibian hull + retractable gear)
  const gearGroup = new THREE.Group();
  if (isFloat) {
    for (const side of [-1, 1]) {
      const pontoon = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.64, 5.8), metalMat);
      pontoon.position.set(side * 1.45, -1.38, -0.35);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.3, 6), mainMat);
      bow.rotation.x = -Math.PI / 2;
      bow.position.set(side * 1.45, -1.35, -3.8);
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.55, 6), darkMat);
      leg1.position.set(side * 1.12, -0.72, -1.2);
      leg1.rotation.z = -side * 0.36;
      const leg2 = leg1.clone();
      leg2.position.z = 0.7;
      gearGroup.add(pontoon, bow, leg1, leg2);
    }
  } else if (isSki) {
    for (const side of [-1, 1]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 3.1), mainMat);
      ski.position.set(side * 1.25, -1.32, -0.55);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.58), mainMat);
      tip.position.set(side * 1.25, -1.16, -2.28);
      tip.rotation.x = 0.55;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 6), darkMat);
      strut.position.set(side * 0.96, -0.72, -0.55);
      strut.rotation.z = -side * 0.42;
      gearGroup.add(ski, tip, strut);
    }
  } else {
    if (isAmphib) {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, fuseLen * 0.62), darkMat);
      hull.position.set(0, -0.68, -0.4);
      root.add(hull);
      for (const side of [-1, 1]) {
        const sponson = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 1.9), mainMat);
        sponson.position.set(side * (span * 0.42), wingY - 1.1, -0.5);
        root.add(sponson);
      }
    }
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), darkMat);
      leg.position.set(side * 1.15, -0.78, -0.45);
      leg.rotation.z = -side * 0.35;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 1.35, -1.28, -0.45);
      gearGroup.add(leg, wheel);
    }
    const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10), darkMat);
    noseWheel.rotation.z = Math.PI / 2;
    noseWheel.position.set(0, -1.22, isTwin ? -3.1 : 3.2);
    gearGroup.add(noseWheel);
  }
  root.add(gearGroup);

  // Navigation lights (port red, starboard green, tail strobe) + landing light cone
  const portLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  portLight.position.set(-span * 0.5, wingY + 0.06, -0.6);
  const stbdLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x34d366 }));
  stbdLight.position.set(span * 0.5, wingY + 0.06, -0.6);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  strobe.position.set(0, 2.42, vTailZ);
  root.add(portLight, stbdLight, strobe);

  const landingBeam = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 34, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff0c2, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })
  );
  landingBeam.rotation.x = Math.PI / 2;
  landingBeam.position.set(0, -0.25, -19.5);
  root.add(landingBeam);

  // World-space ice-chunk shedding pool (preallocated InstancedMesh for crisp low-draw-call burst)
  const MAX_CHUNKS = 72;
  const chunkMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.24, 0), rimeMat, MAX_CHUNKS);
  chunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chunkMesh.frustumCulled = false;
  const chunks = Array.from({ length: MAX_CHUNKS }, () => ({
    alive: false,
    age: 0,
    life: 1,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    scale: 1,
  }));
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX_CHUNKS; i++) chunkMesh.setMatrixAt(i, zeroMat);
  chunkMesh.instanceMatrix.needsUpdate = true;

  return {
    root,
    chunkMesh,
    chunks,
    props,
    bootMeshes,
    rimeGroup,
    rimePieces,
    gearGroup,
    leftFlap,
    rightFlap,
    leftAileron,
    rightAileron,
    elevator,
    rudder,
    strobe,
    landingBeam,
    span,
    wingY,
    leadZ,
    isAmphib,
  };
}

const _tmpMat = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();

export function spawnShedIceChunks(craft, state, count = 24) {
  let spawned = 0;
  const cosY = Math.cos(state.yawRad);
  const sinY = Math.sin(state.yawRad);
  const fwdX = sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = sinY;

  for (let i = 0; i < craft.chunks.length && spawned < count; i++) {
    const c = craft.chunks[i];
    if (c.alive) continue;
    const spanFrac = ((spawned * 0.61803) % 1) * 2 - 1;
    const sideOff = spanFrac * (craft.span * 0.44);
    if (Math.abs(sideOff) < 0.7) continue;
    c.alive = true;
    c.age = 0;
    c.life = 1.2 + (spawned % 5) * 0.28;
    c.x = state.x + rightX * sideOff + fwdX * (-craft.leadZ);
    c.y = state.y + craft.wingY + ((spawned % 3) - 1) * 0.14;
    c.z = state.z + rightZ * sideOff + fwdZ * (-craft.leadZ);
    // Stream backward & slightly outward relative to aircraft
    const backSpeed = 16 + (spawned % 7) * 3.8;
    c.vx = state.vx - fwdX * backSpeed + rightX * (spanFrac * 3.5);
    c.vy = state.vy + 1.8 - (spawned % 4) * 1.1;
    c.vz = state.vz - fwdZ * backSpeed + rightZ * (spanFrac * 3.5);
    c.rx = spawned * 0.7;
    c.ry = spawned * 1.1;
    c.rz = spawned * 0.4;
    c.scale = 0.65 + (spawned % 5) * 0.34;
    spawned++;
  }
}

export function updateAircraftVisuals(craft, state, dt, timeSec) {
  // Position & orientation (YXZ Euler matches heading, pitch, bank)
  const buffetX = state.buffet > 0.05 ? Math.sin(timeSec * 41) * state.buffet * 0.04 : 0;
  const buffetR = state.buffet > 0.05 ? Math.cos(timeSec * 33) * state.buffet * 0.035 : 0;
  craft.root.position.set(state.x, state.y, state.z);
  craft.root.rotation.order = 'YXZ';
  craft.root.rotation.set(state.pitchRad + buffetX, -state.yawRad, -state.rollRad + buffetR);

  // Spin propellers
  const spinRate = 18 + state.throttle * 46;
  for (const p of craft.props) p.rotation.z += spinRate * dt;

  // Control surfaces & retractable amphibian gear
  const flapAngle = state.flaps === 2 ? 0.58 : state.flaps === 1 ? 0.28 : 0;
  craft.leftFlap.rotation.x = flapAngle;
  craft.rightFlap.rotation.x = flapAngle;
  craft.leftAileron.rotation.x = state.controlAileron * 0.36;
  craft.rightAileron.rotation.x = -state.controlAileron * 0.36;
  craft.elevator.rotation.x = -state.controlElevator * 0.34;
  craft.rudder.rotation.y = state.controlRudder * 0.38;
  if (craft.isAmphib) craft.gearGroup.visible = state.gearDown;

  // Pulsing pneumatic de-ice boots
  const bootPulse = state.bootActiveTimer > 0 ? 1 + 0.38 * Math.abs(Math.sin(timeSec * 8.5)) : 1.0;
  for (const b of craft.bootMeshes) {
    b.scale.set(bootPulse, 1, bootPulse);
  }

  // Growing jagged rime ice mesh along wings & tail
  const ice = Math.max(0, Math.min(1, state.iceLoad));
  craft.rimeGroup.visible = ice > 0.03;
  if (craft.rimeGroup.visible) {
    const thick = 0.28 + ice * 1.45;
    for (const p of craft.rimePieces) {
      p.mesh.scale.set(p.baseScale.x * (0.65 + ice * 0.55), p.baseScale.y * thick, p.baseScale.z * thick);
      p.mesh.position.z = p.baseZ - ice * 0.14;
    }
  }

  // Spawn shedding chunks when de-ice triggers
  if (state.shedBurstPending > 0) {
    spawnShedIceChunks(craft, state, Math.min(34, state.shedBurstPending));
    state.shedBurstPending = 0;
  }

  // Step & upload shedding chunk instances
  let anyUpdated = false;
  for (let i = 0; i < craft.chunks.length; i++) {
    const c = craft.chunks[i];
    if (!c.alive) continue;
    anyUpdated = true;
    c.age += dt;
    if (c.age >= c.life) {
      c.alive = false;
      _tmpMat.makeScale(0, 0, 0);
      craft.chunkMesh.setMatrixAt(i, _tmpMat);
      continue;
    }
    c.vy -= 9.5 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z += c.vz * dt;
    c.rx += 5.2 * dt;
    c.ry += 4.1 * dt;
    const fade = 1 - Math.pow(c.age / c.life, 2);
    _tmpPos.set(c.x, c.y, c.z);
    _tmpEuler.set(c.rx, c.ry, c.rz);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.setScalar(c.scale * fade);
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    craft.chunkMesh.setMatrixAt(i, _tmpMat);
  }
  if (anyUpdated) craft.chunkMesh.instanceMatrix.needsUpdate = true;

  // Strobe blink & landing light beam
  craft.strobe.visible = Math.floor(timeSec * 3.5) % 4 === 0;
  craft.landingBeam.visible = Boolean(state.landingLights);
}

export function buildHangarDiorama() {
  const g = new THREE.Group();
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x383e46, roughness: 0.88, metalness: 0.15 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x4b3b30, roughness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a333d, roughness: 0.55, metalness: 0.5 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
  const drumFuelMat = new THREE.MeshStandardMaterial({ color: 0xc93b24, roughness: 0.5 });
  const drumIceMat = new THREE.MeshStandardMaterial({ color: 0x2aa8d9, roughness: 0.45 });

  // Concrete apron + hangar bay interior
  const floor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 34), floorMat);
  floor.position.set(0, -1.62, 0);
  g.add(floor);

  // Yellow safety bay stripes
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe6a62e });
  for (const sx of [-9.5, 9.5]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 24), stripeMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(sx, -1.4, 0);
    g.add(line);
  }

  // Timber & steel walls (left, right, back — front wide open toward snow fjord!)
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 11.5, 28), wallMat);
  leftW.position.set(-14.5, 4.1, 1);
  const rightW = leftW.clone();
  rightW.position.x = 14.5;
  const backW = new THREE.Mesh(new THREE.BoxGeometry(29.6, 11.5, 0.6), wallMat);
  backW.position.set(0, 4.1, 14.5);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(30, 0.5, 29), steelMat);
  roof.position.set(0, 9.8, 1);
  g.add(leftW, rightW, backW, roof);

  // Overhead rafters + warm glowing sodium worklamps
  for (let z = -9; z <= 9; z += 6) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(29, 0.45, 0.45), steelMat);
    beam.position.set(0, 9.2, z);
    g.add(beam);
    for (const lx of [-5.5, 5.5]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 0.65), lampMat);
      lamp.position.set(lx, 8.85, z);
      g.add(lamp);
    }
  }

  // Fuel drums (red) and De-Ice Glycol canisters (cyan) + spare boot crate
  for (let i = 0; i < 3; i++) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.18, 10), drumFuelMat);
    drum.position.set(-9.2 + i * 1.05, -0.82, -5.2 + (i % 2) * 0.7);
    g.add(drum);
  }
  for (let i = 0; i < 3; i++) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 10), drumIceMat);
    can.position.set(8.8 + i * 0.95, -0.88, -4.5);
    g.add(can);
  }
  const crate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 1.2), new THREE.MeshStandardMaterial({ color: 0x997349, roughness: 0.85 }));
  crate.position.set(-10.5, -0.88, 3.2);
  g.add(crate);

  // Warm interior hangar point light
  const warmLight = new THREE.PointLight(0xffbe6b, 2.2, 42, 1.2);
  warmLight.position.set(0, 7.2, -1);
  g.add(warmLight);

  g.visible = false;
  return g;
}
