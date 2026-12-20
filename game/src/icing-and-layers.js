// Atmospheric temperature layers, structural wing icing physics, pneumatic de-ice boot cycles,
// and real-time escape dilemma solver (Descend to Warm Air vs Climb Through Tops vs Divert).

export const WEATHER_FRONTS = [
  {
    id: 'inversion',
    name: 'Warm-Front Inversion',
    short: 'WARM ALOFT',
    summary: 'Freezing cloud shelf trapped over cold fjord; +3°C melting layer sits above 2,850 ft.',
    icingBaseFt: 1150,
    icingTopFt: 2650,
    warmLowMaxFt: 850,
    warmAloftMinFt: 2850,
    surfaceTempC: 1.8,
    icingPeakTempC: -5.5,
    aloftTempC: 3.4,
    moisturePeak: 0.92,
    accretionMult: 1.05,
    windKt: 14,
    windDirDeg: 245,
    gustKt: 4,
    turbulencePeak: 0.45,
    visibilityM: 7200,
    skyTopHex: '#182b47',
    skyMidHex: '#4f6d8a',
    skyHorizonHex: '#e2a36b',
    fogHex: '#7d92a8',
    sunColorHex: '#ffd29d',
    sunElevDeg: 14,
    sunAzimDeg: 58,
    snowDensity: 0.45,
    auroraStrength: 0.0,
    darkFactor: 0.15,
  },
  {
    id: 'drizzle',
    name: 'Freezing Drizzle',
    short: 'FAST ACCRETION',
    summary: 'Supercooled coastal drizzle from 550 to 2,350 ft; rapid rime build, warm valley melt near sea.',
    icingBaseFt: 550,
    icingTopFt: 2350,
    warmLowMaxFt: 420,
    warmAloftMinFt: 9999,
    surfaceTempC: 2.4,
    icingPeakTempC: -3.2,
    aloftTempC: -9.0,
    moisturePeak: 1.0,
    accretionMult: 1.38,
    windKt: 18,
    windDirDeg: 290,
    gustKt: 6,
    turbulencePeak: 0.55,
    visibilityM: 4800,
    skyTopHex: '#202d3b',
    skyMidHex: '#526273',
    skyHorizonHex: '#8d9ba8',
    fogHex: '#6c7c8c',
    sunColorHex: '#c9d7e6',
    sunElevDeg: 22,
    sunAzimDeg: 120,
    snowDensity: 0.8,
    auroraStrength: 0.0,
    darkFactor: 0.3,
  },
  {
    id: 'coldsnap',
    name: 'Cold Snap Clear',
    short: 'AURORA FROST',
    summary: 'Sub-zero arctic twilight with aurora overhead; thin dense coastal cloud shelf 1,250–2,050 ft.',
    icingBaseFt: 1250,
    icingTopFt: 2050,
    warmLowMaxFt: 220,
    warmAloftMinFt: 9999,
    surfaceTempC: -1.5,
    icingPeakTempC: -7.8,
    aloftTempC: -14.0,
    moisturePeak: 0.78,
    accretionMult: 0.85,
    windKt: 10,
    windDirDeg: 35,
    gustKt: 3,
    turbulencePeak: 0.28,
    visibilityM: 11000,
    skyTopHex: '#071326',
    skyMidHex: '#183659',
    skyHorizonHex: '#5a8ab0',
    fogHex: '#274766',
    sunColorHex: '#a8d8ff',
    sunElevDeg: 8,
    sunAzimDeg: 315,
    snowDensity: 0.25,
    auroraStrength: 0.92,
    darkFactor: 0.52,
  },
  {
    id: 'storm',
    name: 'Storm Relief Front',
    short: 'CROSSWIND GALE',
    summary: 'Heavy storm squalls, 28 kt crosswind shear, severe cloud turbulence 850–2,750 ft, warm sea layer.',
    icingBaseFt: 850,
    icingTopFt: 2750,
    warmLowMaxFt: 650,
    warmAloftMinFt: 9999,
    surfaceTempC: 2.1,
    icingPeakTempC: -6.0,
    aloftTempC: -12.5,
    moisturePeak: 0.98,
    accretionMult: 1.24,
    windKt: 28,
    windDirDeg: 215,
    gustKt: 11,
    turbulencePeak: 0.92,
    visibilityM: 4200,
    skyTopHex: '#0d1626',
    skyMidHex: '#2c3d54',
    skyHorizonHex: '#6c7c8e',
    fogHex: '#3c4d61',
    sunColorHex: '#d6dce6',
    sunElevDeg: 11,
    sunAzimDeg: 210,
    snowDensity: 1.0,
    auroraStrength: 0.15,
    darkFactor: 0.48,
  },
];

