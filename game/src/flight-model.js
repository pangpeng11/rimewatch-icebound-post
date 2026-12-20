// Pure headless-testable flight dynamics: throttle/pitch/roll/rudder, icing stall + buffet,
// 6-second no-action stall/sink trajectory projection, crosswind crab, landing & crash diagnosis.
import { sampleAtmosphereLayer, getIcingAerodynamicEffects, stepWingIcing, isSurfaceCompatible } from './icing-and-layers.js';

export function stepFlightPhysics(st, inp, sortie, strips, terrainFn, dt) {
  const stepDt = cl(dt, 1e-3, .05);
  if (['LANDED','DIVERTED','CRASHED'].includes(st.phase)) return sampleAtmosphereLayer(st.altFt, sortie.front, st.x, st.z, st.elapsedSec);
  st.elapsedSec += stepDt;
  const af = sortie.airframe, atmo = sampleAtmosphereLayer(st.altFt, sortie.front, st.x, st.z, st.elapsedSec);
  if (inp.throttleDelta) st.throttle = cl(st.throttle + inp.throttleDelta * stepDt * .85, 0, 1);
  if (typeof inp.throttleSet === 'number') st.throttle = cl(inp.throttleSet, 0, 1);
  st.brakesOn = Boolean(inp.brakes);

  stepWingIcing(st, atmo, af, stepDt);
  st.grossWeightKg = st.emptyKg + st.fuelKg + st.cargoKg + st.deiceFluidL * .9;
  const wR = st.grossWeightKg / af.maxGrossKg, approxG = st.onGround ? 1 : min(3.5, max(1, st.gLoad || 1));
  const aero = getIcingAerodynamicEffects(st.iceLoad, af.stallKt, wR, approxG, st.asymIceBias || 0);
  const effStall = aero.stallSpeedKt * (st.flaps === 2 ? .86 : st.flaps === 1 ? .93 : 1);
  const flapDrag = st.flaps === 2 ? 1.38 : st.flaps === 1 ? 1.15 : 1, gearDrag = st.gearDown && af.id === 'amphibian' ? 1.14 : 1;
  st.stallSpeedKt = effStall;

  const effThr = st.fuelKg > .05 ? st.throttle : 0;
  if (st.fuelKg > .05) st.fuelKg = max(0, st.fuelKg - (af.fuelBurnKgMin/60)*(.22+.95*effThr)*(.85+.3*wR)*(.9+.15*aero.dragMultiplier)*stepDt);

  const cP = cos(st.pitchRad), sP = sin(st.pitchRad), sY = sin(st.yawRad), cY = cos(st.yawRad);
  const rVx = st.vx - atmo.windX, rVz = st.vz - atmo.windZ, fwdG = max(0, st.vx*sY - st.vz*cY), fwdA = max(0, rVx*sY*cP + st.vy*sP - rVz*cY*cP);
  const airKt = hypot(rVx, st.vy, rVz) * MS_KT;
  st.airspeedKt = airKt; st.groundSpeedKt = hypot(st.vx, st.vz) * MS_KT; st.stallMarginKt = airKt - effStall;

  const auth = cl(airKt/72, .18, 1.15) * aero.controlAuthority, pC = cl(inp.pitch||0,-1,1), rC = cl(inp.roll||0,-1,1), yC = cl(inp.rudder||0,-1,1);
  st.controlElevator = pC; st.controlAileron = rC; st.controlRudder = yC;
  const inStall = !st.onGround && airKt < effStall; st.stalling = inStall;
  if (!st.onGround) { st.minStallMarginAirborneKt = min(st.minStallMarginAirborneKt, st.stallMarginKt); st.buffet = min(1, max(0, (effStall+11-airKt)/13) + (atmo.turbulence>.3 ? atmo.turbulence*.22 : 0)); }
  else st.buffet = 0;

  if (st.onGround) {
    st.rollRad *= max(0, 1 - 7*stepDt); st.yawRad += (.55 + min(.65, st.groundSpeedKt/40)) * (yC + rC*.45) * stepDt;
    st.pitchRad += ((airKt >= effStall*.92 && pC > 0 ? min(.24, pC*.24) : .015) - st.pitchRad) * min(1, 5.5*stepDt);
  } else {
    st.rollRad = cl(st.rollRad + (rC*1.45*auth + aero.asymmetricRollTorque*(inStall?2.4:.45) + sin(st.elapsedSec*5.7)*atmo.turbulence*.28)*stepDt, -1.28, 1.28);
    if (abs(rC) < .05) st.rollRad -= sin(st.rollRad) * .28 * stepDt;
    let pRate = pC*.88*auth + cos(st.elapsedSec*4.3)*atmo.turbulence*.16;
    if (inStall) { pRate -= .78*min(1.5, (effStall-airKt)/9 + .45); st.rollRad += sin(st.elapsedSec*3.1)*.55*stepDt; }
    else if (abs(pC) < .05) pRate += (((effThr-.62)*.14 - st.iceLoad*.09) - st.pitchRad) * .75;
    st.pitchRad = cl(st.pitchRad + pRate*stepDt, -.58, .42);
    st.yawRad += (((Math.tan(cl(st.rollRad,-1.1,1.1))*9.81)/max(24,fwdA))*.75 + yC*.58*auth) * stepDt;
  }
  st.yawRad = ((st.yawRad % TAU) + TAU) % TAU; st.headingDeg = (st.yawRad * 180) / PI;

  const maxMs = af.maxSpeedKt*KT_MS, thrA = (af.thrustN*effThr*(1 + .58*max(0, 1 - fwdA/maxMs))) / st.grossWeightKg;
  const aS = st.onGround ? max(fwdG, fwdA) : fwdA, drag = ((af.thrustN/st.grossWeightKg)/(maxMs*maxMs))*aS*aS*aero.dragMultiplier*flapDrag*gearDrag;
  const newMs = st.onGround ? max(0, fwdG + (thrA - drag - (st.brakesOn?5.8:st.onWater?1.15:.4))*stepDt) : max(0, fwdA + (thrA - drag - 7.6*sin(st.pitchRad))*stepDt);
  const lKt = (st.onGround ? max(0, newMs - (atmo.windX*sY - atmo.windZ*cY)) : newMs) * MS_KT, lR = pow(lKt/max(30,effStall), 2) * aero.liftMultiplier * cos(st.rollRad*.85);
  let tVy = 0, justLifted = false;
  if (st.onGround) { if (lR > 1.04 && st.pitchRad > .065) { st.onGround = st.onWater = false; st.phase = 'FLIGHT'; justLifted = true; tVy = max(3.2, lKt*KT_MS*sin(st.pitchRad)); } }
  else if (inStall) tVy = max(-18, st.vy - 9.2*stepDt);
  else { const cMax = (af.climbFpm/196.85)*(1-.52*st.iceLoad)*(1.06-.18*wR), ex = st.pitchRad>=-.02 ? (lR-1)*2.4 : min(0,(lR-1)*3); tVy = cl(newMs*sin(st.pitchRad)+ex*.35, -22, cMax*1.45) + sin(st.elapsedSec*3.9+st.x*4e-3)*atmo.turbulence*1.4; }

  const pVy = st.vy; st.vy = st.onGround ? 0 : justLifted ? tVy : st.vy + (tVy - st.vy) * min(1, 3.6*stepDt);
  const rawG = st.onGround ? 1 : cl((st.stalling ? .85 : 1/max(.35, cos(st.rollRad))) + (st.vy - pVy)/(stepDt*9.81), .3, 3.2);
  st.gLoad = st.onGround ? 1 : st.gLoad + (rawG - st.gLoad) * min(1, 6*stepDt);
  if (!st.onGround) { st.maxGLoad = max(st.maxGLoad, st.gLoad); st.maxBankDeg = max(st.maxBankDeg, (abs(st.rollRad)*180)/PI); }

  if (st.onGround) { st.vx = sin(st.yawRad)*newMs; st.vz = -cos(st.yawRad)*newMs; }
  else { const hA = max(0, (justLifted ? lKt*KT_MS : newMs)*cos(st.pitchRad)); st.vx = sin(st.yawRad)*hA + atmo.windX; st.vz = -cos(st.yawRad)*hA + atmo.windZ; }
  st.x = cl(st.x + st.vx*stepDt, -10500, 10500); st.y += st.vy*stepDt; st.z = cl(st.z + st.vz*stepDt, -10500, 10500);

  const gM = terrainFn(st.x, st.z), sY0 = max(0, gM);
  if (justLifted) st.y = max(st.y, sY0 + 2.45);
  st.altFt = max(0, st.y*M_FT); st.aglFt = max(0, (st.y - sY0)*M_FT); st.maxAglFt = max(st.maxAglFt||0, st.aglFt); st.vsiFpm = st.vy*196.85;
  if (st.y <= sY0 + 2.15 && (st.onGround || st.vy <= .25)) evaluateTouchdownOrCrash(st, sortie, strips, gM, sY0);
  updateJobProgress(st, atmo, terrainFn, stepDt); updateHudWarnings(st, sortie, atmo);
  return atmo;
}

