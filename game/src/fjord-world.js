// Nordic fjord world: dark basalt cliffs, deep indigo water, amber runway/PAPI/harbour lights,
// icing cloud shelf, aurora, 3D stall/sink 6s projection curve & 3 colored spatial guidance arrows.
import { FJORD_STRIPS } from './sortie-generator.js';

const TH = globalThis.THREE, { Group, Mesh, InstancedMesh, Vector3, Matrix4, Quaternion, Color, BoxGeometry: Box, SphereGeometry: Sph, CylinderGeometry: Cyl, PlaneGeometry: Pln, ConeGeometry: Cone, BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, DoubleSide } = TH;
const { PI, sin, cos, abs, min, max, pow, hypot, floor } = Math, FT_M = .3048, UP = new Vector3(0, 1, 0);

export function createFjordWorld(scene) {
  const wg = new Group(); scene.add(wg);
  const hemiLight = new TH.HemisphereLight(0xb8d8f7, 0x2e435c, 1.24);
  const sunLight = new TH.DirectionalLight(0xffd6a0, 1.72); sunLight.position.set(1600, 1000, 1200);
  const fill = new TH.DirectionalLight(0x78aadf, .62); fill.position.set(-1400, 750, -1200);
  scene.add(hemiLight, sunLight, fill);

  const skyMesh = new Mesh(new Sph(17500, 24, 16), new MeshBasicMaterial({ side: TH.BackSide, vertexColors: true, fog: false }));
  const sunDisc = new Mesh(new TH.CircleGeometry(440, 20), bas(0xffdaa3, .9, { fog: false }));
  const aGeo = new Pln(16500, 2100, 28, 3);
  for (let i = 0; i < aGeo.attributes.position.count; i++) aGeo.attributes.position.setZ(i, sin(aGeo.attributes.position.getX(i) * 5.2e-4) * 1650);
  const auroraMat = bas(0x42f0b8, .001, { side: DoubleSide, depthWrite: false, fog: false }); auroraMat.opacity = 0;
  const auroraMesh = new Mesh(aGeo, auroraMat); auroraMesh.position.set(4200, 3200, -1400); auroraMesh.rotation.y = -1.1;
  wg.add(skyMesh, sunDisc, auroraMesh);

  const SIZE = 22e3, tGeo = new Pln(SIZE, SIZE, 168, 168); tGeo.rotateX(-PI / 2);
  const pos = tGeo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, sampleTerrainHeight(pos.getX(i), pos.getZ(i)));
  tGeo.computeVertexNormals();
  const nrm = tGeo.attributes.normal, cols = new Float32Array(pos.count * 3);
  const [cDark, cMid, cVal, cFr, cSn, tmp] = [0x182230, 0x32465c, 0x253b4e, 0x88a4c0, 0xdcebf7, 0].map((c) => new Color(c));
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i), ny = nrm.getY(i), n = sin(pos.getX(i) * 2e-3 + pos.getZ(i) * 1.7e-3) * .5 + .5;
    if (h < 14) tmp.copy(cDark); else if (ny < .87) tmp.copy(cDark).lerp(cMid, min(1, (ny - .32) * 1.85));
    else if (h < 105) tmp.copy(cVal).lerp(cFr, min(.68, (h - 14) / 96) * (.65 + n * .35)); else tmp.copy(cFr).lerp(cSn, min(1, (h - 90) / 140));
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  tGeo.setAttribute('color', new BufferAttribute(cols, 3));
  wg.add(new Mesh(tGeo, new MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: .06, flatShading: true })));

  const waterMat = std(0x081e3a, .14, { metalness: .58 }); wg.add(mk(new Pln(SIZE, SIZE), waterMat, 0, 0, 0, -PI / 2));
  const floeIm = new InstancedMesh(new Cyl(1, 1.12, .55, 6), std(0xd8edf8, .5), 165);
  let fi = 0;
  for (let i = 0; i < 620 && fi < 165; i++) {
    const [fx, fz] = hashXZ(i, 16500);
    if (sampleTerrainHeight(fx, fz) < -4) { const r = 10 + (i % 7) * 5.2; setIm(floeIm, fi++, fx, .25, fz, i * 1.1, r, 1, r * .72); }
  }
  floeIm.count = fi; floeIm.instanceMatrix.needsUpdate = true; wg.add(floeIm);

  const rabbitLights = [], windsocks = [];
  buildAllFjordStrips(wg, rabbitLights, windsocks); buildInstancedForestAndHarbours(wg);
  const boats = buildFjordBoats(wg), cloudGroup = buildIcingCloudDeck(wg), snowField = buildSnowField(wg);
  const missionGroup = new Group(), guidanceGroup = new Group(); wg.add(missionGroup, guidanceGroup);
  return { worldGroup: wg, hemiLight, sunLight, skyMesh, sunDisc, auroraMesh, auroraMat, waterMat, cloudGroup, snowField, boats, rabbitLights, windsocks, missionGroup, guidanceGroup, guidanceAnchors: [], waypointMeshes: [], chuteMeshes: [], activeFront: null };
}