export function getWeatherFront(frontId) {
  return WEATHER_FRONTS.find((f) => f.id === frontId) || WEATHER_FRONTS[0];
}

export function sampleAtmosphereLayer(altFt, front, worldX = 0, worldZ = 0, timeSec = 0) {
  const f = typeof front === 'string' ? getWeatherFront(front) : front;
  // Subtle spatial cloud-top undulation across the fjord (+/- 110 ft)
  const wave = Math.sin(worldX * 0.00045 + worldZ * 0.00032) * 85 + Math.cos(worldZ * 0.0006) * 35;
  const base = f.icingBaseFt + wave;
  const top = f.icingTopFt + wave;
  const mid = (base + top) * 0.5;
  const halfSpan = Math.max(200, (top - base) * 0.5);

  // Piecewise vertical temperature profile aligned with warmLowMaxFt & warmAloftMinFt
  let tempC;
  const warmTop = Math.min(base - 80, f.warmLowMaxFt);
  if (f.surfaceTempC >= 0.4 && altFt <= warmTop) {
    const t = Math.max(0, Math.min(1, altFt / Math.max(1, warmTop)));
    tempC = f.surfaceTempC + (0.6 - f.surfaceTempC) * t;
  } else if (altFt <= base) {
    const startAlt = f.surfaceTempC >= 0.4 ? warmTop : 0;
    const startTemp = f.surfaceTempC >= 0.4 ? 0.6 : f.surfaceTempC;
    const t = Math.max(0, Math.min(1, (altFt - startAlt) / Math.max(1, base - startAlt)));
    tempC = startTemp + (f.icingPeakTempC * 0.45 - startTemp) * t;
  } else if (altFt <= top) {
    const u = (altFt - base) / Math.max(1, top - base);
    const belly = Math.sin(u * Math.PI);
    const edgeStart = f.icingPeakTempC * 0.45;
    const edgeEnd = f.warmAloftMinFt < 5000 ? 0.5 : f.icingPeakTempC * 0.85;
    tempC = edgeStart + (edgeEnd - edgeStart) * u + (f.icingPeakTempC - edgeStart) * 0.55 * belly;
  } else {
    const above = (altFt - top) / 1400;
    if (f.warmAloftMinFt < 5000) {
      const invRise = Math.min(1, (altFt - top) / Math.max(120, f.warmAloftMinFt - top));
      const highCool = Math.max(0, (altFt - 4400) / 1000) * 1.9;
      tempC = 0.5 + (f.aloftTempC - 0.5) * invRise - highCool;
    } else {
      tempC = f.icingPeakTempC * 0.85 + (f.aloftTempC - f.icingPeakTempC * 0.85) * Math.min(1, above);
    }
  }

  // Visible liquid water content concentrated inside cloud band
  const distFromMid = Math.abs(altFt - mid);
  let moisture = 0.04;
  if (distFromMid < halfSpan * 1.18) {
    const n = 1 - distFromMid / (halfSpan * 1.18);
    moisture = Math.min(1, f.moisturePeak * Math.pow(n, 0.55));
  } else if (f.id === 'drizzle' && altFt < base) {
    moisture = 0.48;
  }

  // Classify layer for HUD strip and Ice Patrol reporting
  let layer = 'CLEAR';
  if (tempC >= 0.4) {
    layer = 'WARM';
  } else if (tempC <= 0.2 && tempC >= -12.5 && moisture >= 0.28) {
    layer = 'ICING';
  }

  // Real rime accretion peak near -4C in high visible moisture (builds urgency over 15-35s in cloud)
  let accretionRate = 0;
  let meltRate = 0;
  if (layer === 'ICING') {
    const tempEfficiency = Math.exp(-Math.pow((tempC + 4.5) / 5.2, 2));
    accretionRate = 0.024 * f.accretionMult * moisture * (0.45 + 0.55 * tempEfficiency);
  } else if (tempC > 0.3) {
    // Warm air melts rime briskly enough to reward descending or climbing into an inversion
    meltRate = 0.028 * Math.min(2.4, 0.55 + (tempC - 0.2) * 0.45);
  } else if (layer === 'CLEAR') {
    // Dry cold clear air stops build and sublimates very slowly
    meltRate = 0.0022;
  }

  // Wind & gusts strengthen with altitude and in storm fronts
  const altWindFactor = 1 + Math.min(0.6, altFt / 4500);
  const gustWave = Math.sin(timeSec * 0.73 + worldX * 0.001) * 0.6 + Math.sin(timeSec * 1.91) * 0.4;
  const windKt = Math.max(0, f.windKt * altWindFactor + f.gustKt * gustWave);
  const windRad = ((f.windDirDeg + 180) * Math.PI) / 180; // direction wind blows toward
  const windMs = windKt * 0.51444;
  const windX = Math.sin(windRad) * windMs;
  const windZ = -Math.cos(windRad) * windMs;

  const inCloud = moisture > 0.32;
  const turbulence = f.turbulencePeak * (inCloud ? 1.0 : 0.28) * (0.75 + 0.25 * Math.abs(gustWave));

  return {
    altFt,
    tempC,
    moisture,
    layer,
    inCloud,
    accretionRate,
    meltRate,
    turbulence,
    windKt,
    windDirDeg: f.windDirDeg,
    windX,
    windZ,
    cloudBaseFt: base,
    cloudTopFt: top,
    warmAloftFt: f.warmAloftMinFt < 5000 ? f.warmAloftMinFt : null,
  };
}

