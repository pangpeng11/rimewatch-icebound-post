// Atmospheric temperature layers, structural wing icing, de-ice boots, asymmetric wear trim & escape dilemma solver.

export function sampleAtmosphereLayer(altFt, front, wx = 0, wz = 0, t = 0) {
  const f = typeof front === 'string' ? getWeatherFront(front) : front;
  const wv = sin(wx*4.5e-4+wz*3.2e-4)*85 + cos(wz*6e-4)*35;
  const base = f.icingBaseFt+wv, top = f.icingTopFt+wv, mid = (base+top)/2, hs = max(200,(top-base)/2), wTop = min(base-80,f.warmLowMaxFt);
  let tempC;
  if (f.surfaceTempC>=.4 && altFt<=wTop) tempC = f.surfaceTempC + (.6-f.surfaceTempC)*cl(altFt/max(1,wTop),0,1);
  else if (altFt<=base) { const sA=f.surfaceTempC>=.4?wTop:0, sT=f.surfaceTempC>=.4?.6:f.surfaceTempC; tempC = sT + (f.icingPeakTempC*.45-sT)*cl((altFt-sA)/max(1,base-sA),0,1); }
  else if (altFt<=top) { const u=(altFt-base)/max(1,top-base), e0=f.icingPeakTempC*.45, e1=f.warmAloftMinFt<5e3?.5:f.icingPeakTempC*.85; tempC = e0+(e1-e0)*u+(f.icingPeakTempC-e0)*.55*sin(u*PI); }
  else if (f.warmAloftMinFt<5e3) tempC = .5+(f.aloftTempC-.5)*min(1,(altFt-top)/max(120,f.warmAloftMinFt-top))-max(0,(altFt-4400)/1e3)*1.9;
  else tempC = f.icingPeakTempC*.85+(f.aloftTempC-f.icingPeakTempC*.85)*min(1,(altFt-top)/1400);

  const dm = abs(altFt-mid), moisture = dm<hs*1.18 ? min(1,f.moisturePeak*pow(1-dm/(hs*1.18),.55)) : (f.id==='drizzle'&&altFt<base?.48:.04);
  const layer = tempC>=.4?'WARM':(tempC<=.2&&tempC>=-12.5&&moisture>=.28)?'ICING':'CLEAR';
  const accretionRate = layer==='ICING' ? .019*f.accretionMult*moisture*(.45+.55*Math.exp(-pow((tempC+4.5)/5.2,2))) : 0;
  const meltRate = layer!=='ICING' ? (tempC>.3?.028*min(2.4,.55+(tempC-.2)*.45):layer==='CLEAR'?.0022:0) : 0;
  const gust = sin(t*.73+wx*1e-3)*.6 + sin(t*1.91)*.4, windKt = max(0, f.windKt*(1+min(.6,altFt/4500))+f.gustKt*gust);
  const wR = ((f.windDirDeg+180)*PI)/180, wMs = windKt*.51444, inCloud = moisture>.32;
  return { altFt, tempC, moisture, layer, inCloud, accretionRate, meltRate, turbulence: f.turbulencePeak*(inCloud?1:.28)*(.75+.25*abs(gust)), windKt, windDirDeg: f.windDirDeg, windX: sin(wR)*wMs, windZ: -cos(wR)*wMs, cloudBaseFt: base, cloudTopFt: top, warmAloftFt: f.warmAloftMinFt<5e3?f.warmAloftMinFt:null };
}

