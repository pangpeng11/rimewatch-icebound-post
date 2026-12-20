// Atmospheric temperature layers, structural wing icing physics, pneumatic de-ice boot cycles,
// and real-time escape dilemma solver (Descend to Warm Air vs Climb Through Tops vs Divert).

const mkF = (id, name, short, summary, icingBaseFt, icingTopFt, warmLowMaxFt, warmAloftMinFt, surfaceTempC, icingPeakTempC, aloftTempC, moisturePeak, accretionMult, windKt, windDirDeg, gustKt, turbulencePeak, visibilityM, skyTopHex, skyMidHex, skyHorizonHex, fogHex, sunColorHex, sunElevDeg, sunAzimDeg, snowDensity, auroraStrength, darkFactor) =>
  ({ id, name, short, summary, icingBaseFt, icingTopFt, warmLowMaxFt, warmAloftMinFt, surfaceTempC, icingPeakTempC, aloftTempC, moisturePeak, accretionMult, windKt, windDirDeg, gustKt, turbulencePeak, visibilityM, skyTopHex, skyMidHex, skyHorizonHex, fogHex, sunColorHex, sunElevDeg, sunAzimDeg, snowDensity, auroraStrength, darkFactor });

export const WEATHER_FRONTS = [
  mkF('inversion', 'Warm-Front Inversion', 'WARM ALOFT', 'Freezing cloud shelf over fjord; +3°C melting layer sits above 2,850 ft.', 1150, 2650, 850, 2850, 1.8, -5.5, 3.4, 0.92, 1.05, 14, 245, 4, 0.45, 7600, '#183052', '#527599', '#eab074', '#8da4ba', '#ffd8a8', 15, 58, 0.42, 0, 0.12),
  mkF('drizzle', 'Freezing Drizzle', 'FAST ACCRETION', 'Supercooled coastal drizzle 550–2,350 ft; rapid rime build, warm melt near sea.', 550, 2350, 420, 9999, 2.4, -3.2, -9.0, 1.0, 1.38, 18, 290, 6, 0.55, 5200, '#243547', '#586c80', '#9aaab8', '#768899', '#d4e2f0', 22, 120, 0.78, 0, 0.26),
  mkF('coldsnap', 'Cold Snap Clear', 'AURORA FROST', 'Sub-zero arctic twilight with aurora overhead; thin dense shelf 1,250–2,050 ft.', 1250, 2050, 220, 9999, -1.5, -7.8, -14.0, 0.78, 0.85, 10, 35, 3, 0.28, 11500, '#0a1930', '#1f4169', '#6696bd', '#2f5375', '#b4e0ff', 9, 315, 0.24, 0.92, 0.44),
  mkF('storm', 'Storm Relief Front', 'CROSSWIND GALE', 'Heavy snow squalls, 28 kt crosswind shear, severe cloud turbulence 850–2,750 ft.', 850, 2750, 650, 9999, 2.1, -6.0, -12.5, 0.98, 1.24, 28, 215, 11, 0.92, 5200, '#122138', '#354b66', '#8294a8', '#4b5f75', '#dce4f0', 12, 210, 1.0, 0.18, 0.36),
];

export const getWeatherFront = (id) => WEATHER_FRONTS.find((f) => f.id === id) || WEATHER_FRONTS[0];
export const isSurfaceCompatible = (af, surface) => af.surfaces.includes(surface);
const cl = (v, a, b) => Math.max(a, Math.min(b, v));