export function projectStallSinkTrajectory(st, sortie, strips, terrainFn, horizonSec = 6) {
  const sim = { ...st, waypoints: [], activeParachutes: [], warnings: [], layersCrossed: { WARM: false, ICING: false, CLEAR: false }, bootActiveTimer: 0, pendingShedRemaining: 0 };
  const pts = [{ x: sim.x, y: sim.y, z: sim.z, stalling: sim.stalling, marginKt: sim.stallMarginKt }];
  const neutral = { throttleDelta: 0, pitch: 0, roll: 0, rudder: 0, brakes: false };
  for (let i = 1, steps = rnd(horizonSec/.05); i <= steps; i++) {
    stepFlightPhysics(sim, neutral, sortie, strips, terrainFn, .05);
    if (i % 4 === 0) pts.push({ x: sim.x, y: sim.y, z: sim.z, stalling: sim.stalling, marginKt: sim.stallMarginKt });
    if (sim.phase === 'CRASHED') break;
  }
  return pts;
}

export function computeCrosswindCrab(st, atmo, rwyHdgDeg) {
  const diff = (((atmo.windDirDeg - rwyHdgDeg + 540) % 360) - 180) * (PI/180), xw = sin(diff) * atmo.windKt;
  const crab = rnd((Math.asin(cl(abs(xw)/max(45, st.airspeedKt||72), 0, .5)) * 180) / PI);
  return { xwindKt: rnd(abs(xw)), headwindKt: rnd(cos(diff)*atmo.windKt), fromSide: xw>=0?'R':'L', crabDeg: crab, crabDir: xw>=0?'R':'L' };
}

