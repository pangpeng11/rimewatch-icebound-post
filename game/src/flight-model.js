// Pure, headless-testable flight dynamics model:
// throttle/pitch/roll/rudder, flaps, gear, brakes, icing stall + buffet, G-load,
// fuel burn, wind/crosswind, terrain/water/ski landing physics, crash diagnosis, job rules.

import {
  sampleAtmosphereLayer,
  getIcingAerodynamicEffects,
  stepWingIcing,
  isSurfaceCompatible,
} from './icing-and-layers.js';

const KT_TO_MS = 0.514444;
const MS_TO_KT = 1.943844;
const M_TO_FT = 3.28084;
const FT_TO_M = 0.3048;

export function createFlightState(sortie, loadout, airframeCondition) {
  const origin = sortie.originStrip;
  const af = sortie.airframe;
  const hdgRad = (origin.headingDeg * Math.PI) / 180;
  // Place aircraft near threshold of origin runway facing runway heading
  const startOffsetM = origin.lengthM * 0.36;
  const x = origin.x - Math.sin(hdgRad) * startOffsetM;
  const z = origin.z + Math.cos(hdgRad) * startOffsetM;
  const y = origin.elevFt * FT_TO_M + 2.1;

  const fuelKg = Math.max(25, Math.min(af.maxFuelKg, loadout.fuelKg));
  const cargoKg = Math.max(0, Math.min(af.maxCargoKg, loadout.cargoKg));
  const deiceFluidL = Math.max(0, Math.min(af.maxFluidL, loadout.deiceFluidL));
  const deiceCycles = Math.min(af.maxCycles, Math.floor(deiceFluidL / (af.deiceType === 'alcohol' ? 4.5 : 2.0)));

  return {
    sortieId: sortie.id,
    phase: 'TAKEOFF', // TAKEOFF | FLIGHT | LANDED | DIVERTED | CRASHED
    elapsedSec: 0,
    x,
    y,
    z,
    vx: Math.sin(hdgRad) * 1.5,
    vy: 0,
    vz: -Math.cos(hdgRad) * 1.5,
    pitchRad: 0.02,
    rollRad: 0,
    yawRad: hdgRad,
    headingDeg: origin.headingDeg,
    airspeedKt: 3,
    groundSpeedKt: 3,
    altFt: origin.elevFt + 7,
    aglFt: 0,
    vsiFpm: 0,
    gLoad: 1.0,
    maxGLoad: 1.0,
    maxBankDeg: 0,
    throttle: 0.28,
    flaps: 1, // 0=UP, 1=TO(15°), 2=LDG(35°)
    gearDown: true,
    brakesOn: false,
    landingLights: sortie.job.id === 'night_beacon' || sortie.front.darkFactor > 0.4,
    onGround: true,
    onWater: origin.surface === 'water',
    stalling: false,
    buffet: 0,
    stallMarginKt: 0,
    stallSpeedKt: af.stallKt,
    minStallMarginAirborneKt: 99,

    // Weight & consumables
    emptyKg: af.emptyKg,
    fuelKg,
    startFuelKg: fuelKg,
    cargoKg,
    deiceFluidL,
    grossWeightKg: af.emptyKg + fuelKg + cargoKg + deiceFluidL * 0.9,

    // Icing & boots
    iceLoad: sortie.startState.initialIce,
    peakIceLoad: sortie.startState.initialIce,
    windshieldFrost: sortie.startState.initialIce * 0.7,
    deiceCyclesLeft: deiceCycles,
    deiceCyclesMax: af.maxCycles,
    bootActiveTimer: 0,
    bootHealthPct: airframeCondition.bootHealthPct,
    bootsUsedCount: 0,
    pendingShedTotal: 0,
    pendingShedRemaining: 0,
    shedBurstPending: 0,
    lastBootMessage: '',
    timeInIcingSec: 0,
    oatC: sortie.front.surfaceTempC,
    currentLayer: 'WARM',
    layersCrossed: { WARM: false, ICING: false, CLEAR: false },

    // Dilemma & mission tracking
    dilemmaChoice: 0,
    dilemmaPinned: false,
    waypoints: sortie.waypoints.map((w) => ({ ...w, done: false })),
    dropsCompleted: 0,
    dropsHit: 0,
    activeParachutes: [],
    surveyGoodSec: 0,
    touchdownFpm: 0,
    touchdownRollFrac: 0,
    landedStripId: null,
    outcomeReason: '',
    crashSummary: '',
    warnings: [],
    controlAileron: 0,
    controlElevator: 0,
    controlRudder: 0,
  };
}