export function sampleAtmosphereLayer(altFt, front, wx = 0, wz = 0, t = 0) {
  const f = typeof front === 'string' ? getWeatherFront(front) : front;
  const wv = Math.sin(wx * 0.00045 + wz * 0.00032) * 85 + Math.cos(wz * 0.0006) * 35;
  const base = f.icingBaseFt + wv, top = f.icingTopFt + wv, mid = (base + top) * 0.5, hs = Math.max(200, (top - base) * 0.5);
  const wTop = Math.min(base - 80, f.warmLowMaxFt);

  let tempC;
  if (f.surfaceTempC >= 0.4 && altFt <= wTop) tempC = f.surfaceTempC + (0.6 - f.surfaceTempC) * cl(altFt / Math.max(1, wTop), 0, 1);
  else if (altFt <= base) {
    const sA = f.surfaceTempC >= 0.4 ? wTop : 0, sT = f.surfaceTempC >= 0.4 ? 0.6 : f.surfaceTempC;
    tempC = sT + (f.icingPeakTempC * 0.45 - sT) * cl((altFt - sA) / Math.max(1, base - sA), 0, 1);
  } else if (altFt <= top) {
    const u = (altFt - base) / Math.max(1, top - base), e0 = f.icingPeakTempC * 0.45, e1 = f.warmAloftMinFt < 5000 ? 0.5 : f.icingPeakTempC * 0.85;
    tempC = e0 + (e1 - e0) * u + (f.icingPeakTempC - e0) * 0.55 * Math.sin(u * Math.PI);
  } else if (f.warmAloftMinFt < 5000) {
    tempC = 0.5 + (f.aloftTempC - 0.5) * Math.min(1, (altFt - top) / Math.max(120, f.warmAloftMinFt - top)) - Math.max(0, (altFt - 4400) / 1000) * 1.9;
  } else tempC = f.icingPeakTempC * 0.85 + (f.aloftTempC - f.icingPeakTempC * 0.85) * Math.min(1, (altFt - top) / 1400);

  const dm = Math.abs(altFt - mid);
  const moisture = dm < hs * 1.18 ? Math.min(1, f.moisturePeak * Math.pow(1 - dm / (hs * 1.18), 0.55)) : (f.id === 'drizzle' && altFt < base ? 0.48 : 0.04);
  const layer = tempC >= 0.4 ? 'WARM' : (tempC <= 0.2 && tempC >= -12.5 && moisture >= 0.28) ? 'ICING' : 'CLEAR';
  const accretionRate = layer === 'ICING' ? 0.024 * f.accretionMult * moisture * (0.45 + 0.55 * Math.exp(-Math.pow((tempC + 4.5) / 5.2, 2))) : 0;
  const meltRate = layer !== 'ICING' ? (tempC > 0.3 ? 0.028 * Math.min(2.4, 0.55 + (tempC - 0.2) * 0.45) : layer === 'CLEAR' ? 0.0022 : 0) : 0;

  const gust = Math.sin(t * 0.73 + wx * 0.001) * 0.6 + Math.sin(t * 1.91) * 0.4;
  const windKt = Math.max(0, f.windKt * (1 + Math.min(0.6, altFt / 4500)) + f.gustKt * gust);
  const wR = ((f.windDirDeg + 180) * Math.PI) / 180, wMs = windKt * 0.51444, inCloud = moisture > 0.32;
  return {
    altFt, tempC, moisture, layer, inCloud, accretionRate, meltRate,
    turbulence: f.turbulencePeak * (inCloud ? 1 : 0.28) * (0.75 + 0.25 * Math.abs(gust)),
    windKt, windDirDeg: f.windDirDeg, windX: Math.sin(wR) * wMs, windZ: -Math.cos(wR) * wMs,
    cloudBaseFt: base, cloudTopFt: top, warmAloftFt: f.warmAloftMinFt < 5000 ? f.warmAloftMinFt : null,
  };
}

export function getIcingAerodynamicEffects(iceLoad, baseStallKt, weightRatio = 1, gLoad = 1) {
  const ice = cl(iceLoad, 0, 1), cleanStallKt = baseStallKt * Math.sqrt(Math.max(0.75, weightRatio)), levelStallKt = cleanStallKt * (1 + 0.56 * ice);
  return {
    iceLoad: ice, cleanStallKt, levelStallKt, stallSpeedKt: levelStallKt * Math.sqrt(cl(gLoad, 1, 3.5)),
    dragMultiplier: 1 + 1.05 * ice, liftMultiplier: 1 - 0.36 * ice, controlAuthority: 1 - 0.46 * ice,
    asymmetricRollTorque: ice > 0.18 ? (ice - 0.18) * 0.24 : 0,
  };
}