export function evaluateTouchdownOrCrash(st, sortie, strips, gM, surfY) {
  const af = sortie.airframe, sink = max(0, -st.vy*196.85), bank = (abs(st.rollRad)*180)/PI, hit = findStrip(st.x, st.z, strips), openW = gM <= .35;
  const finish = (s) => { st.landedStripId = s.id; st.phase = s.id===sortie.destStrip.id?'LANDED':'DIVERTED'; st.outcomeReason = st.phase==='LANDED'?`LANDED ${s.name.toUpperCase()} — ${st.touchdownFpm} FPM`:`DIVERTED SAFELY TO ${s.name.toUpperCase()} — AIRFRAME SAVED`; };
  const crash = (msg) => { st.phase = 'CRASHED'; st.outcomeReason = st.crashSummary = msg; };

  if (st.onGround) { st.y = surfY+2.1; st.vy = 0; if (st.phase==='FLIGHT' && st.groundSpeedKt<9 && hit && (hit.strip.id!==sortie.originStrip.id || st.maxAglFt>100 || st.elapsedSec>18)) finish(hit.strip); return; }
  st.y = surfY + 2.1;
  if (sink>720 || bank>28) return crash(st.stalling?`ICE STALL IMPACT — ${rnd(st.airspeedKt)} KT BELOW ${rnd(st.stallSpeedKt)} KT VSTALL`:bank>28?`WINGTIP STRIKE — ${rnd(bank)}° BANK`:`HARD IMPACT — ${rnd(sink)} FPM SINK`);
  if (hit) {
    const s = hit.strip, compat = isSurfaceCompatible(af, s.surface);
    if (s.surface==='water' && af.id==='amphibian' && st.gearDown) return crash('WATER FLIP — AMPHIBIAN WHEELS LEFT DOWN ON WATER');
    if (!compat && (s.surface==='water' || af.id==='floatplane')) return crash(s.surface==='water'?`DITCHED IN WATER — ${af.name.toUpperCase()} HAS NO FLOATS`:`PONTOON SCRAPE ON ${s.surface.toUpperCase()}`);
    st.onGround = true; st.onWater = s.surface==='water'; st.vy = 0; st.touchdownFpm = rnd(sink); st.touchdownRollFrac = cl(hit.rollFrac,0,1); st.landedStripId = s.id;
    if (st.groundSpeedKt < 12 && (s.id!==sortie.originStrip.id || st.maxAglFt>100 || st.elapsedSec>18)) finish(s);
    return;
  }
  if (openW && (af.id==='floatplane' || (af.id==='amphibian' && !st.gearDown))) {
    st.onGround = st.onWater = true; st.vy = 0; st.touchdownFpm = rnd(sink);
    if (st.phase==='FLIGHT' && st.groundSpeedKt<15) { st.phase = 'DIVERTED'; st.outcomeReason = `EMERGENCY FJORD WATER LANDING — ${rnd(sink)} FPM`; }
    return;
  }
  crash(st.iceLoad>.35 && st.stalling ? `RIME ICE STALL INTO FJORD TERRAIN (${rnd(st.iceLoad*100)}% ICE)` : openW ? 'FORCED WATER DITCHING OFF-STRIP' : `TERRAIN IMPACT IN ${st.currentLayer} LAYER (${rnd(sink)} FPM)`);
}

