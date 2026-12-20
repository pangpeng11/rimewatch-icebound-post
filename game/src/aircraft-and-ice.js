// 5 procedural 3D airframes (rescue-orange/cream contrast), serrated aerodynamic rime glaze,
// pulsing boots + amber worn patch, shattering ice shards, cockpit overhang & Nordic hangar diorama.
const TH = globalThis.THREE, { Group, Mesh, InstancedMesh, Matrix4, Quaternion, Vector3, Euler, BoxGeometry: Box, PlaneGeometry: Pln, CylinderGeometry: Cyl, SphereGeometry: Sph, ConeGeometry: Cone, PointLight, MeshStandardMaterial, MeshBasicMaterial, DoubleSide } = TH;
const { PI, sin, cos, abs, min, max, pow, floor } = Math;

export function buildAirframeMesh(af) {
  const root = new Group(), extBody = new Group(), cockpitExt = new Group(); root.add(extBody, cockpitExt);
  const mainM = std(af.liveryMain, .36, .16), trimM = std(af.liveryTrim, .42, .1), darkM = std(0x1a212a, .58, .38), metalM = std(0xa6b4c2, .3, .72);
  const glassM = std(0x12263b, .12, .7, { transparent: true, opacity: .82 }), winM = bas(0xffd275), bootM = std(0x101419, .88);
  const patchM = std(0xffb42e, .42, 0, { emissive: 0xb86d08, emissiveIntensity: .55 });
  const rimeM = std(0xecfbff, .2, 0, { emissive: 0x74dcff, emissiveIntensity: .5, flatShading: true });
  const shardM = std(0xf4fdff, .14, 0, { emissive: 0x9ceeff, emissiveIntensity: .78, flatShading: true });

  const isTwin = af.id === 'twin', isSki = af.id === 'skiplane', isFloat = af.id === 'floatplane', isAmphib = af.id === 'amphibian';
  const spn = isTwin ? 14 : isAmphib ? 13 : isFloat ? 11.8 : 11.2, fl = isTwin ? 10.6 : isAmphib ? 10.2 : 8.6;
  const wy = isAmphib ? 1.28 : 1.04, ch = isTwin ? 2.02 : 1.76, lz = -.55 - ch * .5, vz = fl * .48 + .2, ty = isAmphib ? 1.55 : .64;

  add(extBody, [
    [bx(1.52,1.38,fl*.44),trimM,0,.25,-.35],[bx(1.56,.58,fl*.47),mainM,0,-.18,-.35],[bx(1.58,.15,fl*.48),darkM,0,.12,-.35],
    [cy(.45,.76,2.3,10),mainM,0,.14,-fl*.22-1.35,PI/2],[bx(.92,.13,1.75),darkM,0,.65,-fl*.22-1.12],[bx(1.4,.64,.96),glassM,0,.78,-fl*.22-.12,.48],
    [cy(.24,.68,fl*.48,10),trimM,0,.3,fl*.24+.55,-PI/2],[bx(.16,2.1,1.5),mainM,0,1.38,vz],[bx(.18,.42,1.54),trimM,0,1.85,vz],
    [bx(4.3,.14,.92),mainM,0,ty,vz-.1],[bx(spn,.2,ch),mainM,0,wy,-.55],[bx(spn*.84,.215,ch*.34),trimM,0,wy+.005,-.4],
  ]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) extBody.add(mk(pl(.56,.34),winM,s*.78,.44,-1.1+i*.85,0,s*PI/2));
    add(extBody, [[bx(1.35,.23,ch*.96),mainM,s*(spn*.5-.65),wy+.03,-.53],[cy(.045,.045,2.85,6),darkM,s*2.15,wy-.7,-.45,0,0,s*.98]]);
  }

  const rudder = mk(bx(.14,1.85,.62),trimM,0,1.32,vz+.82), elevator = mk(bx(4.1,.11,.42),trimM,0,ty,vz+.52);
  const leftFlap = mk(bx(spn*.22,.1,.46),trimM,-spn*.18,wy-.04,-.39+ch*.5), rightFlap = mk(bx(spn*.22,.1,.46),trimM,spn*.18,wy-.04,-.39+ch*.5);
  const leftAileron = mk(bx(spn*.18,.1,.4),mainM,-spn*.39,wy-.02,-.41+ch*.5), rightAileron = mk(bx(spn*.18,.1,.4),mainM,spn*.39,wy-.02,-.41+ch*.5);
  const portBoot = mk(cy(.115,.115,spn*.44),bootM,-spn*.255,wy,lz-.01,0,0,PI/2), stbdBoot = mk(cy(.115,.115,spn*.44),bootM,spn*.255,wy,lz-.01,0,0,PI/2);
  const tailBoot = mk(cy(.075,.075,3.9,6),bootM,0,ty,vz-.58,0,0,PI/2), bootPatch = mk(cy(.155,.155,1.85),patchM,spn*.28,wy+.02,lz-.025,0,0,PI/2);
  const bootMeshes = [portBoot, stbdBoot, tailBoot];
  extBody.add(rudder, elevator, leftFlap, rightFlap, leftAileron, rightAileron, ...bootMeshes, bootPatch);

  const rimeGroup = new Group(), rimePieces = [];
  const addR = (m, side) => { rimeGroup.add(m); rimePieces.push({ mesh: m, side, baseScale: m.scale.clone(), baseZ: m.position.z }); };
  for (const side of [-1, 1]) {
    const sh = mk(cy(.1,.13,spn*.43,5),rimeM,side*spn*.255,wy+.03,lz-.1,0,0,PI/2); sh.scale.set(.95,1,1.45); addR(sh,side);
    addR(mk(bx(spn*.43,.075,ch*.42),rimeM,side*spn*.255,wy+.125,lz+ch*.22),side);
    for (let k = 0; k < 7; k++) { const xP = side*spn*.5*(.14+(k/6)*.8); if (abs(xP)<1.1) continue; const hn = mk(cn(.1,.34,4),rimeM,xP,wy+.03,lz-.2,-PI/2+((k%3)-1)*.08,0,k*.5); hn.scale.set(1.5+(k%3)*.3,1,.52); addR(hn,side); }
  }
  const ti = mk(cy(.065,.09,3.85,5),rimeM,0,ty+.02,vz-.64,0,0,PI/2); ti.scale.set(.85,1,1.35); addR(ti,0);
  rimeGroup.visible = false; extBody.add(rimeGroup);
  add(cockpitExt, [[bx(3.2,.12,1.1),mainM,-3.55,wy+.96,-2.3,0,0,-.08],[bx(3,.06,.2),rimeM,-3.55,wy+.91,-2.88,0,0,-.08],[cy(.026,.026,2.25,6),darkM,-2.7,wy+.28,-2.2,0,0,-.74]]);
  cockpitExt.visible = false;

  const props = [];
  const addProp = (px, py, pz, r) => {
    const pg = grp(extBody,px,py,pz,0,[[cn(.22,.52),mainM,0,0,0,-PI/2],[new TH.CircleGeometry(r,18),bas(0xd9e8f5,.24,{side:DoubleSide})]]);
    for (let b = 0; b < 3; b++) pg.add(mk(bx(.13,r*1.96,.035),darkM,0,0,0,0,0,b*PI/3)); props.push(pg);
  };
  if (isTwin) for (const s of [-1, 1]) { add(extBody,[[cy(.36,.44,2.35,10),mainM,s*2.58,wy-.26,-1.35,PI/2],[cy(.38,.38,.4,10),darkM,s*2.58,wy-.26,-2.35,PI/2]]); addProp(s*2.58,wy-.26,-2.65,1.18); }
  else if (isAmphib) { add(extBody,[[bx(.45,1.15,1.5),darkM,0,wy+.65,-.75],[cy(.38,.42,2.1),mainM,0,wy+1.18,-.95,PI/2]]); addProp(0,wy+1.18,-2.1,1.2); }
  else addProp(0,.14,-fl*.22-2.52,1.18);

  const gearGroup = new Group();
  if (isFloat) for (const s of [-1, 1]) add(gearGroup,[[bx(.72,.64,5.8),metalM,s*1.45,-1.38,-.35],[cn(.46,1.3,6),mainM,s*1.45,-1.35,-3.8,-PI/2],[cy(.055,.055,1.55,6),darkM,s*1.12,-.72,-1.2,0,0,-s*.36],[cy(.055,.055,1.55,6),darkM,s*1.12,-.72,.7,0,0,-s*.36]]);
  else if (isSki) for (const s of [-1, 1]) add(gearGroup,[[bx(.54,.11,3.2),mainM,s*1.25,-1.32,-.55],[bx(.54,.11,.62),mainM,s*1.25,-1.14,-2.32,.55],[cy(.055,.055,1.35,6),darkM,s*.96,-.72,-.55,0,0,-s*.42]]);
  else {
    if (isAmphib) { extBody.add(mk(bx(1.64,.62,fl*.62),darkM,0,-.68,-.4)); for (const s of [-1,1]) extBody.add(mk(bx(.42,.34,1.9),mainM,s*spn*.42,wy-1.1,-.5)); }
    for (const s of [-1, 1]) add(gearGroup,[[cy(.06,.06,1.2,6),darkM,s*1.15,-.78,-.45,0,0,-s*.35],[cy(.38,.38,.26,12),darkM,s*1.35,-1.28,-.45,0,0,PI/2]]);
    gearGroup.add(mk(cy(.25,.25,.2,10),darkM,0,-1.22,isTwin?-3.1:3.2,0,0,PI/2));
  }
  const strobe = mk(sp(.18),bas(0xffffff),0,2.48,vz), landingBeam = mk(cn(4.2,34,12,true),bas(0xfff0c2,.14,{side:DoubleSide,depthWrite:false}),0,-.25,-19,PI/2);
  extBody.add(gearGroup, mk(sp(.19),bas(0xff3b30),-spn*.5,wy+.06,-.6), mk(sp(.19),bas(0x34f078),spn*.5,wy+.06,-.6), strobe, landingBeam);

  const MAX = 96, sGeo = new TH.OctahedronGeometry(.19, 0); sGeo.scale(1.65, .36, 1.15);
  const chunkMesh = new InstancedMesh(sGeo, shardM, MAX); chunkMesh.instanceMatrix.setUsage(TH.DynamicDrawUsage); chunkMesh.frustumCulled = false;
  const chunks = Array.from({ length: MAX }, () => ({ alive: false, age: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, scale: 1 }));
  for (let i = 0; i < MAX; i++) chunkMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); chunkMesh.instanceMatrix.needsUpdate = true;

  return { root, extBody, cockpitExt, chunkMesh, chunks, props, bootMeshes, portBoot, stbdBoot, bootPatch, rimeGroup, rimePieces, gearGroup, leftFlap, rightFlap, leftAileron, rightAileron, elevator, rudder, strobe, landingBeam, span: spn, wingY: wy, leadZ: lz, isAmphib };
}