export function getIcingAerodynamicEffects(iceLoad, baseStallKt, weightRatio = 1, gLoad = 1) {
  const clampedIce = Math.max(0, Math.min(1, iceLoad));
  const weightFactor = Math.sqrt(Math.max(0.75, weightRatio));
  const loadFactor = Math.sqrt(Math.max(1.0, Math.min(3.5, gLoad)));
  const cleanStallKt = baseStallKt * weightFactor;
  const stallSpeedKt = cleanStallKt * loadFactor * (1 + 0.56 * clampedIce);
  const levelStallKt = cleanStallKt * (1 + 0.56 * clampedIce);
  return {
    iceLoad: clampedIce,
    cleanStallKt,
    levelStallKt,
    stallSpeedKt,
    dragMultiplier: 1 + 1.05 * clampedIce,
    liftMultiplier: 1 - 0.36 * clampedIce,
    controlAuthority: 1 - 0.46 * clampedIce,
    asymmetricRollTorque: clampedIce > 0.18 ? (clampedIce - 0.18) * 0.24 : 0,
  };
}

export function triggerDeiceCycle(state, airframe) {
  if (state.bootActiveTimer > 0) {
    return { activated: false, reason: 'BOOTS CYCLING', shedAmount: 0 };
  }
  if (state.deiceCyclesLeft <= 0 || state.deiceFluidL <= 0.1) {
    return { activated: false, reason: 'DE-ICE DEPLETED', shedAmount: 0 };
  }

  state.deiceCyclesLeft = Math.max(0, state.deiceCyclesLeft - 1);
  const fluidCost = airframe.deiceType === 'alcohol' ? 4.5 : 2.0;
  state.deiceFluidL = Math.max(0, state.deiceFluidL - fluidCost);
  state.bootActiveTimer = 5.4; // Pneumatic boot inflation ~5.4 s
  state.bootsUsedCount = (state.bootsUsedCount || 0) + 1;

  // Boot health degrades slightly each cycle; timing matters (too early wastes, too late bridges)
  const healthFactor = 0.45 + 0.55 * (state.bootHealthPct / 100);
  let timingQuality = 'OPTIMAL SHED';
  let shedFraction = 0.68;
  if (state.iceLoad < 0.16) {
    timingQuality = 'EARLY CYCLE · LOW YIELD';
    shedFraction = 0.35;
  } else if (state.iceLoad > 0.78) {
    timingQuality = 'ICE BRIDGING · PARTIAL SHED';
    shedFraction = 0.38;
  } else if (state.iceLoad > 0.58) {
    timingQuality = 'HEAVY CRACK · RESIDUAL REMAINS';
    shedFraction = 0.56;
  }

  // Residual rime always remains — boots buy time, never immunity
  const residualFloor = 0.08 + (1 - healthFactor) * 0.09;
  const removable = Math.max(0, state.iceLoad - residualFloor);
  const shedAmount = removable * shedFraction * healthFactor;

  state.pendingShedTotal = shedAmount;
  state.pendingShedRemaining = shedAmount;
  state.lastBootMessage = timingQuality;
  state.bootHealthPct = Math.max(25, state.bootHealthPct - (airframe.deiceType === 'boots' ? 4.5 : 2.5));
  state.shedBurstPending = Math.max(10, Math.round(shedAmount * 65));

  return { activated: true, reason: timingQuality, shedAmount };
}

