// Pure headless-testable flight dynamics: throttle/pitch/roll/rudder, flaps, gear, brakes,
// icing stall + buffet, G-load, fuel burn, wind/crosswind, terrain/water/ski landing & crash diagnosis.
import { sampleAtmosphereLayer, getIcingAerodynamicEffects, stepWingIcing, isSurfaceCompatible } from './icing-and-layers.js';

const KT_MS = 0.514444, MS_KT = 1.943844, M_FT = 3.28084, FT_M = 0.3048, cl = (v, a, b) => Math.max(a, Math.min(b, v));

export function createFlightState(sortie, loadout, cond) {
  const o = sortie.originStrip, af = sortie.airframe, hR = (o.headingDeg * Math.PI) / 180, off = o.lengthM * 0.36;
  const fuelKg = cl(loadout.fuelKg, 25, af.maxFuelKg), cargoKg = cl(loadout.cargoKg, 0, af.maxCargoKg), deiceFluidL = cl(loadout.deiceFluidL, 0, af.maxFluidL);
  return {
    sortieId: sortie.id, phase: 'TAKEOFF', elapsedSec: 0,
    x: o.x - Math.sin(hR) * off, y: o.elevFt * FT_M + 2.1, z: o.z + Math.cos(hR) * off,
    vx: Math.sin(hR) * 1.5, vy: 0, vz: -Math.cos(hR) * 1.5, pitchRad: 0.02, rollRad: 0, yawRad: hR, headingDeg: o.headingDeg,
    airspeedKt: 3, groundSpeedKt: 3, altFt: o.elevFt + 7, aglFt: 0, vsiFpm: 0, gLoad: 1, maxGLoad: 1, maxBankDeg: 0,
    throttle: 0.28, flaps: 1, gearDown: true, brakesOn: false, landingLights: sortie.job.id === 'night_beacon' || sortie.front.darkFactor > 0.35,
    onGround: true, onWater: o.surface === 'water', stalling: false, buffet: 0, stallMarginKt: 0, stallSpeedKt: af.stallKt, minStallMarginAirborneKt: 99,
    emptyKg: af.emptyKg, fuelKg, startFuelKg: fuelKg, cargoKg, deiceFluidL, grossWeightKg: af.emptyKg + fuelKg + cargoKg + deiceFluidL * 0.9,
    iceLoad: sortie.startState.initialIce, peakIceLoad: sortie.startState.initialIce, windshieldFrost: sortie.startState.initialIce * 0.7,
    deiceCyclesLeft: Math.min(af.maxCycles, Math.floor(deiceFluidL / (af.deiceType === 'alcohol' ? 4.5 : 2))), deiceCyclesMax: af.maxCycles,
    bootActiveTimer: 0, bootHealthPct: cond.bootHealthPct, bootsUsedCount: 0, pendingShedTotal: 0, pendingShedRemaining: 0, shedBurstPending: 0,
    lastBootMessage: '', timeInIcingSec: 0, oatC: sortie.front.surfaceTempC, currentLayer: 'WARM', layersCrossed: { WARM: false, ICING: false, CLEAR: false },
    dilemmaChoice: 0, dilemmaPinned: false, waypoints: sortie.waypoints.map((w) => ({ ...w, done: false })),
    dropsCompleted: 0, dropsHit: 0, activeParachutes: [], surveyGoodSec: 0, touchdownFpm: 0, touchdownRollFrac: 0,
    landedStripId: null, outcomeReason: '', crashSummary: '', warnings: [], controlAileron: 0, controlElevator: 0, controlRudder: 0,
  };
}