export function stepFlightPhysics(state, input, sortie, strips, terrainHeightFn, dt) {
  const stepDt = Math.min(0.05, Math.max(0.001, dt));
  if (state.phase === 'LANDED' || state.phase === 'DIVERTED' || state.phase === 'CRASHED') {
    return sampleAtmosphereLayer(state.altFt, sortie.front, state.x, state.z, state.elapsedSec);
  }

  state.elapsedSec += stepDt;
  const af = sortie.airframe;
  const atmo = sampleAtmosphereLayer(state.altFt, sortie.front, state.x, state.z, state.elapsedSec);

  // Update throttle smoothly
  if (input.throttleDelta) {
    state.throttle = Math.max(0, Math.min(1, state.throttle + input.throttleDelta * stepDt * 0.85));
  }
  if (typeof input.throttleSet === 'number') {
    state.throttle = Math.max(0, Math.min(1, input.throttleSet));
  }
  state.brakesOn = Boolean(input.brakes);

  // Update icing state & aerodynamic modifiers
  stepWingIcing(state, atmo, af, stepDt);
  state.grossWeightKg = state.emptyKg + state.fuelKg + state.cargoKg + state.deiceFluidL * 0.9;
  const weightRatio = state.grossWeightKg / af.maxGrossKg;
  const bankAbs = Math.abs(state.rollRad);
  const approxG = state.onGround ? 1.0 : Math.min(3.5, 1 / Math.max(0.32, Math.cos(bankAbs)) + (input.pitch || 0) * 0.45);
  const aero = getIcingAerodynamicEffects(state.iceLoad, af.stallKt, weightRatio, approxG);

  // Flaps lower stall speed slightly but add drag
  const flapStallBonus = state.flaps === 2 ? 0.86 : state.flaps === 1 ? 0.93 : 1.0;
  const flapDrag = state.flaps === 2 ? 1.38 : state.flaps === 1 ? 1.15 : 1.0;
  const gearDrag = state.gearDown && af.id === 'amphibian' ? 1.14 : 1.0;
  const effStallKt = aero.stallSpeedKt * flapStallBonus;
  state.stallSpeedKt = effStallKt;

  // Engine fuel burn & thrust
  const hasFuel = state.fuelKg > 0.05;
  const effThrottle = hasFuel ? state.throttle : 0;
  const burnPerSec = (af.fuelBurnKgMin / 60) * (0.22 + 0.95 * effThrottle) * (0.85 + 0.3 * weightRatio) * (0.9 + 0.15 * aero.dragMultiplier);
  if (hasFuel) {
    state.fuelKg = Math.max(0, state.fuelKg - burnPerSec * stepDt);
  }

  // Forward unit vector & relative airspeed
  const cosP = Math.cos(state.pitchRad);
  const sinP = Math.sin(state.pitchRad);
  const sinY = Math.sin(state.yawRad);
  const cosY = Math.cos(state.yawRad);
  const fwdX = sinY * cosP;
  const fwdY = sinP;
  const fwdZ = -cosY * cosP;

  const relVx = state.vx - atmo.windX;
  const relVy = state.vy;
  const relVz = state.vz - atmo.windZ;
  const fwdGroundMs = Math.max(0, state.vx * sinY - state.vz * cosY);
  const fwdAirspeedMs = Math.max(0, relVx * fwdX + relVy * fwdY + relVz * fwdZ);
  const airspeedKt = Math.hypot(relVx, relVy, relVz) * MS_TO_KT;
  state.airspeedKt = airspeedKt;
  state.groundSpeedKt = Math.hypot(state.vx, state.vz) * MS_TO_KT;
  state.stallMarginKt = airspeedKt - effStallKt;

  // Control authority scales with dynamic pressure and ice heaviness
  const speedAuth = Math.max(0.18, Math.min(1.15, airspeedKt / 72));
  const auth = speedAuth * aero.controlAuthority;

  const pitchCmd = Math.max(-1, Math.min(1, input.pitch || 0));
  const rollCmd = Math.max(-1, Math.min(1, input.roll || 0));
  const rudderCmd = Math.max(-1, Math.min(1, input.rudder || 0));
  state.controlElevator = pitchCmd;
  state.controlAileron = rollCmd;
  state.controlRudder = rudderCmd;

  // Stall & buffet detection
  const airborne = !state.onGround;
  const inStall = airborne && airspeedKt < effStallKt;
  state.stalling = inStall;
  if (airborne) {
    state.minStallMarginAirborneKt = Math.min(state.minStallMarginAirborneKt, state.stallMarginKt);
    state.buffet = Math.max(0, Math.min(1, (effStallKt + 11 - airspeedKt) / 13));
    if (atmo.turbulence > 0.3) {
      state.buffet = Math.min(1, state.buffet + atmo.turbulence * 0.22);
    }
  } else {
    state.buffet = 0;
  }

  // Turbulence & ice asymmetric roll disturbance
  const turbRoll = airborne ? Math.sin(state.elapsedSec * 5.7) * atmo.turbulence * 0.28 : 0;
  const turbPitch = airborne ? Math.cos(state.elapsedSec * 4.3) * atmo.turbulence * 0.16 : 0;

  if (state.onGround) {
    // Ground / water steering & rotation
    state.rollRad *= Math.max(0, 1 - 7 * stepDt);
    const steerRate = (0.55 + Math.min(0.65, state.groundSpeedKt / 40)) * (rudderCmd + rollCmd * 0.45);
    state.yawRad += steerRate * stepDt;
    const rotateReady = airspeedKt >= effStallKt * 0.92;
    const targetPitch = rotateReady && pitchCmd > 0 ? Math.min(0.24, pitchCmd * 0.24) : 0.015;
    state.pitchRad += (targetPitch - state.pitchRad) * Math.min(1, 5.5 * stepDt);
  } else {
    // Airborne flight controls
    const rollRate = (rollCmd * 1.45 * auth) + aero.asymmetricRollTorque * (inStall ? 2.4 : 0.45) + turbRoll;
    state.rollRad = Math.max(-1.28, Math.min(1.28, state.rollRad + rollRate * stepDt));
    if (Math.abs(rollCmd) < 0.05) {
      // Mild natural dihedral stability
      state.rollRad -= Math.sin(state.rollRad) * 0.28 * stepDt;
    }

    let pitchRate = pitchCmd * 0.88 * auth + turbPitch;
    if (inStall) {
      // Natural stall nose drop + wing drop
      pitchRate -= 0.78 * Math.min(1.5, (effStallKt - airspeedKt) / 9 + 0.45);
      state.rollRad += Math.sin(state.elapsedSec * 3.1) * 0.55 * stepDt;
    } else if (Math.abs(pitchCmd) < 0.05) {
      // Pitch stability gently tracks trim attitude (level cruise at ~70% throttle)
      const trimPitch = (effThrottle - 0.62) * 0.14 - state.iceLoad * 0.06;
      pitchRate += (trimPitch - state.pitchRad) * 0.75;
    }
    state.pitchRad = Math.max(-0.58, Math.min(0.42, state.pitchRad + pitchRate * stepDt));

    // Coordinated turn yaw from bank + rudder
    const turnYawRate = (Math.tan(Math.max(-1.1, Math.min(1.1, state.rollRad))) * 9.81) / Math.max(24, fwdAirspeedMs);
    state.yawRad += (turnYawRate * 0.75 + rudderCmd * 0.58 * auth) * stepDt;
  }

  state.yawRad = ((state.yawRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  state.headingDeg = (state.yawRad * 180) / Math.PI;

  // Longitudinal thrust & aerodynamic drag -> forward speed
  const massKg = state.grossWeightKg;
  const maxSpeedMs = af.maxSpeedKt * KT_TO_MS;
  // Prop thrust gives extra static/climb pull at low speed (bush STOL feel)
  const lowSpeedPropBoost = 1 + 0.35 * Math.max(0, 1 - fwdAirspeedMs / maxSpeedMs);
  const thrustAccel = (af.thrustN * effThrottle * lowSpeedPropBoost) / massKg;
  const dragCoeff = (af.thrustN / massKg) / (maxSpeedMs * maxSpeedMs);
  const aeroSpeedMs = state.onGround ? Math.max(fwdGroundMs, fwdAirspeedMs) : fwdAirspeedMs;
  const totalDrag = dragCoeff * aeroSpeedMs * aeroSpeedMs * aero.dragMultiplier * flapDrag * gearDrag;
  const gravityAlongPath = -7.6 * Math.sin(state.pitchRad);
  const groundRollingDrag = state.onGround ? (state.brakesOn ? 5.8 : state.onWater ? 1.15 : 0.4) : 0;

  let newFwdMs;
  if (state.onGround) {
    // Wheels/skis/floats accelerate along runway heading without wind-subtraction feedback bug
    newFwdMs = Math.max(0, fwdGroundMs + (thrustAccel - totalDrag - groundRollingDrag) * stepDt);
  } else {
    newFwdMs = Math.max(0, fwdAirspeedMs + (thrustAccel - totalDrag + gravityAlongPath) * stepDt);
  }

  // Vertical lift vs weight (on ground use headwind-assisted airspeed for liftoff!)
  const headwindMs = -(atmo.windX * sinY - atmo.windZ * cosY);
  const liftAirspeedKt = (state.onGround ? Math.max(0, newFwdMs + headwindMs) : newFwdMs) * MS_TO_KT;
  const liftSpeedRatio = liftAirspeedKt / Math.max(30, effStallKt);
  const liftRatio = liftSpeedRatio * liftSpeedRatio * aero.liftMultiplier * Math.cos(state.rollRad * 0.85);
  let targetVy;
  if (state.onGround) {
    if (liftRatio > 1.04 && state.pitchRad > 0.065) {
      state.onGround = false;
      state.onWater = false;
      state.phase = 'FLIGHT';
      targetVy = Math.max(2.4, liftAirspeedKt * KT_TO_MS * Math.sin(state.pitchRad));
    } else {
      targetVy = 0;
    }
  } else if (inStall) {
    targetVy = Math.max(-18, state.vy - 9.2 * stepDt);
  } else {
    const climbPerfMs = (af.climbFpm / 196.85) * (1 - 0.52 * state.iceLoad) * (1.06 - 0.18 * weightRatio);
    const pitchVy = newFwdMs * Math.sin(state.pitchRad);
    const excessLiftVy = state.pitchRad >= -0.02 ? (liftRatio - 1.0) * 2.4 : Math.min(0, (liftRatio - 1.0) * 3.0);
    targetVy = Math.max(-22, Math.min(climbPerfMs * 1.45, pitchVy + excessLiftVy * 0.35));
    targetVy += Math.sin(state.elapsedSec * 3.9 + state.x * 0.004) * atmo.turbulence * 1.4;
  }

  const prevVy = state.vy;
  state.vy = state.onGround ? 0 : state.vy + (targetVy - state.vy) * Math.min(1, 3.6 * stepDt);
  const vertAccel = (state.vy - prevVy) / stepDt;
  state.gLoad = state.onGround
    ? 1.0
    : Math.max(0.2, Math.min(3.8, (1 / Math.max(0.35, Math.cos(state.rollRad))) + vertAccel / 9.81));

  if (!state.onGround) {
    state.maxGLoad = Math.max(state.maxGLoad, state.gLoad);
    state.maxBankDeg = Math.max(state.maxBankDeg, (Math.abs(state.rollRad) * 180) / Math.PI);
  }

  // Recombine world velocity: ground roll tracks runway heading; airborne adds full wind drift
  if (state.onGround) {
    state.vx = Math.sin(state.yawRad) * newFwdMs;
    state.vz = -Math.cos(state.yawRad) * newFwdMs;
  } else {
    const horizAirMs = Math.max(0, newFwdMs * Math.cos(state.pitchRad));
    state.vx = Math.sin(state.yawRad) * horizAirMs + atmo.windX;
    state.vz = -Math.cos(state.yawRad) * horizAirMs + atmo.windZ;
  }

  state.x += state.vx * stepDt;
  state.y += state.vy * stepDt;
  state.z += state.vz * stepDt;

  // Keep inside fjord bounds (22 km x 22 km)
  state.x = Math.max(-10500, Math.min(10500, state.x));
  state.z = Math.max(-10500, Math.min(10500, state.z));

  const groundM = terrainHeightFn(state.x, state.z);
  const surfaceY = Math.max(0, groundM);
  state.altFt = Math.max(0, state.y * M_TO_FT);
  state.aglFt = Math.max(0, (state.y - surfaceY) * M_TO_FT);
  state.vsiFpm = state.vy * 196.85;

  // Touchdown & terrain impact check
  if (state.y <= surfaceY + 2.15) {
    evaluateTouchdownOrCrash(state, sortie, strips, groundM, surfaceY);
  }

  // Update mission waypoints, parachutes, and discipline counters
  updateJobProgress(state, sortie, atmo, terrainHeightFn, stepDt);
  updateHudWarnings(state, sortie, atmo);

  return atmo;
}

export function dropMailSack(state, atmo) {
  if (state.onGround || state.dropsCompleted >= 3) return false;
  state.activeParachutes.push({
    x: state.x,
    y: state.y - 2,
    z: state.z,
    vx: state.vx * 0.25 + atmo.windX * 1.15,
    vy: -6.8,
    vz: state.vz * 0.25 + atmo.windZ * 1.15,
    landed: false,
    hit: false,
  });
  state.dropsCompleted += 1;
  return true;
}

function findStripUnderAircraft(x, z, strips) {
  for (const s of strips) {
    const dx = x - s.x;
    const dz = z - s.z;
    const rwyRad = (s.headingDeg * Math.PI) / 180;
    const along = dx * Math.sin(rwyRad) - dz * Math.cos(rwyRad);
    const cross = dx * Math.cos(rwyRad) + dz * Math.sin(rwyRad);
    const halfLen = s.lengthM * 0.58;
    const halfWid = s.surface === 'water' ? 68 : 34;
    if (Math.abs(along) <= halfLen && Math.abs(cross) <= halfWid) {
      const rollFrac = (along + halfLen) / (halfLen * 2);
      return { strip: s, along, cross, rollFrac };
    }
  }
  return null;
}

export function evaluateTouchdownOrCrash(state, sortie, strips, groundM, surfaceY) {
  const af = sortie.airframe;
  const sinkFpm = Math.max(0, -state.vy * 196.85);
  const bankDeg = (Math.abs(state.rollRad) * 180) / Math.PI;
  const stripHit = findStripUnderAircraft(state.x, state.z, strips);
  const isOpenWater = groundM <= 0.35;

  if (state.onGround) {
    state.y = surfaceY + 2.1;
    state.vy = 0;
    // Check if stopped at destination or diversion strip after flying!
    if (state.phase === 'FLIGHT' && state.groundSpeedKt < 9 && stripHit) {
      finishLandingAtStrip(state, sortie, stripHit.strip);
    }
    return;
  }

  // Airborne impact -> diagnose clearly!
  state.y = surfaceY + 2.1;
  if (sinkFpm > 720 || bankDeg > 28) {
    state.phase = 'CRASHED';
    if (state.stalling) {
      state.crashSummary = `ICE STALL IMPACT — ${Math.round(state.airspeedKt)} KT BELOW ${Math.round(state.stallSpeedKt)} KT VSTALL`;
    } else if (bankDeg > 28) {
      state.crashSummary = `WINGTIP STRIKE — ${Math.round(bankDeg)}° BANK ON TOUCHDOWN`;
    } else {
      state.crashSummary = `HARD IMPACT — ${Math.round(sinkFpm)} FPM SINK RATE`;
    }
    state.outcomeReason = state.crashSummary;
    return;
  }

  if (stripHit) {
    const s = stripHit.strip;
    const compat = isSurfaceCompatible(af, s.surface);
    if (s.surface === 'water' && af.id === 'amphibian' && state.gearDown) {
      state.phase = 'CRASHED';
      state.crashSummary = 'WATER FLIP — AMPHIBIAN WHEELS LEFT DOWN ON WATER';
      state.outcomeReason = state.crashSummary;
      return;
    }
    if (!compat && s.surface === 'water') {
      state.phase = 'CRASHED';
      state.crashSummary = `DITCHED IN WATER — ${af.name.toUpperCase()} HAS NO FLOATS`;
      state.outcomeReason = state.crashSummary;
      return;
    }
    if (!compat && af.id === 'floatplane') {
      state.phase = 'CRASHED';
      state.crashSummary = `PONTOON SCRAPE — FLOATPLANE LANDED ON ${s.surface.toUpperCase()}`;
      state.outcomeReason = state.crashSummary;
      return;
    }
    // Successful touchdown onto strip!
    state.onGround = true;
    state.onWater = s.surface === 'water';
    state.vy = 0;
    state.touchdownFpm = Math.round(sinkFpm);
    state.touchdownRollFrac = Math.max(0, Math.min(1, stripHit.rollFrac));
    state.landedStripId = s.id;
    // If already slow or decelerating gently on touchdown, allow rollout; auto-brake below 10 kt completes sortie
    if (state.groundSpeedKt < 12) {
      finishLandingAtStrip(state, sortie, s);
    }
    return;
  }

  // Open fjord water emergency landing for floatplane/amphibian!
  if (isOpenWater && (af.id === 'floatplane' || (af.id === 'amphibian' && !state.gearDown))) {
    state.onGround = true;
    state.onWater = true;
    state.vy = 0;
    state.touchdownFpm = Math.round(sinkFpm);
    if (state.phase === 'FLIGHT' && state.groundSpeedKt < 15) {
      state.phase = 'DIVERTED';
      state.outcomeReason = `EMERGENCY FJORD WATER LANDING — ${Math.round(sinkFpm)} FPM`;
    }
    return;
  }

  // Off-strip terrain crash
  state.phase = 'CRASHED';
  if (state.iceLoad > 0.35 && state.stalling) {
    state.crashSummary = `RIME ICE STALL INTO FJORD TERRAIN (${Math.round(state.iceLoad * 100)}% ICE)`;
  } else if (isOpenWater) {
    state.crashSummary = 'FORCED WATER DITCHING OFF-STRIP';
  } else {
    state.crashSummary = `TERRAIN IMPACT IN ${state.currentLayer} LAYER (${Math.round(sinkFpm)} FPM)`;
  }
  state.outcomeReason = state.crashSummary;
}

function finishLandingAtStrip(state, sortie, strip) {
  state.landedStripId = strip.id;
  if (strip.id === sortie.destStrip.id) {
    state.phase = 'LANDED';
    state.outcomeReason = `LANDED ${strip.name.toUpperCase()} — ${state.touchdownFpm} FPM`;
  } else {
    state.phase = 'DIVERTED';
    state.outcomeReason = `DIVERTED SAFELY TO ${strip.name.toUpperCase()} — AIRFRAME SAVED`;
  }
}

function updateJobProgress(state, sortie, atmo, terrainHeightFn, dt) {
  if (state.onGround) return;

  for (const wp of state.waypoints) {
    if (wp.done) continue;
    const dist = Math.hypot(wp.x - state.x, wp.z - state.z);
    if (wp.kind === 'survey') {
      const altErr = Math.abs(state.altFt - wp.altFt);
      const bankDeg = (Math.abs(state.rollRad) * 180) / Math.PI;
      if (dist < wp.radiusM && altErr <= 165 && bankDeg <= 12) {
        wp.done = true;
        state.surveyGoodSec += 5;
      }
    } else if (wp.kind === 'drop') {
      // Marked done when parachute lands inside radius
    } else if (dist < wp.radiusM && Math.abs(state.altFt - wp.altFt) < 550) {
      wp.done = true;
    }
  }

  // Step active mail parachutes with real wind drift
  for (const p of state.activeParachutes) {
    if (p.landed) continue;
    p.vx += (atmo.windX * 1.1 - p.vx) * Math.min(1, dt * 1.8);
    p.vz += (atmo.windZ * 1.1 - p.vz) * Math.min(1, dt * 1.8);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const gM = Math.max(0, terrainHeightFn(p.x, p.z));
    if (p.y <= gM + 1) {
      p.y = gM + 1;
      p.landed = true;
      for (const wp of state.waypoints) {
        if (wp.kind === 'drop' && !wp.done && Math.hypot(wp.x - p.x, wp.z - p.z) <= wp.radiusM * 1.25) {
          wp.done = true;
          p.hit = true;
          state.dropsHit += 1;
          break;
        }
      }
    }
  }
}

function updateHudWarnings(state, sortie, atmo) {
  const w = [];
  if (state.stalling) w.push('STALL · LOWER NOSE + POWER');
  else if (!state.onGround && state.stallMarginKt < 10) w.push(`LOW STALL MARGIN +${Math.round(state.stallMarginKt)} KT`);
  if (state.iceLoad >= 0.48) w.push(`HEAVY WING ICE ${Math.round(state.iceLoad * 100)}%`);
  else if (atmo.layer === 'ICING') w.push(`ICING LAYER ${atmo.tempC.toFixed(1)}°C`);
  if (state.fuelKg < 24) w.push(`LOW FUEL ${Math.round(state.fuelKg)} KG`);
  if (sortie.job.id === 'medevac' && state.gLoad > 1.75) w.push(`MEDEVAC G-LIMIT ${state.gLoad.toFixed(1)}G`);
  if (sortie.job.id === 'night_beacon' && !state.landingLights) w.push('LANDING LIGHTS OFF [L]');
  state.warnings = w;
}

export function evaluateJobDiscipline(state, sortie) {
  const j = sortie.job;
  let passed = true;
  let detail = '';
  const wpDone = state.waypoints.filter((w) => w.done).length;
  const wpTotal = state.waypoints.length;

  switch (j.rule) {
    case 'maxG':
      passed = state.maxGLoad <= j.limitVal;
      detail = `Peak load ${state.maxGLoad.toFixed(2)} G (limit ${j.limitVal} G)`;
      break;
    case 'drops':
      passed = state.dropsHit >= 2;
      detail = `${state.dropsHit}/3 mail sacks landed in target zone`;
      break;
    case 'surveyBand':
      passed = wpDone >= 2;
      detail = `${wpDone}/${wpTotal} level survey runs at ${j.limitVal}±150 ft`;
      break;
    case 'stallMargin':
      passed = state.minStallMarginAirborneKt >= j.limitVal;
      detail = `Min stall margin +${Math.round(state.minStallMarginAirborneKt)} kt (target +${j.limitVal} kt)`;
      break;
    case 'softLand':
      passed = state.touchdownFpm <= j.limitVal && state.maxBankDeg <= 32;
      detail = `Touchdown ${state.touchdownFpm} fpm (limit ${j.limitVal} fpm)`;
      break;
    case 'lights':
      passed = state.landingLights;
      detail = state.landingLights ? 'Approach flown with landing lights lit' : 'Landed without lights';
      break;
    case 'shortStop':
      passed = state.touchdownRollFrac <= j.limitVal;
      detail = `Stopped at ${Math.round(state.touchdownRollFrac * 100)}% of strip`;
      break;
    case 'fuelReserve':
      passed = state.fuelKg >= j.limitVal;
      detail = `Fuel reserve ${Math.round(state.fuelKg)} kg (min ${j.limitVal} kg)`;
      break;
    case 'searchGrid':
      passed = wpDone >= 2;
      detail = `${wpDone}/${wpTotal} search grid points & flare spotted`;
      break;
    case 'iceLayers': {
      const count = Object.values(state.layersCrossed || {}).filter(Boolean).length;
      passed = count >= 2;
      detail = `Logged ${count}/3 thermal layers (${Object.entries(state.layersCrossed).filter(([, v]) => v).map(([k]) => k).join(', ')})`;
      break;
    }
    case 'schoolRun':
      passed = state.elapsedSec <= j.limitVal && state.maxBankDeg <= 28;
      detail = `Time ${Math.round(state.elapsedSec)}s / ${j.limitVal}s · max bank ${Math.round(state.maxBankDeg)}°`;
      break;
    case 'crosswind':
      passed = state.phase === 'LANDED' && state.touchdownFpm <= 360;
      detail = `Storm crosswind touchdown ${state.touchdownFpm} fpm`;
      break;
    default:
      detail = `${wpDone}/${wpTotal} waypoints`;
  }
  return { passed, detail };
}