export function evaluateJobDiscipline(st, sortie) {
  const j = sortie.job, wd = st.waypoints.filter((w) => w.done).length, wt = st.waypoints.length;
  const [passed, detail] = ({
    maxG: () => [st.maxGLoad<=j.limitVal, `Peak ${st.maxGLoad.toFixed(2)} G (limit ${j.limitVal} G)`],
    drops: () => [st.dropsHit>=2, `${st.dropsHit}/3 mail sacks landed in target`],
    surveyBand: () => [wd>=2, `${wd}/${wt} level runs at ${j.limitVal}±150 ft`],
    stallMargin: () => [st.minStallMarginAirborneKt>=j.limitVal, `Min stall margin +${rnd(st.minStallMarginAirborneKt)} kt`],
    softLand: () => [st.touchdownFpm<=j.limitVal && st.maxBankDeg<=32, `Touchdown ${st.touchdownFpm} fpm (limit ${j.limitVal})`],
    lights: () => [st.landingLights, st.landingLights?'Approach lit with landing lights':'Landed without lights'],
    shortStop: () => [st.touchdownRollFrac<=j.limitVal, `Stopped at ${rnd(st.touchdownRollFrac*100)}% of strip`],
    fuelReserve: () => [st.fuelKg>=j.limitVal, `Fuel reserve ${rnd(st.fuelKg)} kg (min ${j.limitVal})`],
    searchGrid: () => [wd>=2, `${wd}/${wt} search grid points & flare`],
    iceLayers: () => { const n = Object.values(st.layersCrossed||{}).filter(Boolean).length; return [n>=2, `Logged ${n}/3 thermal layers`]; },
    schoolRun: () => { const par = sortie.schoolParSec || j.limitVal; return [st.elapsedSec<=par && st.maxBankDeg<=28, `${rnd(st.elapsedSec)}s / ${par}s · bank ${rnd(st.maxBankDeg)}°`]; },
    crosswind: () => [st.phase==='LANDED' && st.touchdownFpm<=360, `Crosswind touchdown ${st.touchdownFpm} fpm`],
  }[j.rule] || (() => [true, `${wd}/${wt} waypoints`]))();
  return { passed, detail };
}

export function createFlightState(sortie, loadout, cond) {
  const o = sortie.originStrip, af = sortie.airframe, hR = (o.headingDeg*PI)/180, off = o.lengthM*.44;
  const fuelKg = cl(loadout.fuelKg,25,af.maxFuelKg), cargoKg = cl(loadout.cargoKg,0,af.maxCargoKg), deiceFluidL = cl(loadout.deiceFluidL,0,af.maxFluidL);
  const wornCap = (cond.bootHealthPct??100)<80 ? max(1,af.maxCycles-1) : af.maxCycles;
  return {
    sortieId: sortie.id, phase: 'TAKEOFF', elapsedSec: 0, x: o.x-sin(hR)*off, y: o.elevFt*FT_M+2.1, z: o.z+cos(hR)*off,
    vx: sin(hR)*1.5, vy: 0, vz: -cos(hR)*1.5, pitchRad: .02, rollRad: 0, yawRad: hR, headingDeg: o.headingDeg,
    airspeedKt: 3, groundSpeedKt: 3, altFt: o.elevFt+7, aglFt: 0, maxAglFt: 0, vsiFpm: 0, gLoad: 1, maxGLoad: 1, maxBankDeg: 0,
    throttle: .28, flaps: 1, gearDown: true, brakesOn: false, landingLights: sortie.job.id==='night_beacon'||sortie.front.darkFactor>.35,
    onGround: true, onWater: o.surface==='water', stalling: false, buffet: 0, stallMarginKt: 0, stallSpeedKt: af.stallKt, minStallMarginAirborneKt: 99,
    emptyKg: af.emptyKg, fuelKg, startFuelKg: fuelKg, cargoKg, deiceFluidL, grossWeightKg: af.emptyKg+fuelKg+cargoKg+deiceFluidL*.9,
    iceLoad: sortie.startState.initialIce, peakIceLoad: sortie.startState.initialIce, windshieldFrost: sortie.startState.initialIce*.7, asymIceBias: 0, asymRollTrimDeg: 0,
    deiceCyclesLeft: min(wornCap, Math.floor(deiceFluidL/(af.deiceType==='alcohol'?4.5:2))), deiceCyclesMax: wornCap,
    bootActiveTimer: 0, bootHealthPct: cond.bootHealthPct, bootsUsedCount: 0, pendingShedTotal: 0, pendingShedRemaining: 0, shedBurstPending: 0,
    lastBootMessage: '', timeInIcingSec: 0, oatC: sortie.front.surfaceTempC, currentLayer: 'WARM', layersCrossed: { WARM: false, ICING: false, CLEAR: false },
    dilemmaChoice: 0, dilemmaPinned: false, waypoints: sortie.waypoints.map((w) => ({ ...w, done: false })),
    dropsCompleted: 0, dropsHit: 0, activeParachutes: [], surveyGoodSec: 0, touchdownFpm: 0, touchdownRollFrac: 0,
    landedStripId: null, outcomeReason: '', crashSummary: '', warnings: [], controlAileron: 0, controlElevator: 0, controlRudder: 0,
  };
}