export function stepFlightPhysics(st, inp, sortie, strips, terrainFn, dt) {
  const stepDt = cl(dt, 0.001, 0.05);
  if (['LANDED', 'DIVERTED', 'CRASHED'].includes(st.phase)) return sampleAtmosphereLayer(st.altFt, sortie.front, st.x, st.z, st.elapsedSec);
  st.elapsedSec += stepDt;
  const af = sortie.airframe, atmo = sampleAtmosphereLayer(st.altFt, sortie.front, st.x, st.z, st.elapsedSec);
  if (inp.throttleDelta) st.throttle = cl(st.throttle + inp.throttleDelta * stepDt * 0.85, 0, 1);
  if (typeof inp.throttleSet === 'number') st.throttle = cl(inp.throttleSet, 0, 1);
  st.brakesOn = Boolean(inp.brakes);

  stepWingIcing(st, atmo, af, stepDt);
  st.grossWeightKg = st.emptyKg + st.fuelKg + st.cargoKg + st.deiceFluidL * 0.9;
  const wR = st.grossWeightKg / af.maxGrossKg, approxG = st.onGround ? 1 : Math.min(3.5, 1 / Math.max(0.32, Math.cos(Math.abs(st.rollRad))) + (inp.pitch || 0) * 0.45);
  const aero = getIcingAerodynamicEffects(st.iceLoad, af.stallKt, wR, approxG);
  const effStall = aero.stallSpeedKt * (st.flaps === 2 ? 0.86 : st.flaps === 1 ? 0.93 : 1);
  const flapDrag = st.flaps === 2 ? 1.38 : st.flaps === 1 ? 1.15 : 1, gearDrag = st.gearDown && af.id === 'amphibian' ? 1.14 : 1;
  st.stallSpeedKt = effStall;

  const effThr = st.fuelKg > 0.05 ? st.throttle : 0;
  if (st.fuelKg > 0.05) st.fuelKg = Math.max(0, st.fuelKg - (af.fuelBurnKgMin / 60) * (0.22 + 0.95 * effThr) * (0.85 + 0.3 * wR) * (0.9 + 0.15 * aero.dragMultiplier) * stepDt);

  const cP = Math.cos(st.pitchRad), sP = Math.sin(st.pitchRad), sY = Math.sin(st.yawRad), cY = Math.cos(st.yawRad);
  const rVx = st.vx - atmo.windX, rVz = st.vz - atmo.windZ;
  const fwdG = Math.max(0, st.vx * sY - st.vz * cY), fwdA = Math.max(0, rVx * sY * cP + st.vy * sP - rVz * cY * cP);
  const airKt = Math.hypot(rVx, st.vy, rVz) * MS_KT;
  st.airspeedKt = airKt; st.groundSpeedKt = Math.hypot(st.vx, st.vz) * MS_KT; st.stallMarginKt = airKt - effStall;

  const auth = cl(airKt / 72, 0.18, 1.15) * aero.controlAuthority;
  const pC = cl(inp.pitch || 0, -1, 1), rC = cl(inp.roll || 0, -1, 1), yC = cl(inp.rudder || 0, -1, 1);
  st.controlElevator = pC; st.controlAileron = rC; st.controlRudder = yC;

  const inStall = !st.onGround && airKt < effStall; st.stalling = inStall;
  if (!st.onGround) {
    st.minStallMarginAirborneKt = Math.min(st.minStallMarginAirborneKt, st.stallMarginKt);
    st.buffet = Math.min(1, Math.max(0, (effStall + 11 - airKt) / 13) + (atmo.turbulence > 0.3 ? atmo.turbulence * 0.22 : 0));
  } else st.buffet = 0;

  if (st.onGround) {
    st.rollRad *= Math.max(0, 1 - 7 * stepDt);
    st.yawRad += (0.55 + Math.min(0.65, st.groundSpeedKt / 40)) * (yC + rC * 0.45) * stepDt;
    st.pitchRad += ((airKt >= effStall * 0.92 && pC > 0 ? Math.min(0.24, pC * 0.24) : 0.015) - st.pitchRad) * Math.min(1, 5.5 * stepDt);
  } else {
    st.rollRad = cl(st.rollRad + (rC * 1.45 * auth + aero.asymmetricRollTorque * (inStall ? 2.4 : 0.45) + Math.sin(st.elapsedSec * 5.7) * atmo.turbulence * 0.28) * stepDt, -1.28, 1.28);
    if (Math.abs(rC) < 0.05) st.rollRad -= Math.sin(st.rollRad) * 0.28 * stepDt;
    let pRate = pC * 0.88 * auth + Math.cos(st.elapsedSec * 4.3) * atmo.turbulence * 0.16;
    if (inStall) { pRate -= 0.78 * Math.min(1.5, (effStall - airKt) / 9 + 0.45); st.rollRad += Math.sin(st.elapsedSec * 3.1) * 0.55 * stepDt; }
    else if (Math.abs(pC) < 0.05) pRate += (((effThr - 0.62) * 0.14 - st.iceLoad * 0.06) - st.pitchRad) * 0.75;
    st.pitchRad = cl(st.pitchRad + pRate * stepDt, -0.58, 0.42);
    st.yawRad += (((Math.tan(cl(st.rollRad, -1.1, 1.1)) * 9.81) / Math.max(24, fwdA)) * 0.75 + yC * 0.58 * auth) * stepDt;
  }
  st.yawRad = ((st.yawRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); st.headingDeg = (st.yawRad * 180) / Math.PI;

  const maxMs = af.maxSpeedKt * KT_MS, thrA = (af.thrustN * effThr * (1 + 0.35 * Math.max(0, 1 - fwdA / maxMs))) / st.grossWeightKg;
  const aS = st.onGround ? Math.max(fwdG, fwdA) : fwdA, drag = ((af.thrustN / st.grossWeightKg) / (maxMs * maxMs)) * aS * aS * aero.dragMultiplier * flapDrag * gearDrag;
  const newMs = st.onGround ? Math.max(0, fwdG + (thrA - drag - (st.brakesOn ? 5.8 : st.onWater ? 1.15 : 0.4)) * stepDt) : Math.max(0, fwdA + (thrA - drag - 7.6 * Math.sin(st.pitchRad)) * stepDt);

  const lKt = (st.onGround ? Math.max(0, newMs - (atmo.windX * sY - atmo.windZ * cY)) : newMs) * MS_KT;
  const lR = Math.pow(lKt / Math.max(30, effStall), 2) * aero.liftMultiplier * Math.cos(st.rollRad * 0.85);
  let tVy = 0;
  if (st.onGround) {
    if (lR > 1.04 && st.pitchRad > 0.065) { st.onGround = st.onWater = false; st.phase = 'FLIGHT'; tVy = Math.max(2.4, lKt * KT_MS * Math.sin(st.pitchRad)); }
  } else if (inStall) tVy = Math.max(-18, st.vy - 9.2 * stepDt);
  else {
    const cMax = (af.climbFpm / 196.85) * (1 - 0.52 * st.iceLoad) * (1.06 - 0.18 * wR), ex = st.pitchRad >= -0.02 ? (lR - 1) * 2.4 : Math.min(0, (lR - 1) * 3);
    tVy = cl(newMs * Math.sin(st.pitchRad) + ex * 0.35, -22, cMax * 1.45) + Math.sin(st.elapsedSec * 3.9 + st.x * 0.004) * atmo.turbulence * 1.4;
  }

  const pVy = st.vy; st.vy = st.onGround ? 0 : st.vy + (tVy - st.vy) * Math.min(1, 3.6 * stepDt);
  st.gLoad = st.onGround ? 1 : cl(1 / Math.max(0.35, Math.cos(st.rollRad)) + (st.vy - pVy) / (stepDt * 9.81), 0.2, 3.8);
  if (!st.onGround) { st.maxGLoad = Math.max(st.maxGLoad, st.gLoad); st.maxBankDeg = Math.max(st.maxBankDeg, (Math.abs(st.rollRad) * 180) / Math.PI); }

  if (st.onGround) { st.vx = Math.sin(st.yawRad) * newMs; st.vz = -Math.cos(st.yawRad) * newMs; }
  else { const hA = Math.max(0, newMs * Math.cos(st.pitchRad)); st.vx = Math.sin(st.yawRad) * hA + atmo.windX; st.vz = -Math.cos(st.yawRad) * hA + atmo.windZ; }
  st.x = cl(st.x + st.vx * stepDt, -10500, 10500); st.y += st.vy * stepDt; st.z = cl(st.z + st.vz * stepDt, -10500, 10500);

  const gM = terrainFn(st.x, st.z), sY0 = Math.max(0, gM);
  st.altFt = Math.max(0, st.y * M_FT); st.aglFt = Math.max(0, (st.y - sY0) * M_FT); st.vsiFpm = st.vy * 196.85;
  if (st.y <= sY0 + 2.15) evaluateTouchdownOrCrash(st, sortie, strips, gM, sY0);
  updateJobProgress(st, sortie, atmo, terrainFn, stepDt);
  updateHudWarnings(st, sortie, atmo);
  return atmo;
}

export function dropMailSack(st, atmo) {
  if (st.onGround || st.dropsCompleted >= 3) return false;
  st.activeParachutes.push({ x: st.x, y: st.y - 2, z: st.z, vx: st.vx * 0.25 + atmo.windX * 1.15, vy: -6.8, vz: st.vz * 0.25 + atmo.windZ * 1.15, landed: false, hit: false });
  st.dropsCompleted += 1; return true;
}

function findStrip(x, z, strips) {
  for (const s of strips) {
    const dx = x - s.x, dz = z - s.z, r = (s.headingDeg * Math.PI) / 180;
    const al = dx * Math.sin(r) - dz * Math.cos(r), cr = dx * Math.cos(r) + dz * Math.sin(r), hl = s.lengthM * 0.58;
    if (Math.abs(al) <= hl && Math.abs(cr) <= (s.surface === 'water' ? 68 : 34)) return { strip: s, rollFrac: (al + hl) / (hl * 2) };
  }
  return null;
}

export function evaluateTouchdownOrCrash(st, sortie, strips, gM, surfY) {
  const af = sortie.airframe, sink = Math.max(0, -st.vy * 196.85), bank = (Math.abs(st.rollRad) * 180) / Math.PI;
  const hit = findStrip(st.x, st.z, strips), openW = gM <= 0.35;
  const finish = (s) => { st.landedStripId = s.id; st.phase = s.id === sortie.destStrip.id ? 'LANDED' : 'DIVERTED'; st.outcomeReason = st.phase === 'LANDED' ? `LANDED ${s.name.toUpperCase()} — ${st.touchdownFpm} FPM` : `DIVERTED SAFELY TO ${s.name.toUpperCase()} — AIRFRAME SAVED`; };
  const crash = (msg) => { st.phase = 'CRASHED'; st.outcomeReason = st.crashSummary = msg; };

  if (st.onGround) { st.y = surfY + 2.1; st.vy = 0; if (st.phase === 'FLIGHT' && st.groundSpeedKt < 9 && hit) finish(hit.strip); return; }
  st.y = surfY + 2.1;
  if (sink > 720 || bank > 28) return crash(st.stalling ? `ICE STALL IMPACT — ${Math.round(st.airspeedKt)} KT BELOW ${Math.round(st.stallSpeedKt)} KT VSTALL` : bank > 28 ? `WINGTIP STRIKE — ${Math.round(bank)}° BANK` : `HARD IMPACT — ${Math.round(sink)} FPM SINK`);
  if (hit) {
    const s = hit.strip, compat = isSurfaceCompatible(af, s.surface);
    if (s.surface === 'water' && af.id === 'amphibian' && st.gearDown) return crash('WATER FLIP — AMPHIBIAN WHEELS LEFT DOWN ON WATER');
    if (!compat && (s.surface === 'water' || af.id === 'floatplane')) return crash(s.surface === 'water' ? `DITCHED IN WATER — ${af.name.toUpperCase()} HAS NO FLOATS` : `PONTOON SCRAPE ON ${s.surface.toUpperCase()}`);
    st.onGround = true; st.onWater = s.surface === 'water'; st.vy = 0; st.touchdownFpm = Math.round(sink); st.touchdownRollFrac = cl(hit.rollFrac, 0, 1); st.landedStripId = s.id;
    if (st.groundSpeedKt < 12) finish(s);
    return;
  }
  if (openW && (af.id === 'floatplane' || (af.id === 'amphibian' && !st.gearDown))) {
    st.onGround = st.onWater = true; st.vy = 0; st.touchdownFpm = Math.round(sink);
    if (st.phase === 'FLIGHT' && st.groundSpeedKt < 15) { st.phase = 'DIVERTED'; st.outcomeReason = `EMERGENCY FJORD WATER LANDING — ${Math.round(sink)} FPM`; }
    return;
  }
  crash(st.iceLoad > 0.35 && st.stalling ? `RIME ICE STALL INTO FJORD TERRAIN (${Math.round(st.iceLoad * 100)}% ICE)` : openW ? 'FORCED WATER DITCHING OFF-STRIP' : `TERRAIN IMPACT IN ${st.currentLayer} LAYER (${Math.round(sink)} FPM)`);
}

function updateJobProgress(st, _sortie, atmo, terrainFn, dt) {
  if (st.onGround) return;
  for (const wp of st.waypoints) {
    if (wp.done || wp.kind === 'drop') continue;
    const d = Math.hypot(wp.x - st.x, wp.z - st.z);
    if (wp.kind === 'survey') { if (d < wp.radiusM && Math.abs(st.altFt - wp.altFt) <= 165 && (Math.abs(st.rollRad) * 180) / Math.PI <= 12) { wp.done = true; st.surveyGoodSec += 5; } }
    else if (d < wp.radiusM && Math.abs(st.altFt - wp.altFt) < 550) wp.done = true;
  }
  for (const p of st.activeParachutes) {
    if (p.landed) continue;
    p.vx += (atmo.windX * 1.1 - p.vx) * Math.min(1, dt * 1.8); p.vz += (atmo.windZ * 1.1 - p.vz) * Math.min(1, dt * 1.8);
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const g = Math.max(0, terrainFn(p.x, p.z));
    if (p.y <= g + 1) {
      p.y = g + 1; p.landed = true;
      for (const wp of st.waypoints) if (wp.kind === 'drop' && !wp.done && Math.hypot(wp.x - p.x, wp.z - p.z) <= wp.radiusM * 1.25) { wp.done = p.hit = true; st.dropsHit += 1; break; }
    }
  }
}

function updateHudWarnings(st, sortie, atmo) {
  const w = [];
  if (st.stalling) w.push('STALL · LOWER NOSE + POWER'); else if (!st.onGround && st.stallMarginKt < 10) w.push(`LOW STALL MARGIN +${Math.round(st.stallMarginKt)} KT`);
  if (st.iceLoad >= 0.48) w.push(`HEAVY WING ICE ${Math.round(st.iceLoad * 100)}%`); else if (atmo.layer === 'ICING') w.push(`ICING LAYER ${atmo.tempC.toFixed(1)}°C`);
  if (st.fuelKg < 24) w.push(`LOW FUEL ${Math.round(st.fuelKg)} KG`);
  if (sortie.job.id === 'medevac' && st.gLoad > 1.75) w.push(`MEDEVAC G-LIMIT ${st.gLoad.toFixed(1)}G`);
  if (sortie.job.id === 'night_beacon' && !st.landingLights) w.push('LANDING LIGHTS OFF [L]');
  st.warnings = w;
}

export function evaluateJobDiscipline(st, sortie) {
  const j = sortie.job, wd = st.waypoints.filter((w) => w.done).length, wt = st.waypoints.length;
  const rules = {
    maxG: () => [st.maxGLoad <= j.limitVal, `Peak ${st.maxGLoad.toFixed(2)} G (limit ${j.limitVal} G)`],
    drops: () => [st.dropsHit >= 2, `${st.dropsHit}/3 mail sacks landed in target`],
    surveyBand: () => [wd >= 2, `${wd}/${wt} level runs at ${j.limitVal}±150 ft`],
    stallMargin: () => [st.minStallMarginAirborneKt >= j.limitVal, `Min stall margin +${Math.round(st.minStallMarginAirborneKt)} kt`],
    softLand: () => [st.touchdownFpm <= j.limitVal && st.maxBankDeg <= 32, `Touchdown ${st.touchdownFpm} fpm (limit ${j.limitVal})`],
    lights: () => [st.landingLights, st.landingLights ? 'Approach lit with landing lights' : 'Landed without lights'],
    shortStop: () => [st.touchdownRollFrac <= j.limitVal, `Stopped at ${Math.round(st.touchdownRollFrac * 100)}% of strip`],
    fuelReserve: () => [st.fuelKg >= j.limitVal, `Fuel reserve ${Math.round(st.fuelKg)} kg (min ${j.limitVal})`],
    searchGrid: () => [wd >= 2, `${wd}/${wt} search grid points & flare`],
    iceLayers: () => { const n = Object.values(st.layersCrossed || {}).filter(Boolean).length; return [n >= 2, `Logged ${n}/3 thermal layers`]; },
    schoolRun: () => [st.elapsedSec <= j.limitVal && st.maxBankDeg <= 28, `${Math.round(st.elapsedSec)}s / ${j.limitVal}s · bank ${Math.round(st.maxBankDeg)}°`],
    crosswind: () => [st.phase === 'LANDED' && st.touchdownFpm <= 360, `Crosswind touchdown ${st.touchdownFpm} fpm`],
  };
  const [passed, detail] = (rules[j.rule] || (() => [true, `${wd}/${wt} waypoints`]))();
  return { passed, detail };
}