export function updateGuidanceAndStallCurve(world, st, stallPts, dilemma, sortie, show = false) {
  const gg = world.guidanceGroup; while (gg.children.length) gg.remove(gg.children[0]); world.guidanceAnchors = [];
  if (!show || !st || st.onGround) return;

  if (stallPts && stallPts.length > 5) {
    const rMat = bas(0xff3d36, .95), gMat = bas(0xff8470, .96);
    for (let i = 3; i < stallPts.length - 1; i++) {
      if (i % 2 === 0 && i < stallPts.length - 2) continue;
      const a = stallPts[i], b = stallPts[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = hypot(dx, dy, dz);
      if (len < .5) continue;
      const rad = .34 + ((i - 3) / max(1, stallPts.length - 4)) * .42, seg = mk(new Cyl(rad, rad, len, 6), i === stallPts.length - 2 ? gMat : rMat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      seg.quaternion.setFromUnitVectors(UP, new Vector3(dx / len, dy / len, dz / len)); gg.add(seg);
    }
    const end = stallPts[stallPts.length - 1], prev = stallPts[stallPts.length - 2], head = mk(new Cone(2.5, 7.6, 8), rMat, end.x, end.y, end.z);
    head.quaternion.setFromUnitVectors(UP, new Vector3(end.x - prev.x, end.y - prev.y, end.z - prev.z).normalize());
    gg.add(head); world.guidanceAnchors.push({ x: end.x, y: end.y - 3, z: end.z, label: 'NO-ACTION · 6s STALL', color: '#ff5c54', kind: 'stall' });
  }

  if (dilemma?.active && dilemma.options?.length === 3) {
    const fx = sin(st.yawRad), fz = -cos(st.yawRad), rx = cos(st.yawRad), rz = sin(st.yawRad), ox = st.x + fx * 104, oy = st.y + 3, oz = st.z + fz * 104;
    const pt = (df, dr, dy) => new Vector3(ox + fx * df + rx * dr, oy + dy, oz + fz * df + rz * dr);
    [
      [dilemma.options[0], 0x30eb98, '#38f0a0', `1 WARM +${sortie.front.surfaceTempC.toFixed(0)}°C ↓`, [0, .35, .7, 1].map((t) => pt(t * 235, -18 - t * 62, -6 - pow(t, 1.25) * 46)), -6],
      [dilemma.options[1], 0x4ce8ff, '#64ecff', '2 TOPS 2.9k FT ↑', [0, .35, .7, 1].map((t) => pt(t * 240, -14 + pow(t, 1.15) * 16, 8 + pow(t, 1.15) * 66)), 6],
      [dilemma.options[2], 0xffae34, '#ffbe4d', `3 DIVERT ${dilemma.options[2].strip?.code || 'ALT'} →`, [0, .35, .7, 1].map((t) => pt(t * 175, pow(t, 1.1) * 138, t * 6)), 5],
    ].forEach(([opt, col, hex, tag, pts, yOff]) => {
      const sel = dilemma.selectedKey === opt.key, mat = bas(col, sel ? .96 : .88), curve = new TH.CatmullRomCurve3(pts);
      const cone = new Mesh(new Cone(sel ? 3.8 : 3, sel ? 11 : 9, 8), mat); cone.position.copy(pts[3]); cone.quaternion.setFromUnitVectors(UP, curve.getTangent(1).normalize());
      gg.add(new Mesh(new TH.TubeGeometry(curve, 14, sel ? 1.25 : .95, 7, false), mat), cone);
      world.guidanceAnchors.push({ x: pts[3].x, y: pts[3].y + yOff, z: pts[3].z, label: tag, color: hex, kind: 'opt', key: opt.key });
    });
  }
}

export function sampleTerrainHeight(x, z) {
  const mX = sin(z * 3.8e-4) * 1850 + cos(z * 1.9e-4) * 900 - 800;
  const chD = min(abs(x - mX), abs(z + 1150 - sin(x * 4.5e-4) * 950) * 1.15, abs(z - 3350 + cos(x * 5e-4) * 700) * 1.25);
  let h = -28 + pow(max(0, min(1, (chD - 680) / 1450)), 1.35) * (320 + abs(sin(x * 3.1e-4 + z * 2.7e-4)) * 210 + (fbm2(x, z) + 1.1) * 145);
  for (const s of FJORD_STRIPS) {
    const dx = x - s.x, dz = z - s.z, d = hypot(dx, dz), fR = max(460, s.lengthM * .65), bR = fR + 580, sY = s.surface === 'water' ? -14 : s.elevFt * FT_M;
    if (d < bR) { const t = d <= fR ? 1 : 1 - (d - fR) / (bR - fR), sm = t * t * (3 - 2 * t); h = h * (1 - sm) + sY * sm; }
    if (d >= fR && d < 2150) {
      const r = (s.headingDeg * PI) / 180, al = abs(dx * sin(r) - dz * cos(r)), cr = abs(dx * cos(r) + dz * sin(r));
      if (al < 2050 && cr < 540) {
        const uA = al <= 1550 ? 1 : 1 - (al - 1550) / 500, uC = cr <= 220 ? 1 : 1 - (cr - 220) / 320, sm = uA * uA * (3 - 2 * uA) * uC * uC * (3 - 2 * uC);
        const ceil = sY + max(0, al - s.lengthM * .55) * .045;
        if (h > ceil) h = h * (1 - sm) + ceil * sm;
      }
    }
  }
  return h;
}

export function applyWeatherFrontVisuals(world, scene, f) {
  world.activeFront = f;
  const pos = world.skyMesh.geometry.attributes.position, cols = new Float32Array(pos.count * 3);
  const cT = new Color(f.skyTopHex), cM = new Color(f.skyMidHex), cH = new Color(f.skyHorizonHex), c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = max(0, min(1, pos.getY(i) / 17500));
    if (ny < .22) c.copy(cH).lerp(cM, ny / .22); else c.copy(cM).lerp(cT, (ny - .22) / .78);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  world.skyMesh.geometry.setAttribute('color', new BufferAttribute(cols, 3));
  const el = f.sunElevDeg * PI / 180, az = f.sunAzimDeg * PI / 180, sx = sin(az) * cos(el) * 13500, sy = sin(el) * 13500, sz = -cos(az) * cos(el) * 13500;
  world.sunLight.position.set(sx, sy, sz); world.sunLight.color.set(f.sunColorHex); world.sunLight.intensity = 1.78 - f.darkFactor * .65; world.hemiLight.intensity = 1.24 - f.darkFactor * .35;
  world.sunDisc.position.set(sx * .95, sy * .95, sz * .95); world.sunDisc.lookAt(0, 0, 0); world.sunDisc.material.color.set(f.sunColorHex); world.sunDisc.visible = f.darkFactor < .42;
  world.auroraMat.opacity = f.auroraStrength * .48; world.auroraMesh.visible = f.auroraStrength > .05;
  scene.fog = new TH.FogExp2(f.fogHex, 1 / max(4600, f.visibilityM * 1.8)); scene.background = new Color(f.fogHex);
  const bM = f.icingBaseFt * FT_M, tM = f.icingTopFt * FT_M;
  world.cloudGroup.slots.forEach((s, i) => setIm(world.cloudGroup.im, i, s.cx, bM + s.fy * (tM - bM), s.cz, s.r, s.rx, s.ry, s.rz));
  world.cloudGroup.im.instanceMatrix.needsUpdate = true; world.cloudGroup.mat.opacity = .44 + f.moisturePeak * .22; world.snowField.mat.opacity = .18 + f.snowDensity * .44;
  for (const ws of world.windsocks) ws.rotation.y = -((f.windDirDeg + 180) * PI) / 180;
}

export function syncMissionMarkers(world, st, rwyHdg = 0) {
  while (world.missionGroup.children.length) world.missionGroup.remove(world.missionGroup.children[0]);
  world.waypointMeshes = []; world.chuteMeshes = [];
  for (const wp of st.waypoints) {
    if (wp.done) continue;
    const ring = mk(new TH.TorusGeometry(42, 3.6, 8, 28), bas(wp.kind === 'drop' ? 0xff9f2e : wp.kind === 'flare' ? 0xff453a : 0xffb845, .86), wp.x, max(sampleTerrainHeight(wp.x, wp.z) + 40, wp.altFt * FT_M), wp.z);
    ring.rotation.y = -(rwyHdg * PI) / 180; world.missionGroup.add(ring); world.waypointMeshes.push({ mesh: ring, wp });
  }
}

export function updateWorldAnimation(world, st, camera, dt, t) {
  const seq = floor(t * 12) % 7;
  for (const r of world.rabbitLights) { const lit = 7 - r.seq === seq; r.mesh.material.color.setHex(lit ? 0xfff8dc : 0xb88635); r.mesh.scale.setScalar(lit ? 1.75 : .95); }
  for (const b of world.boats) { const dr = ((t * b[3]) % 1400) - 700; b[4].position.set(b[0] + sin(b[2]) * dr, 0, b[1] - cos(b[2]) * dr); }
  for (const it of world.waypointMeshes) { if (it.wp.kind !== 'approach') it.mesh.rotation.y = t * .75; it.mesh.material.opacity = it.wp.done ? .1 : .76 + .18 * sin(t * 4); }
  while (world.chuteMeshes.length < st.activeParachutes.length) {
    const cg = new Group(); cg.add(new Mesh(new Sph(5.5, 10, 6, 0, PI * 2, 0, PI * .55), bas(0xff8c2b, 1, { side: DoubleSide })), mk(new Box(2.2, 2.2, 2.2), bas(0xf4eee1), 0, -7, 0));
    world.missionGroup.add(cg); world.chuteMeshes.push(cg);
  }
  st.activeParachutes.forEach((p, i) => { if (world.chuteMeshes[i]) world.chuteMeshes[i].position.set(p.x, p.y + 6, p.z); });
  if (world.auroraMesh.visible && world.activeFront) world.auroraMat.opacity = world.activeFront.auroraStrength * (.4 + .12 * sin(t * 1.1));
  if (!world.snowField.pts.visible) return;
  const sf = world.snowField, p = sf.pos; sf.pts.position.copy(camera.position);
  for (let i = 0; i < sf.count; i++) { p[i * 3 + 1] -= 16 * dt; p[i * 3] -= 9 * dt; if (p[i * 3 + 1] < -55) p[i * 3 + 1] += 110; if (p[i * 3] < -110) p[i * 3] += 220; }
  sf.pts.geometry.attributes.position.needsUpdate = true;
}

function buildAllFjordStrips(parent, rabbits, windsocks) {
  const mats = { paved: std(0x1b222b,.86), gravel: std(0x2e2a27,.92), snow: std(0xa8bfd4,.72), water: bas(0x144b70,.45) };
  const [sM,aM,gM,rM,rbM,wM] = [0xf8fcff,0xffbc3b,0x38f788,0xff4238,0xffe9a3,0xfff4d4].map((c)=>bas(c)), hM = std(0xd94426,.62);
  const edges = [], greens = [], reds = [];
  for (const s of FJORD_STRIPS) {
    const g = new Group(), y = s.surface==='water'?.35:s.elevFt*FT_M+.35, rW = s.surface==='water'?54:32, L = s.lengthM;
    g.position.set(s.x,y,s.z); g.rotation.y = -(s.headingDeg*PI)/180; g.add(new Mesh(new Box(rW,.7,L),mats[s.surface]));
    if (s.surface !== 'water') {
      for (let k=-3;k<=3;k++) if (k) g.add(mk(new Pln(1.8,20),sM,k*3.6,.44,L*.44,-PI/2));
      for (let i=0,n=floor(L/42);i<n;i++) g.add(mk(new Pln(1.8,17),sM,0,.44,-L*.42+(i/max(1,n-1))*L*.8,-PI/2));
      for (let p=0;p<4;p++) g.add(mk(new Sph(2.3,8,8),p<2?rM:wM,-rW*.5-10-p*4.8,2.4,L*.28));
      const sock = new Group(); sock.position.set(rW*.5+14,0,L*.34);
      sock.add(mk(new Cyl(.35,.45,11,6),sM,0,5.5,0),mk(new Cone(1.5,6.4,8),bas(0xff6b24),0,10.6,-3.2,PI/2));
      g.add(sock,mk(new Box(12,6,16),hM,rW*.5+22,3,-L*.14),mk(new Sph(2.8,8,8),aM,rW*.5+22,10.5,-L*.14)); windsocks.push(sock);
    }
    for (let r=1;r<=6;r++) { const rb = mk(new Sph(3,8,8),rbM.clone(),0,3,L*.5+r*66); g.add(rb); rabbits.push({mesh:rb,seq:r}); }
    parent.add(g);
    const rad = s.headingDeg*PI/180, sR = sin(rad), cR = cos(rad);
    for (let i=0;i<12;i++) { const al=-L*.48+(i/11)*L*.96; for (const sd of [-1,1]) { const cr=sd*rW*.58; edges.push([s.x+sR*al+cR*cr,y+2.2,s.z-cR*al+sR*cr]); } }
    for (let k=-2;k<=2;k++) { const cr=k*6; greens.push([s.x-sR*L*.5+cR*cr,y+2.4,s.z+cR*L*.5+sR*cr]); reds.push([s.x+sR*L*.5+cR*cr,y+2.3,s.z-cR*L*.5+sR*cr]); }
  }
  [[edges,aM,2.8],[greens,gM,3.1],[reds,rM,2.8]].forEach(([pts,mat,rad])=>{const im=new InstancedMesh(new Sph(rad,6,6),mat,pts.length);pts.forEach((p,i)=>im.setMatrixAt(i,_m.makeTranslation(p[0],p[1],p[2])));im.instanceMatrix.needsUpdate=true;parent.add(im);});
}

function buildInstancedForestAndHarbours(parent) {
  const MAX = 740, pineIm = new InstancedMesh(new Cone(5.2,18,6),std(0x132c26,.92,{flatShading:true}),MAX), capIm = new InstancedMesh(new Cone(3.2,6.2,6),std(0xcbe0f0,.84,{flatShading:true}),MAX);
  let ti = 0;
  for (let i=0;i<3400&&ti<MAX;i++) {
    const tx=(((i*2246822519)%1e4)/1e4-.5)*17500, tz=(((i*3266489917)%1e4)/1e4-.5)*17500, h=sampleTerrainHeight(tx,tz);
    if (h<10||h>165||FJORD_STRIPS.some((s)=>hypot(tx-s.x,tz-s.z)<380)) continue;
    const s=.78+(i%7)*.16; setIm(pineIm,ti,tx,h+7.8*s,tz,i*.7,s,s,s); setIm(capIm,ti++,tx,h+13*s,tz,i*.7,s,s,s);
  }
  pineIm.count=capIm.count=ti; pineIm.instanceMatrix.needsUpdate=capIm.instanceMatrix.needsUpdate=true; parent.add(pineIm,capIm);
  const cabs=[];
  for (const s of FJORD_STRIPS) for (let k=0;k<12;k++) { const a=(k/12)*PI*2+s.headingDeg*PI/180, d=190+(k%3)*110, cx=s.x+cos(a)*d, cz=s.z+sin(a)*d, ch=sampleTerrainHeight(cx,cz); if (ch>=2) cabs.push([cx,ch,cz,a,k%3!==0]); }
  const cabIm=new InstancedMesh(new Box(11,7.5,14),std(0xffffff,.8),cabs.length), winIm=new InstancedMesh(new Box(11.6,2.7,8.2),bas(0xffca57),cabs.length), cR=new Color(0x9e3222), cO=new Color(0xc48228);
  cabs.forEach(([x,y,z,rot,red],i)=>{setIm(cabIm,i,x,y+3.6,z,rot,1,1,1);cabIm.setColorAt(i,red?cR:cO);setIm(winIm,i,x,y+4,z,rot,1,1,1);});
  cabIm.instanceMatrix.needsUpdate=winIm.instanceMatrix.needsUpdate=true; if (cabIm.instanceColor) cabIm.instanceColor.needsUpdate=true; parent.add(cabIm,winIm);
}

function buildFjordBoats(parent) {
  const hM=std(0x1b2d40,.65), dM=std(0xeb5724,.55), wM=bas(0xcce8fa,.54,{side:DoubleSide}), lM=bas(0xffca57);
  return [[-750,2200,.15,9],[-1200,-200,-.22,8],[-3200,3800,1.25,7.5],[600,1650,.72,8.5],[-5200,-1100,1.55,7],[1150,3300,-1.4,8]].map(([x,z,h,s])=>{
    const g=new Group(); g.add(mk(new Box(6.5,3.2,22),hM,0,1.4,0),mk(new Box(5.2,4.4,7),dM,0,4.8,2),mk(new Sph(1.3,6,6),lM,0,9.5,2),mk(new Pln(12,86),wM,0,.35,52,-PI/2));
    g.position.set(x,0,z); g.rotation.y=-h; parent.add(g); return [x,z,h,s,g];
  });
}

function buildIcingCloudDeck(parent) {
  const mat=std(0x9fb8cf,.94,{emissive:0x355373,emissiveIntensity:.28,transparent:true,opacity:.52,depthWrite:false,flatShading:true});
  const im=new InstancedMesh(new TH.IcosahedronGeometry(1,1),mat,80), slots=[];
  for (let i=0;i<240&&slots.length<80;i++) {
    const [cx,cz]=hashXZ(i,16500); if (FJORD_STRIPS.some((s)=>hypot(cx-s.x,cz-s.z)<1550)) continue;
    slots.push({cx,cz,fy:((i*73)%100)/100,rx:320+(i%6)*115,ry:34+(i%4)*14,rz:260+((i*3)%5)*105,r:i*.4});
  }
  im.count=slots.length; parent.add(im); return {im,mat,slots};
}

function buildSnowField(parent) {
  const N=560, pos=new Float32Array(N*3); for (let i=0;i<N;i++) { const [sx,sz]=hashXZ(i+7,220); pos[i*3]=sx; pos[i*3+1]=(((i*1013904223)%1e4)/1e4-.5)*110; pos[i*3+2]=sz; }
  const geo=new TH.BufferGeometry(); geo.setAttribute('position',new BufferAttribute(pos,3));
  const mat=new TH.PointsMaterial({color:0xe6f4ff,size:.62,transparent:true,opacity:.5,depthWrite:false});
  const pts=new TH.Points(geo,mat); pts.frustumCulled=false; parent.add(pts); return {pts,mat,pos,count:N};
}

const _m=new Matrix4(), _q=new Quaternion(), _p=new Vector3(), _s=new Vector3();
const hashXZ=(i,s)=>[(((i*2654435761)%1e4)/1e4-.5)*s,(((i*1597334677)%1e4)/1e4-.5)*s];
const setIm=(im,i,x,y,z,ry,sx,sy,sz)=>{_p.set(x,y,z);_q.setFromAxisAngle(UP,ry);_s.set(sx,sy,sz);im.setMatrixAt(i,_m.compose(_p,_q,_s));};
const fbm2=(x,z)=>{let v=0,a=1,f=2.4e-4;for(let i=0;i<4;i++){v+=a*sin(x*f+cos(z*f*1.17)*1.4)*cos(z*f*.91-sin(x*f*.83));a*=.48;f*=2.08;}return v;};
const std=(color,roughness=.85,ex={})=>new MeshStandardMaterial({color,roughness,...ex});
const bas=(color,op=1,ex={})=>new MeshBasicMaterial(op<1?{color,transparent:true,opacity:op,...ex}:{color,...ex});
const mk=(geo,mat,x=0,y=0,z=0,rx=0)=>{const m=new Mesh(geo,mat);m.position.set(x,y,z);if(rx)m.rotation.x=rx;return m;};