export function stepWingIcing(st, atmo, _af, dt) {
  (st.layersCrossed ||= { WARM: false, ICING: false, CLEAR: false })[atmo.layer] = true;
  if (st.bootActiveTimer > 0) {
    st.bootActiveTimer = max(0, st.bootActiveTimer - dt);
    if (st.pendingShedRemaining > 0 && st.bootActiveTimer > 2.4) { const ch = min(st.pendingShedRemaining,(st.pendingShedTotal/2.6)*dt); st.iceLoad = max(0, st.iceLoad-ch); st.pendingShedRemaining -= ch; }
  }
  if (atmo.accretionRate > 0 && !st.onGround) { st.iceLoad = min(1, st.iceLoad + atmo.accretionRate*cl(st.airspeedKt/95,.25,1.45)*(st.bootActiveTimer>0?.25:1)*dt); st.timeInIcingSec = (st.timeInIcingSec||0)+dt; }
  else if (atmo.meltRate > 0) st.iceLoad = max(0, st.iceLoad - atmo.meltRate*dt);
  const worn = max(0, (82-(st.bootHealthPct??100))/50);
  st.asymIceBias = st.iceLoad>.14 ? cl(worn*st.iceLoad*1.15,0,.55) : 0; st.asymRollTrimDeg = rnd(st.asymIceBias*14);
  const tf = atmo.tempC>1 ? max(0,st.iceLoad*.4) : min(1,st.iceLoad*1.15+(atmo.inCloud?.14:0));
  st.windshieldFrost += (tf-st.windshieldFrost)*min(1,dt*(tf>st.windshieldFrost?.45:.62));
  st.peakIceLoad = max(st.peakIceLoad||0, st.iceLoad); st.oatC = atmo.tempC; st.currentLayer = atmo.layer;
}

export function triggerDeiceCycle(st, af) {
  if (st.bootActiveTimer > 0) return { activated: false, reason: 'BOOTS CYCLING', shedAmount: 0 };
  if (st.deiceCyclesLeft <= 0 || st.deiceFluidL <= .1) return { activated: false, reason: 'DE-ICE DEPLETED', shedAmount: 0 };
  st.deiceCyclesLeft--; st.deiceFluidL = max(0, st.deiceFluidL - (af.deiceType==='alcohol'?4.5:2));
  st.bootActiveTimer = 5.4; st.bootsUsedCount = (st.bootsUsedCount||0) + 1;
  const h = .45 + .55*(st.bootHealthPct/100);
  const [reason, frac] = st.iceLoad<.16?['EARLY CYCLE · LOW YIELD',.35]:st.iceLoad>.78?['ICE BRIDGING · PARTIAL SHED',.38]:st.iceLoad>.58?['HEAVY CRACK · RESIDUAL REMAINS',.56]:['OPTIMAL SHED',.68];
  const shed = max(0, st.iceLoad-(.08+(1-h)*.09))*frac*h;
  st.pendingShedTotal = st.pendingShedRemaining = shed; st.lastBootMessage = reason;
  st.bootHealthPct = max(25, st.bootHealthPct-(af.deiceType==='boots'?4.5:2.5)); st.shedBurstPending = max(14, rnd(shed*72));
  return { activated: true, reason, shedAmount: shed };
}