export function stepWingIcing(state, atmo, airframe, dt) {
  // Record atmospheric layers crossed (used by Ice Patrol & debrief report)
  if (!state.layersCrossed) state.layersCrossed = { WARM: false, ICING: false, CLEAR: false };
  state.layersCrossed[atmo.layer] = true;

  // Active de-ice boot inflation cracks & sheds ice over the first 2.6 s of the cycle
  if (state.bootActiveTimer > 0) {
    state.bootActiveTimer = Math.max(0, state.bootActiveTimer - dt);
    if (state.pendingShedRemaining > 0 && state.bootActiveTimer > 2.4) {
      const rate = state.pendingShedTotal / 2.6;
      const chunk = Math.min(state.pendingShedRemaining, rate * dt);
      state.iceLoad = Math.max(0, state.iceLoad - chunk);
      state.pendingShedRemaining -= chunk;
    }
  }

  // Accretion vs melting (only accretes noticeably above 35 kt airflow)
  const airspeedFactor = Math.max(0.25, Math.min(1.45, state.airspeedKt / 95));
  const antiIceReduction = state.bootActiveTimer > 0 ? 0.25 : 1.0;
  if (atmo.accretionRate > 0 && !state.onGround) {
    state.iceLoad = Math.min(1.0, state.iceLoad + atmo.accretionRate * airspeedFactor * antiIceReduction * dt);
    state.timeInIcingSec = (state.timeInIcingSec || 0) + dt;
  } else if (atmo.meltRate > 0) {
    state.iceLoad = Math.max(0, state.iceLoad - atmo.meltRate * dt);
  }

  // Windshield frost tracks ice load + cold OAT, clears in warm air or with boot cycle
  const targetFrost =
    atmo.tempC > 1.0
      ? Math.max(0, state.iceLoad * 0.4)
      : Math.min(1, state.iceLoad * 1.15 + (atmo.inCloud ? 0.14 : 0));
  const frostRate = targetFrost > state.windshieldFrost ? 0.18 : 0.25;
  state.windshieldFrost += (targetFrost - state.windshieldFrost) * Math.min(1, dt * frostRate * 2.5);

  state.peakIceLoad = Math.max(state.peakIceLoad || 0, state.iceLoad);
  state.oatC = atmo.tempC;
  state.currentLayer = atmo.layer;
}