export function triggerDeiceCycle(st, af) {
  if (st.bootActiveTimer > 0) return { activated: false, reason: 'BOOTS CYCLING', shedAmount: 0 };
  if (st.deiceCyclesLeft <= 0 || st.deiceFluidL <= 0.1) return { activated: false, reason: 'DE-ICE DEPLETED', shedAmount: 0 };
  st.deiceCyclesLeft = Math.max(0, st.deiceCyclesLeft - 1);
  st.deiceFluidL = Math.max(0, st.deiceFluidL - (af.deiceType === 'alcohol' ? 4.5 : 2.0));
  st.bootActiveTimer = 5.4; st.bootsUsedCount = (st.bootsUsedCount || 0) + 1;
  const h = 0.45 + 0.55 * (st.bootHealthPct / 100);
  const [reason, frac] = st.iceLoad < 0.16 ? ['EARLY CYCLE · LOW YIELD', 0.35] : st.iceLoad > 0.78 ? ['ICE BRIDGING · PARTIAL SHED', 0.38] : st.iceLoad > 0.58 ? ['HEAVY CRACK · RESIDUAL REMAINS', 0.56] : ['OPTIMAL SHED', 0.68];
  const shed = Math.max(0, st.iceLoad - (0.08 + (1 - h) * 0.09)) * frac * h;
  st.pendingShedTotal = st.pendingShedRemaining = shed; st.lastBootMessage = reason;
  st.bootHealthPct = Math.max(25, st.bootHealthPct - (af.deiceType === 'boots' ? 4.5 : 2.5));
  st.shedBurstPending = Math.max(12, Math.round(shed * 68));
  return { activated: true, reason, shedAmount: shed };
}

export function stepWingIcing(st, atmo, _af, dt) {
  if (!st.layersCrossed) st.layersCrossed = { WARM: false, ICING: false, CLEAR: false };
  st.layersCrossed[atmo.layer] = true;
  if (st.bootActiveTimer > 0) {
    st.bootActiveTimer = Math.max(0, st.bootActiveTimer - dt);
    if (st.pendingShedRemaining > 0 && st.bootActiveTimer > 2.4) {
      const ch = Math.min(st.pendingShedRemaining, (st.pendingShedTotal / 2.6) * dt);
      st.iceLoad = Math.max(0, st.iceLoad - ch); st.pendingShedRemaining -= ch;
    }
  }
  if (atmo.accretionRate > 0 && !st.onGround) {
    st.iceLoad = Math.min(1, st.iceLoad + atmo.accretionRate * cl(st.airspeedKt / 95, 0.25, 1.45) * (st.bootActiveTimer > 0 ? 0.25 : 1) * dt);
    st.timeInIcingSec = (st.timeInIcingSec || 0) + dt;
  } else if (atmo.meltRate > 0) st.iceLoad = Math.max(0, st.iceLoad - atmo.meltRate * dt);
  const tf = atmo.tempC > 1 ? Math.max(0, st.iceLoad * 0.4) : Math.min(1, st.iceLoad * 1.15 + (atmo.inCloud ? 0.14 : 0));
  st.windshieldFrost += (tf - st.windshieldFrost) * Math.min(1, dt * (tf > st.windshieldFrost ? 0.45 : 0.62));
  st.peakIceLoad = Math.max(st.peakIceLoad || 0, st.iceLoad); st.oatC = atmo.tempC; st.currentLayer = atmo.layer;
}