export function computeIcingDilemma(st, sortie, strips, terrainFn, atmo) {
  const f = sortie.front, af = sortie.airframe, spd = max(40,st.airspeedKt), wR = st.grossWeightKg/af.maxGrossKg;
  const aero = getIcingAerodynamicEffects(st.iceLoad, af.stallKt, wR, 1);
  const mgn = rnd(st.stallMarginKt ?? (spd-aero.levelStallKt)), burn = max(.6, af.fuelBurnKgMin*(.65+.55*st.throttle)*aero.dragMultiplier);
  const hR = (st.headingDeg*PI)/180, maxG = max(terrainFn(st.x,st.z), terrainFn(st.x+sin(hR)*950, st.z-cos(hR)*950))*3.28084;
  const wB = f.surfaceTempC>=.4, dFt = rnd(wB?max(380,f.warmLowMaxFt-90):max(450,f.icingBaseFt-280));
  const clr = rnd(dFt-maxG), dFl = max(5, rnd((max(250,st.altFt-dFt)/420)*burn*1.18)), gustLow = rnd(f.windKt+f.gustKt+4);
  const dRisk = !wB?'COLD POOL · NO MELT':clr<120?'TERRAIN BLOCKED':clr<420?`TIGHT +${clr} FT`:`+${clr} FT CLR`;
  const inv = f.warmAloftMinFt<5e3, cFt = rnd(inv?f.warmAloftMinFt+100:f.icingTopFt+280);
  const nCl = rnd(af.climbFpm*(1-.62*st.iceLoad)*(1.06-.24*wR)-85), secInIce = cl(rnd((max(180,f.icingTopFt-st.altFt)/max(140,nCl))*60),14,240);
  const alts = strips.filter((s)=>s.id!==sortie.destStrip.id).map((s)=>{
    const nm = Math.hypot(s.x-st.x,s.z-st.z)/1852, brg = ((Math.atan2(s.x-st.x,-(s.z-st.z))*180)/PI+360)%360;
    const fuelMarginKg = rnd(st.fuelKg-((nm/max(55,spd))*60+2.5)*burn), compat = isSurfaceCompatible(af,s.surface);
    return { strip: s, nm, brg, fuelMarginKg, compat, score: nm+(compat?0:2.8) };
  }).sort((a,b)=>a.score-b.score);
  const alt = alts[0] || { strip: strips[0], nm: 2.5, brg: 90, fuelMarginKg: 14, compat: true };
  const destNm = Math.hypot(sortie.destStrip.x-st.x, sortie.destStrip.z-st.z)/1852;
  const bingoFuelKg = max(14, rnd(((destNm/max(55,spd))*60+6)*burn)), urgencySec = cl(rnd(max(2,mgn)/max(.32,af.stallKt*.56*(atmo?.accretionRate||.02))),6,35);
  return {
    active: st.iceLoad>=.24 || st.dilemmaPinned, severity: st.iceLoad>=.52?'SEVERE':st.iceLoad>=.34?'MODERATE':'LIGHT',
    icePct: rnd(st.iceLoad*100), stallMarginKt: mgn, urgencySec, bingoFuelKg, fuelOverBingoKg: rnd(st.fuelKg-bingoFuelKg), alternates: alts.slice(0,2), selectedKey: st.dilemmaChoice||0,
    options: [
      { key: 1, code: 'DESCEND', color: '#38e89e', title: wB?'DESCEND · WARM AIR':'DESCEND BELOW DECK', targetAltFt: dFt, metricPrimary: wB?`${dFt} FT · MELTS +${f.surfaceTempC.toFixed(0)}°C`:`${dFt} FT · COLD ${f.surfaceTempC.toFixed(0)}°C`, metricSecondary: `${dRisk} · -${dFl}KG · ${gustLow}KT GUST`, caution: !wB||clr<420, targetX: sortie.destStrip.x, targetZ: sortie.destStrip.z },
      { key: 2, code: 'CLIMB', color: '#5ce8ff', title: inv?'CLIMB · WARM TOPS':'CLIMB THROUGH TOPS', targetAltFt: cFt, metricPrimary: `${cFt} FT · ${nCl>0?`+${nCl}`:nCl} FPM`, metricSecondary: `${secInIce}s IN ICE · ${mgn>=0?'+':''}${mgn}KT MGN`, caution: !(nCl>=180&&mgn>=8&&secInIce<=45), targetX: sortie.destStrip.x, targetZ: sortie.destStrip.z },
      { key: 3, code: 'DIVERT', color: '#ffae36', title: `DIVERT · ${alt.strip.name.toUpperCase()}`, targetAltFt: rnd(alt.strip.elevFt+420), metricPrimary: `${alt.nm.toFixed(1)} NM · HDG ${String(rnd(alt.brg)).padStart(3,'0')}° · ${alt.fuelMarginKg>=0?'+':''}${alt.fuelMarginKg}KG`, metricSecondary: `${alt.strip.lengthM}M ${alt.strip.surface.toUpperCase()} · -${sortie.payEstimate} KR JOB`, caution: alt.fuelMarginKg<12||!alt.compat, strip: alt.strip, targetX: alt.strip.x, targetZ: alt.strip.z },
    ],
  };
}