export function computeIcingDilemma(state, sortie, strips, terrainHeightFn, atmo) {
  const front = sortie.front;
  const airframe = sortie.airframe;
  const altFt = state.altFt;
  const speedKt = Math.max(40, state.airspeedKt);
  const weightRatio = state.grossWeightKg / airframe.maxGrossKg;
  const aero = getIcingAerodynamicEffects(state.iceLoad, airframe.stallKt, weightRatio, 1.0);
  const stallMarginKt = speedKt - aero.levelStallKt;
  const fuelBurnKgPerMin = Math.max(0.6, airframe.fuelBurnKgMin * (0.65 + 0.55 * state.throttle) * aero.dragMultiplier);

  // Sample terrain under aircraft + 900m ahead along heading to get true clearance
  const hdgRad = (state.headingDeg * Math.PI) / 180;
  const groundHereFt = terrainHeightFn(state.x, state.z) * 3.28084;
  const groundAheadFt = terrainHeightFn(state.x + Math.sin(hdgRad) * 950, state.z - Math.cos(hdgRad) * 950) * 3.28084;
  const maxGroundFt = Math.max(groundHereFt, groundAheadFt);

  // Option 1: DESCEND TO WARM AIR
  const hasWarmBelow = front.surfaceTempC >= 0.4;
  const descTargetFt = hasWarmBelow ? Math.max(350, front.warmLowMaxFt - 80) : Math.max(450, front.icingBaseFt - 280);
  const descTerrainClrFt = Math.round(descTargetFt - maxGroundFt);
  const descDeltaFt = Math.max(0, altFt - descTargetFt);
  const descMinutes = descDeltaFt / 700;
  const descFuelKg = Math.round(descMinutes * fuelBurnKgPerMin * 0.72);
  const descRisk =
    !hasWarmBelow
      ? 'COLD POOL BELOW · NO MELT'
      : descTerrainClrFt < 260
        ? `TERRAIN RISK (${descTerrainClrFt} FT)`
        : `+${descTerrainClrFt} FT TERRAIN CLR`;

  // Option 2: CLIMB THROUGH THE TOPS
  const hasInversion = front.warmAloftMinFt < 5000;
  const climbTargetFt = hasInversion ? front.warmAloftMinFt + 150 : front.icingTopFt + 280;
  const climbDeltaFt = Math.max(0, climbTargetFt - altFt);
  const netClimbFpm = Math.round(
    airframe.climbFpm * (1 - 0.52 * state.iceLoad) * (1.08 - 0.22 * weightRatio) - 70
  );
  const climbMinutes = netClimbFpm > 60 ? climbDeltaFt / netClimbFpm : 99;
  const climbFuelKg = netClimbFpm > 60 ? Math.round(climbMinutes * fuelBurnKgPerMin * 1.28) : 99;
  const climbViable = netClimbFpm >= 140 && stallMarginKt >= 6 && climbFuelKg < state.fuelKg * 0.75;
  const climbTag = hasInversion ? `WARM +${front.aloftTempC.toFixed(0)}°C ALOFT` : 'CLEAR DRY TOPS';

  // Option 3: DIVERT TO NEAREST STRIP
  let bestStrip = strips[0];
  let bestDistM = Infinity;
  for (const s of strips) {
    const dx = s.x - state.x;
    const dz = s.z - state.z;
    const d = Math.hypot(dx, dz);
    const compatible = isSurfaceCompatible(airframe, s.surface);
    const scoreDist = compatible ? d : d + 4200;
    if (scoreDist < bestDistM) {
      bestDistM = scoreDist;
      bestStrip = s;
    }
  }
  const actualDistM = Math.hypot(bestStrip.x - state.x, bestStrip.z - state.z);
  const distNm = actualDistM / 1852;
  const divertMin = (distNm / Math.max(55, speedKt)) * 60;
  const divertFuelLeftKg = Math.round(state.fuelKg - divertMin * fuelBurnKgPerMin);
  const divertBearing = ((Math.atan2(bestStrip.x - state.x, -(bestStrip.z - state.z)) * 180) / Math.PI + 360) % 360;
  const isDestStrip = bestStrip.id === sortie.destStrip.id;

  const active = state.iceLoad >= 0.24 || state.dilemmaPinned;
  return {
    active,
    severity: state.iceLoad >= 0.58 ? 'SEVERE' : state.iceLoad >= 0.34 ? 'MODERATE' : 'LIGHT',
    icePct: Math.round(state.iceLoad * 100),
    stallMarginKt: Math.round(stallMarginKt),
    selectedKey: state.dilemmaChoice || 0,
    options: [
      {
        key: 1,
        code: 'DESCEND',
        title: hasWarmBelow ? 'DESCEND TO WARM AIR' : 'DESCEND BELOW CLOUD',
        targetAltFt: Math.round(descTargetFt),
        metricPrimary: `${Math.round(descTargetFt)} FT · ${descRisk}`,
        metricSecondary: `-${descFuelKg} KG FUEL · ${hasWarmBelow ? `MELTS +${front.surfaceTempC.toFixed(1)}°C` : 'STOPS BUILD ONLY'}`,
        caution: !hasWarmBelow || descTerrainClrFt < 260,
        targetX: sortie.destStrip.x,
        targetZ: sortie.destStrip.z,
      },
      {
        key: 2,
        code: 'CLIMB',
        title: hasInversion ? 'CLIMB TO WARM INVERSION' : 'CLIMB THROUGH TOPS',
        targetAltFt: Math.round(climbTargetFt),
        metricPrimary: `${Math.round(climbTargetFt)} FT · ${netClimbFpm > 0 ? `+${netClimbFpm}` : netClimbFpm} FPM`,
        metricSecondary: `${stallMarginKt >= 0 ? '+' : ''}${Math.round(stallMarginKt)} KT STALL MGN · ${climbTag}`,
        caution: !climbViable,
        targetX: sortie.destStrip.x,
        targetZ: sortie.destStrip.z,
      },
      {
        key: 3,
        code: 'DIVERT',
        title: isDestStrip ? `PRESS DIRECT ${bestStrip.name}` : `DIVERT TO ${bestStrip.name}`,
        targetAltFt: Math.round(bestStrip.elevFt + 450),
        metricPrimary: `${distNm.toFixed(1)} NM · HDG ${String(Math.round(divertBearing)).padStart(3, '0')}° · ${divertFuelLeftKg >= 0 ? '+' : ''}${divertFuelLeftKg} KG`,
        metricSecondary: `${bestStrip.lengthM}M ${bestStrip.surface.toUpperCase()} · ${isDestStrip ? 'HOLD APPROACH' : 'ABORT JOB · SAVE PLANE'}`,
        caution: divertFuelLeftKg < 12 || !isSurfaceCompatible(airframe, bestStrip.surface),
        strip: bestStrip,
        targetX: bestStrip.x,
        targetZ: bestStrip.z,
      },
    ],
  };
}

export function isSurfaceCompatible(airframe, surface) {
  if (airframe.surfaces.includes(surface)) return true;
  return false;
}