export function dropMailSack(st, atmo) {
  if (st.onGround || st.dropsCompleted >= 3) return false;
  st.activeParachutes.push({ x: st.x, y: st.y-2, z: st.z, vx: st.vx*.25+atmo.windX*1.15, vy: -6.8, vz: st.vz*.25+atmo.windZ*1.15, landed: false, hit: false });
  st.dropsCompleted++; return true;
}

const { PI, sin, cos, abs, max, min, pow, hypot, round: rnd } = Math, TAU = PI * 2, KT_MS = .514444, MS_KT = 1.943844, M_FT = 3.28084, FT_M = .3048;
const cl = (v, a, b) => max(a, min(b, v));
function findStrip(x, z, strips) {
  for (const s of strips) {
    const dx = x-s.x, dz = z-s.z, r = (s.headingDeg*PI)/180, al = dx*sin(r)-dz*cos(r), cr = dx*cos(r)+dz*sin(r), hl = s.lengthM*.58;
    if (abs(al)<=hl && abs(cr)<=(s.surface==='water'?68:34)) return { strip: s, rollFrac: (al+hl)/(hl*2) };
  }
  return null;
}
function updateJobProgress(st, atmo, terrainFn, dt) {
  if (st.onGround) return;
  for (const wp of st.waypoints) {
    if (wp.done || wp.kind==='drop') continue;
    const d = hypot(wp.x-st.x, wp.z-st.z), wpAlt = max(wp.altFt, max(0, terrainFn(wp.x, wp.z))*M_FT + 140);
    if (wp.kind==='survey') { if (d<wp.radiusM && abs(st.altFt-wpAlt)<=165 && (abs(st.rollRad)*180)/PI<=12) { wp.done = true; st.surveyGoodSec += 5; } }
    else if (d<wp.radiusM && abs(st.altFt-wpAlt)<550) wp.done = true;
  }
  for (const p of st.activeParachutes) {
    if (p.landed) continue;
    p.vx += (atmo.windX*1.1-p.vx)*min(1,dt*1.8); p.vz += (atmo.windZ*1.1-p.vz)*min(1,dt*1.8);
    p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt;
    const g = max(0, terrainFn(p.x, p.z));
    if (p.y <= g+1) { p.y = g+1; p.landed = true; for (const wp of st.waypoints) if (wp.kind==='drop' && !wp.done && hypot(wp.x-p.x,wp.z-p.z)<=wp.radiusM*1.25) { wp.done = p.hit = true; st.dropsHit++; break; } }
  }
}
function updateHudWarnings(st, sortie, atmo) {
  const w = [];
  if (st.stalling) w.push('STALL · LOWER NOSE + POWER'); else if (!st.onGround && st.stallMarginKt<10) w.push(`LOW STALL MARGIN +${rnd(st.stallMarginKt)} KT`);
  if (st.iceLoad>=.48) w.push(`HEAVY WING ICE ${rnd(st.iceLoad*100)}%`); else if (atmo.layer==='ICING') w.push(`ICING LAYER ${atmo.tempC.toFixed(1)}°C`);
  if (st.fuelKg<24) w.push(`LOW FUEL ${rnd(st.fuelKg)} KG`);
  if (sortie.job.id==='medevac' && st.gLoad>1.75) w.push(`MEDEVAC G-LIMIT ${st.gLoad.toFixed(1)}G`);
  if (sortie.job.id==='night_beacon' && !st.landingLights) w.push('LANDING LIGHTS OFF [L]');
  st.warnings = w;
}