export function getIcingAerodynamicEffects(iceLoad, baseStallKt, weightRatio = 1, gLoad = 1, asymBias = 0) {
  const ice = cl(iceLoad,0,1), cleanStallKt = baseStallKt*Math.sqrt(max(.75,weightRatio)), levelStallKt = cleanStallKt*(1+.56*ice);
  return { iceLoad: ice, cleanStallKt, levelStallKt, stallSpeedKt: levelStallKt*Math.sqrt(cl(gLoad,1,3.5)), dragMultiplier: 1+1.05*ice, liftMultiplier: 1-.36*ice, controlAuthority: 1-.46*ice, asymmetricRollTorque: (ice>.16?(ice-.16)*.22:0)+asymBias*.36 };
}

export const WEATHER_FRONTS = [
  ['inversion','Warm-Front Inversion','WARM ALOFT','Freezing cloud shelf over fjord; +3°C melting layer sits above 2,850 ft.',1150,2650,850,2850,2.2,-5.5,3.4,.92,1.05,14,245,5,.45,9800,'#0a1730','#1c3a5e','#e89652','#263c57','#ffd294',11,62,.38,.54,.16],
  ['drizzle','Freezing Drizzle','FAST ACCRETION','Supercooled coastal drizzle 550–2,350 ft; rapid rime build, warm melt near sea.',550,2350,420,9999,2.4,-3.2,-9,1,1.38,18,290,6,.55,7e3,'#0e1b30','#243a52','#7e98b3','#2b4057','#d2e2f0',18,125,.68,.24,.28],
  ['coldsnap','Cold Snap Clear','AURORA FROST','Sub-zero arctic twilight with aurora overhead; thin dense shelf 1,250–2,050 ft.',1250,2050,220,9999,-1.5,-7.8,-14,.78,.85,10,35,3,.28,12e3,'#071326','#163154','#5685ad','#1f3652','#b0dcff',9,315,.24,.95,.44],
  ['storm','Storm Relief Front','CROSSWIND GALE','Heavy snow squalls, 28 kt crosswind shear, severe cloud turbulence 850–2,750 ft.',850,2750,650,9999,2.1,-6,-12.5,.98,1.24,28,215,11,.92,6e3,'#0d192d','#243a52','#758ba1','#2c4057','#d8e3f0',11,210,.95,.26,.36],
].map(([id,name,short,summary,icingBaseFt,icingTopFt,warmLowMaxFt,warmAloftMinFt,surfaceTempC,icingPeakTempC,aloftTempC,moisturePeak,accretionMult,windKt,windDirDeg,gustKt,turbulencePeak,visibilityM,skyTopHex,skyMidHex,skyHorizonHex,fogHex,sunColorHex,sunElevDeg,sunAzimDeg,snowDensity,auroraStrength,darkFactor]) =>
  ({ id,name,short,summary,icingBaseFt,icingTopFt,warmLowMaxFt,warmAloftMinFt,surfaceTempC,icingPeakTempC,aloftTempC,moisturePeak,accretionMult,windKt,windDirDeg,gustKt,turbulencePeak,visibilityM,skyTopHex,skyMidHex,skyHorizonHex,fogHex,sunColorHex,sunElevDeg,sunAzimDeg,snowDensity,auroraStrength,darkFactor }));

export const getWeatherFront = (id) => WEATHER_FRONTS.find((f) => f.id === id) || WEATHER_FRONTS[0];
export const isSurfaceCompatible = (af, surface) => af.surfaces.includes(surface);
const { PI, sin, cos, abs, min, max, pow, round: rnd } = Math;
const cl = (v, a, b) => max(a, min(b, v));