export function computeIcingDilemma(st, sortie, strips, terrainFn) {
  const f = sortie.front, af = sortie.airframe, spd = Math.max(40, st.airspeedKt), wR = st.grossWeightKg / af.maxGrossKg;
  const aero = getIcingAerodynamicEffects(st.iceLoad, af.stallKt, wR, 1), mgn = spd - aero.levelStallKt;
  const burn = Math.max(0.6, af.fuelBurnKgMin * (0.65 + 0.55 * st.throttle) * aero.dragMultiplier), hR = (st.headingDeg * Math.PI) / 180;
  const maxG = Math.max(terrainFn(st.x, st.z), terrainFn(st.x + Math.sin(hR) * 950, st.z - Math.cos(hR) * 950)) * 3.28084;

  const wB = f.surfaceTempC >= 0.4, dFt = Math.round(wB ? Math.max(350, f.warmLowMaxFt - 80) : Math.max(450, f.icingBaseFt - 280));
  const clr = Math.round(dFt - maxG), dFl = Math.round((Math.max(0, st.altFt - dFt) / 700) * burn * 0.72);
  const dRisk = !wB ? 'COLD POOL · NO MELT' : clr < 260 ? `TERRAIN RISK (${clr} FT)` : `+${clr} FT TERRAIN CLR`;

  const inv = f.warmAloftMinFt < 5000, cFt = Math.round(inv ? f.warmAloftMinFt + 150 : f.icingTopFt + 280);
  const nCl = Math.round(af.climbFpm * (1 - 0.52 * st.iceLoad) * (1.08 - 0.22 * wR) - 70);
  const cOk = nCl >= 140 && mgn >= 6 && (Math.max(0, cFt - st.altFt) / nCl) * burn * 1.28 < st.fuelKg * 0.75;

  let alt = strips[0], best = Infinity;
  for (const s of strips) {
    if (s.id === sortie.destStrip.id && strips.length > 1) continue;
    const sc = Math.hypot(s.x - st.x, s.z - st.z) + (isSurfaceCompatible(af, s.surface) ? 0 : 4800);
    if (sc < best) { best = sc; alt = s; }
  }
  const nm = Math.hypot(alt.x - st.x, alt.z - st.z) / 1852, fL = Math.round(st.fuelKg - ((nm / Math.max(55, spd)) * 60) * burn);
  const brg = ((Math.atan2(alt.x - st.x, -(alt.z - st.z)) * 180) / Math.PI + 360) % 360;

  return {
    active: st.iceLoad >= 0.24 || st.dilemmaPinned, severity: st.iceLoad >= 0.58 ? 'SEVERE' : st.iceLoad >= 0.34 ? 'MODERATE' : 'LIGHT',
    icePct: Math.round(st.iceLoad * 100), stallMarginKt: Math.round(mgn), selectedKey: st.dilemmaChoice || 0,
    options: [
      { key: 1, code: 'DESCEND', title: wB ? 'DESCEND TO WARM AIR' : 'DESCEND BELOW CLOUD', targetAltFt: dFt, metricPrimary: `${dFt} FT · ${dRisk}`, metricSecondary: `-${dFl} KG FUEL · ${wB ? `MELTS +${f.surfaceTempC.toFixed(1)}°C` : 'STOPS BUILD ONLY'}`, caution: !wB || clr < 260, targetX: sortie.destStrip.x, targetZ: sortie.destStrip.z },
      { key: 2, code: 'CLIMB', title: inv ? 'CLIMB TO WARM INVERSION' : 'CLIMB THROUGH TOPS', targetAltFt: cFt, metricPrimary: `${cFt} FT · ${nCl > 0 ? `+${nCl}` : nCl} FPM`, metricSecondary: `${mgn >= 0 ? '+' : ''}${Math.round(mgn)} KT MGN · ${inv ? `WARM +${f.aloftTempC.toFixed(0)}°C ALOFT` : 'CLEAR TOPS'}`, caution: !cOk, targetX: sortie.destStrip.x, targetZ: sortie.destStrip.z },
      { key: 3, code: 'DIVERT', title: `DIVERT TO ${alt.name.toUpperCase()}`, targetAltFt: Math.round(alt.elevFt + 450), metricPrimary: `${nm.toFixed(1)} NM · HDG ${String(Math.round(brg)).padStart(3, '0')}° · ${fL >= 0 ? '+' : ''}${fL} KG`, metricSecondary: `${alt.lengthM}M ${alt.surface.toUpperCase()} · ABORT ${sortie.job.name.toUpperCase()}`, caution: fL < 12 || !isSurfaceCompatible(af, alt.surface), strip: alt, targetX: alt.x, targetZ: alt.z },
    ],
  };
}