export function updateAircraftVisuals(craft, st, dt, t) {
  const bX = st.buffet > .05 ? sin(t * 41) * st.buffet * .036 : 0, bR = st.buffet > .05 ? cos(t * 33) * st.buffet * .032 : 0;
  craft.root.position.set(st.x, st.y, st.z); craft.root.rotation.order = 'YXZ'; craft.root.rotation.set(st.pitchRad + bX, -st.yawRad, -st.rollRad + bR);
  for (const p of craft.props) p.rotation.z += (st.throttle > .01 ? 18 + st.throttle * 46 : 0) * dt;
  craft.leftFlap.rotation.x = craft.rightFlap.rotation.x = st.flaps === 2 ? .58 : st.flaps === 1 ? .28 : 0;
  craft.leftAileron.rotation.x = st.controlAileron * .36; craft.rightAileron.rotation.x = -st.controlAileron * .36;
  craft.elevator.rotation.x = -st.controlElevator * .34; craft.rudder.rotation.y = st.controlRudder * .38;
  if (craft.isAmphib) craft.gearGroup.visible = st.gearDown;

  const worn = (st.bootHealthPct ?? 100) < 80; craft.bootPatch.visible = worn;
  const pP = st.bootActiveTimer > 0 ? 1 + .52 * abs(sin(t * 8.5 + .9)) : 1, sP = st.bootActiveTimer > 0 ? 1 + (worn ? .18 : .48) * abs(sin(t * 8.5)) : 1;
  craft.portBoot.scale.set(pP, 1, pP); craft.stbdBoot.scale.set(sP, 1, sP); craft.bootMeshes[2].scale.set(pP * .95, 1, pP * .95);

  const ice = max(0, min(1, st.iceLoad)); craft.rimeGroup.visible = ice > .03;
  if (craft.rimeGroup.visible) for (const p of craft.rimePieces) {
    const asym = p.side === 1 && worn ? 1.28 : p.side === -1 && st.bootActiveTimer > 0 ? .72 : 1, th = (.14 + ice * 1.15) * asym;
    p.mesh.scale.set(p.baseScale.x * (.68 + ice * .44), p.baseScale.y * th, p.baseScale.z * th); p.mesh.position.z = p.baseZ - ice * .05 * asym;
  }
  if (st.shedBurstPending > 0) { spawnShedIceChunks(craft, st, min(44, st.shedBurstPending)); st.shedBurstPending = 0; }

  let dirty = false;
  for (let i = 0; i < craft.chunks.length; i++) {
    const c = craft.chunks[i]; if (!c.alive) continue; dirty = true; c.age += dt;
    if (c.age >= c.life) { c.alive = false; craft.chunkMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
    c.vy -= 6.5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += 6.2 * dt; c.ry += 4.8 * dt;
    _p.set(c.x, c.y, c.z); _q.setFromEuler(_e.set(c.rx, c.ry, c.rz)); _s.setScalar(c.scale * (1 - pow(c.age / c.life, 2)));
    craft.chunkMesh.setMatrixAt(i, _m.compose(_p, _q, _s));
  }
  if (dirty) craft.chunkMesh.instanceMatrix.needsUpdate = true;
  craft.strobe.visible = floor(t * 3.5) % 4 === 0; craft.landingBeam.visible = Boolean(st.landingLights);
}

export function spawnShedIceChunks(craft, st, count = 36, portBias = true, spreadAft = false) {
  let n = 0; const sY = sin(st.yawRad), cY = cos(st.yawRad);
  for (let i = 0; i < craft.chunks.length && n < count; i++) {
    const c = craft.chunks[i]; if (c.alive) continue;
    const sf = portBias && n % 6 !== 0 ? -.22 - ((n * .61803) % .74) : (((n * .61803) % 1) * 2 - 1), off = sf * craft.span * .46;
    if (abs(off) < .95) continue;
    const tr = spreadAft ? .45 + pow((n % 22) / 21, 1.1) * 7.2 : 0, rollY = sin(st.rollRad) * off, liftY = spreadAft ? .3 + sin(n * 1.9) * .45 - tr * .11 : ((n % 3) - 1) * .16;
    Object.assign(c, { alive: true, age: spreadAft ? (tr / 14) * .45 : 0, life: 1.4 + (n % 5) * .25, x: st.x + cY * off + sY * (-craft.leadZ - tr), y: st.y + craft.wingY + .18 - rollY + liftY, z: st.z + sY * off - cY * (-craft.leadZ - tr), rx: n * .7, ry: n * 1.1, rz: n * .4, scale: .62 + (n % 5) * .16 });
    const bk = 11 + (n % 7) * 2.8; c.vx = (spreadAft ? 0 : st.vx) - sY * bk + cY * sf * 1.4; c.vy = (spreadAft ? -1.2 : st.vy + 1.8) - (n % 4) * .6; c.vz = (spreadAft ? 0 : st.vz) + cY * bk + sY * sf * 1.4; n++;
  }
}

export function setAircraftCockpitMode(craft, isCockpit) { if (craft) { craft.extBody.visible = !isCockpit; craft.cockpitExt.visible = isCockpit; } }

export function buildHangarDiorama() {
  const g = new Group();
  const flM = std(0x28323e,.8,.2), tmM = std(0x5c3f2b,.84), stM = std(0x24303e,.5,.48), crateM = std(0xb37f48,.82), strapM = std(0x1c222a,.65);
  const drumM = std(0x1a78a3,.38,.36), bandM = std(0xe0f5ff,.45), rimM = std(0x17222c,.5,.6), redM = std(0xde4726,.42,.22), yelM = std(0xeda92e,.46), ductM = std(0xa4b6c7,.38,.55);
  const lmM = bas(0xffe19c), spM = bas(0xf2b63d), coneM = bas(0xffcf78,.085,{side:DoubleSide,depthWrite:false}), snowM = bas(0xdcf0ff,.75), ridgeM = bas(0x091424);

  add(g, [
    [bx(36,.7,36),flM,0,-1.78,0],[pl(.38,28),spM,-9.8,-1.41,0,-PI/2],[pl(.38,28),spM,10.6,-1.41,0,-PI/2],[bx(.7,11.5,28),tmM,-14.5,4.1,0],
    [bx(.7,11.5,28),tmM,14.5,4.1,0],[bx(29.6,.6,28.4),stM,0,9.8,0],[bx(29.4,2.2,.9),stM,0,8.6,13.8],[bx(3.2,10.5,.9),tmM,-12.8,3.8,13.8],
    [bx(3.2,10.5,.9),tmM,12.8,3.8,13.8],[pl(52,24),bas(0x0f284a),0,6.2,24,0,PI],[bx(48,3.4,.4),ridgeM,0,.3,22],[bx(16,5,.4),ridgeM,-9.5,2.2,21.8,0,0,.16],
    [bx(15,4.6,.4),ridgeM,8.8,2,21.8,0,0,-.18],[sp(.48),bas(0xffba42),2.8,3.3,20.5],[bx(3.1,.16,2),tmM,7.6,-1.34,-2.6],[bx(2.7,.15,1.5),tmM,3.6,-1.34,-4.6],
  ]);
  for (let i = 0; i < 40; i++) g.add(mk(pl(.09,2.1),snowM,-11+(i%20)*1.25,.4+floor(i/20)*3.8+(i%3),16.5+(i%4),0,PI,.52));
  for (let z = -8; z <= 8; z += 8) {
    g.add(mk(bx(29,.45,.45),stM,0,9.1,z));
    for (const x of [-4.2, 2.4, 8.6]) { g.add(mk(cy(.58,.95,.4,10),stM,x,8.4,z),mk(sp(.32),lmM,x,8.15,z)); if (z>=0) g.add(mk(cn(4.2,9.5,14,true),coneM,x,3.3,z)); }
  }
  const s2M = std(0xf2a624,.42), s2T = std(0xf4efe4,.44);
  // Second parked Polar Ski-4 clearly visible in rear open bay framed by blizzard doorway!
  grp(g, -0.4, -.05, 11.4, -2.05, [[bx(1.15,1,4.8),s2T,0,.2,0],[bx(1.18,.38,4.9),s2M,0,-.15,0],[bx(8.8,.16,1.35),s2M,0,.82,-.35],[bx(.14,1.5,1.05),s2M,0,1.05,2.7],[bx(3,.1,.65),s2T,0,.55,2.6],[bx(.4,.1,2.5),redM,-.95,-1.25,-.3],[bx(.4,.1,2.5),redM,.95,-1.25,-.3]]);
  const cargoCrates = Array.from({length:6},(_,i)=>{const r=floor(i/3);return grp(g,6.65+(i%3)*.94,-.85+r*.8,-2.6+(r?.08:0),0,[[bx(.84,.74,.84),crateM],[bx(.87,.08,.87),strapM,0,.18,0],[bx(.87,.08,.87),strapM,0,-.18,0]]);});
  const deiceDrums = Array.from({length:4},(_,i)=>grp(g,2.7+i*.62,-.88,-4.6+(i%2)*.34,0,[[cy(.24,.24,.84,12),drumM],[cy(.255,.255,.18,12),bandM,0,.06,0],[cy(.26,.26,.06,12),rimM,0,.4,0],[cy(.26,.26,.06,12),rimM,0,-.4,0]]));
  grp(g,9.4,-1,2.4,0,[[bx(1.5,.2,1.1),rimM,0,-.12,0],[cy(.38,.38,1.15,12),redM,0,.42,0,0,0,PI/2],[cy(.04,.04,3.2,6),rimM,-1.4,.45,-.5,.3,0,1.2]]);
  grp(g,.6,-1.08,-4,0,[[bx(1.05,.72,.72),yelM],[cy(.13,.13,3.5),ductM,.95,.65,1.45,.56,0,-.72],[sp(.38,7),bas(0xddeeff,.26),2,1.65,2.4]]);
  grp(g,6.2,-1.42,-.4,0,[[cy(.24,.28,1.05),std(0x1f3347,.8),0,.92,0],[bx(.46,.48,.32),yelM,0,1.08,0],[sp(.2),std(0xd9b391,.8),0,1.62,0],[cy(.09,.09,.62,6),std(0x182028,.8),-.11,.31,0],[cy(.09,.09,.62,6),std(0x182028,.8),.11,.31,0],[sp(.15),bas(0xffdf80),-.38,1.26,.32]]);
  for (const [col,iv,d,x,y,z] of [[0xffcb7a,4.4,50,4.5,6.8,-4.5],[0xffdfb0,3.2,46,1.2,5.8,3.5],[0x52a8ff,2.4,42,2,4.6,16]]) { const l = new PointLight(col,iv,d,1); l.position.set(x,y,z); g.add(l); }
  g.visible = false; g.userData = { cargoCrates, deiceDrums }; return g;
}

export function syncHangarLoadoutProps(hangar, perf) {
  if (!hangar?.userData || !perf) return;
  const nC = max(1, min(6, Math.round(perf.loadout.cargoKg / 60))), nD = max(0, min(4, Math.ceil(perf.loadout.deiceFluidL / 5)));
  hangar.userData.cargoCrates.forEach((c, i) => { c.visible = i < nC; }); hangar.userData.deiceDrums.forEach((d, i) => { d.visible = i < nD; });
}

const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _e = new Euler();
const std = (color, roughness = .45, metalness = 0, ex = {}) => new MeshStandardMaterial({ color, roughness, metalness, ...ex });
const bas = (color, op = 1, ex = {}) => new MeshBasicMaterial(op < 1 ? { color, transparent: true, opacity: op, ...ex } : { color, ...ex });
const bx = (w, h, d) => new Box(w, h, d), pl = (w, h) => new Pln(w, h), cy = (rt, rb, h, s = 8) => new Cyl(rt, rb, h, s), sp = (r, s = 8) => new Sph(r, s, s), cn = (r, h, s = 8, o = false) => new Cone(r, h, s, 1, o);
const mk = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); if (rx || ry || rz) m.rotation.set(rx, ry, rz); return m; };
const add = (p, list) => list.forEach((a) => p.add(mk(...a)));
const grp = (p, x, y, z, ry, list) => { const g = new Group(); g.position.set(x, y, z); if (ry) g.rotation.y = ry; add(g, list); p.add(g); return g; };
