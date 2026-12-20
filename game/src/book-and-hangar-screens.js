// Campaign UI Screens: Title, Sortie Book (Fjord Map + 12 Jobs + 4 Front Mini-Profiles + 5
// Fleet Silhouettes), Hangar Loadout (MTOW Bars + Boot Wear Tradeoff), Debrief, Pause & Help.
import { FJORD_STRIPS, JOB_KINDS, AIRFRAMES, START_STATES, SORTIE_CATALOG_STATS, encodeSortieId } from './sortie-generator.js';
import { WEATHER_FRONTS } from './icing-and-layers.js';
import { computeLoadoutPerformance, getCampaignMedalTotals } from './campaign-and-loadout.js';

export function renderScreenOverlay(root, mode, data, actions) {
  if (mode === 'flight') { root.innerHTML = ''; root.style.pointerEvents = 'none'; return; }
  root.style.pointerEvents = 'auto';
  ({ title: renderTitleScreen, book: renderSortieBook, hangar: renderHangarLoadout, debrief: renderDebriefScreen, pause: renderPauseScreen, help: renderHelpScreen })[mode]?.(root, data, actions);
}

export function renderSortieBook(root, { campaign: c, sortie: s }, actions) {
  const t = getCampaignMedalTotals(c, s.stripIdx), f = s.front, d = s.destStrip;
  const jobs = JOB_KINDS.map((j, i) => {
    const m = c.completedMedals[encodeSortieId(s.stripIdx, i, s.airframeIdx, s.frontIdx, s.startStateIdx)] || 0;
    return `<button class="r-job${on(i===s.jobIdx)}" data-job="${i}"><div class="r-jn">${j.name}</div><div class="r-jr">${j.short}</div><div class="r-jm">${[1,2,3].map((k)=>`<span class="r-m${on(m>=k)}">★</span>`).join('')}</div></button>`;
  }).join('');
  const fronts = WEATHER_FRONTS.map((wf, i) => `<button class="r-ch${on(i===s.frontIdx)}" data-front="${i}">${buildMiniProfileHtml(wf)}<div class="r-cc"><b>${wf.short}</b><span>${wf.icingBaseFt}–${wf.icingTopFt}ft</span></div></button>`).join('');
  const starts = START_STATES.map((st, i) => `<button class="r-ch${on(i===s.startStateIdx)}" data-start="${i}"><div class="r-cc"><b>${st.short}</b><span>${st.id==='clean'?'Pre-heated wing':'Hoarfrost dawn'}</span></div></button>`).join('');
  const fleet = AIRFRAMES.map((af, i) => {
    const bh = Math.round((c.fleet[af.id]||{bootHealthPct:90}).bootHealthPct), ok = af.surfaces.includes(d.surface), worn = bh < 80;
    return `<button class="r-fl${on(i===s.airframeIdx)}" data-af="${i}">${buildAirframeSilhouetteSvg(af.id,af.liveryMain)}<div class="r-fb"><div class="r-ft"><b>${af.name}</b><span class="r-bg ${ok?'ok':'warn'}">${af.surfaces.join('/').toUpperCase()}</span></div><div class="r-fs">${af.deiceLabel} · Vs ${af.stallKt}kt · Boots ${bh}%${worn?' PATCHED':''}</div><div class="r-br"><div style="width:${bh}%;background:${worn?'#ff9f38':'#5ee0ff'}"></div></div></div></button>`;
  }).join('');
  root.innerHTML = `<div class="r-sc r-bk">${topBar('THE SORTIE BOOK',`SORTIE #${fmt(s.id)} / ${fmt(SORTIE_CATALOG_STATS.totalSorties)}`,`DAY ${c.day} · PURSE ${fmt(c.purseKr)} KR · ${t.stripEarned}/${fmt(t.medalsPerStrip)} HERE · ${t.earned}/${fmt(t.totalMedals)} TOTAL`,bt('','random-sortie','RANDOM')+bt(' r-ba','go-hangar','HANGAR LOADOUT →')+bt(' r-bp','launch-now','FLY NOW'))}<div class="r-bgd">
    <section class="r-pn">${ph('12 FJORD STRIPS & ROUTE MAP',`${s.originStrip.code} → ${d.code} · ${s.distNm.toFixed(1)} NM`)}${buildFjordMapSvg(s)}<div class="r-si"><div><b>${d.name} (${d.code})</b> · RWY ${String(Math.round(d.headingDeg/10)).padStart(2,'0')} · ${d.lengthM}m ${d.surface.toUpperCase()} · ${d.elevFt} ft</div><div class="r-mu">${d.hazard} · PAPI & approach lights active</div></div><div class="r-sch">${FJORD_STRIPS.map((st,i)=>`<button class="r-mi${on(i===s.stripIdx)}" data-strip="${i}">${st.code}<em>${st.surface[0].toUpperCase()}</em></button>`).join('')}</div></section>
    <section class="r-pn">${ph('12 JOB DISCIPLINES',`PAY ~${s.payEstimate} KR`)}<div class="r-jg">${jobs}</div><div class="r-bf"><b>${s.job.name.toUpperCase()} BRIEF:</b> ${s.briefing}</div>${ph('4 WEATHER FRONT PROFILES & 2 DAWN STATES','',8)}<div class="r-cr">${fronts}</div><div class="r-cr two" style="margin-top:6px">${starts}</div></section>
    <section class="r-pn">${ph('FORECAST TEMP LAYERS',f.name.toUpperCase())}${buildForecastBandHtml(f)}${ph('5-AIRFRAME FLEET & BOOT WEAR','',10)}<div class="r-fll">${fleet}</div></section>
  </div></div>`;
  bindActions(root, actions);
  [['strip','stripIdx'],['job','jobIdx'],['af','airframeIdx'],['front','frontIdx'],['start','startStateIdx']].forEach(([a,k])=>root.querySelectorAll(`[data-${a}]`).forEach((el)=>el.addEventListener('click',()=>actions.selectParam(k,Number(el.dataset[a])))));
}

export function renderHangarLoadout(root, { campaign: c, sortie: s }, actions) {
  const p = computeLoadoutPerformance(s, c.loadout, c), af = s.airframe, f = s.front, pct = (v) => Math.min(100,(v/af.maxGrossKg)*100).toFixed(1);
  const meter = (lbl, sub, k, min, max, stp, val, col) => `<div class="r-mb"><div class="r-mh"><b>${lbl}</b><span>${sub}</span></div><div class="r-mc"><button class="r-st" data-k="${k}" data-d="${-stp}">−</button><div class="r-mt"><div class="r-mf" style="width:${Math.max(4,Math.min(100,((val-min)/Math.max(1,max-min))*100)).toFixed(1)}%;background:${col}"></div><input type="range" min="${min}" max="${max}" step="${stp}" value="${val}" data-l="${k}"/></div><button class="r-st" data-k="${k}" data-d="${stp}">+</button></div></div>`;
  root.innerHTML = `<div class="r-sc">${topBar('EVERY KILO FIGHTS THE ICE.',`DAY ${c.day} · PURSE ${fmt(c.purseKr)} KR`,`SORTIE #${s.id} · ${s.job.name.toUpperCase()} → ${s.destStrip.name} (${s.distNm.toFixed(1)} NM)`,bt('','go-book','← SORTIE BOOK')+bt(' r-bp','launch-now',p.overweight?'OVERWEIGHT · TRIM':'LAUNCH SORTIE →',p.overweight))}<div class="r-hl">
    <div class="r-hlb"><div class="r-at"><div class="r-kk">${af.role.toUpperCase()}</div><div class="r-bn">${af.name}</div><div class="r-mu">${af.deiceLabel} · ${s.startState.short}</div></div><div class="r-fm">${ph(`FORECAST: ${f.name.toUpperCase()}`)}${buildForecastBandHtml(f)}</div></div>
    <aside class="r-hc">
      ${ph('MTOW WEIGHT & STALL TRADE',`${p.grossWeightKg} / ${p.maxGrossKg} KG`)}
      <div class="r-mw${p.overweight?' ov':''}">${[[af.emptyKg,'#4a5d73'],[p.loadout.fuelKg,'#f2b63d'],[p.loadout.cargoKg,'#ef5a24'],[p.fluidKg,'#46d4ff']].map(([v,col])=>`<div style="width:${pct(v)}%;background:${col}"></div>`).join('')}</div>
      <div class="r-ml"><span><i style="background:#f2b63d"></i>FUEL ${p.loadout.fuelKg}kg</span><span><i style="background:#ef5a24"></i>CARGO ${p.loadout.cargoKg}kg</span><span><i style="background:#46d4ff"></i>FLUID ${p.fluidKg}kg</span><b class="${p.overweight?'bad':'good'}">${p.overweight?`OVER +${-p.weightMarginKg} KG`:`+${p.weightMarginKg} KG MGN`}</b></div>
      ${meter('FUEL LOAD',`${p.loadout.fuelKg} kg · Range ${p.rangeNm} NM · Res ${p.fuelReserveKg>=0?'+':''}${p.fuelReserveKg} kg`,'fuelKg',40,af.maxFuelKg,10,p.loadout.fuelKg,'#f2b63d')}
      ${meter(`CARGO PAYLOAD (MIN ${s.job.cargoReqKg} KG)`,`${p.loadout.cargoKg} kg · Bonus +${p.bonusFreightPay} Kr`,'cargoKg',Math.min(af.maxCargoKg,s.job.cargoReqKg),af.maxCargoKg,10,p.loadout.cargoKg,'#ef5a24')}
      ${meter('DE-ICE FLUID / CYCLES',`${p.loadout.deiceFluidL} L · ${p.deiceCycles} / ${p.maxUsableCycles} CYC${p.bootWorn?' (-1 WORN)':''}`,'deiceFluidL',0,af.maxFluidL,2,p.loadout.deiceFluidL,'#46d4ff')}
      <div class="r-bt"><div class="r-bth"><span class="${p.bootWorn?'warn':'good'}">BOOT CONDITION: ${p.bootHealthPct}% ${p.bootWorn?`· -1 CYC · ${p.bootAsymDeg}° ASYM SHED`:'· FULL CYCLES'}</span></div>
        <div class="r-btb"><button class="r-tb2 rep" data-a="repair-boots" ${!p.bootRepairCostKr||c.purseKr<p.bootRepairCostKr?'disabled':''}><b>${p.bootRepairCostKr?`REPATCH · -${p.bootRepairCostKr} KR`:'BOOTS 100%'}</b><span>Restore ${af.maxCycles} cycles, even shed</span></button><button class="r-tb2${on(p.bootWorn&&c.flyPatched)}" data-a="fly-patched"><b>FLY PATCHED · FREE</b><span>Keep ${p.bootRepairCostKr} Kr · risk ${p.bootAsymDeg||4}° roll</span></button></div>
      </div>
      <div class="r-pg">${kpi('CLEAN → +ICE VSTALL',`${p.cleanStallKt} → ${p.icedStallKt} KT`,'warn')}${kpi('ICED CLIMB RATE',`+${p.climbIcedFpm} FPM`,p.climbIcedFpm<260?'bad':'good')}${kpi('CONSUMABLE COST',`-${p.consumableCostKr} KR`)}${kpi('EST. NET PROFIT',`+${p.projectedNetKr} KR`,'good')}</div>
    </aside>
  </div></div>`;
  bindActions(root, actions);
  root.querySelectorAll('input[data-l]').forEach((i)=>i.addEventListener('input',()=>actions.updateLoadout(i.dataset.l,Number(i.value))));
  root.querySelectorAll('[data-k]').forEach((b)=>b.addEventListener('click',()=>actions.updateLoadout(b.dataset.k,(c.loadout[b.dataset.k]||0)+Number(b.dataset.d))));
}

function renderTitleScreen(root, { campaign: c, sortie: s }, actions) {
  const t = getCampaignMedalTotals(c), st = SORTIE_CATALOG_STATS;
  modal(root,`NORDFJORD WINTER AIR SERVICE · DAY ${c.day}`,`<h1 class="r-lg">RIMEWATCH</h1><div class="r-tg">THE ICE IS FLYING THE PLANE.</div><p class="r-ld">Wing rime raises stall speed inside freezing cloud layers. Fire pneumatic de-ice boots to buy time, then decide: descend to warm air, climb through the tops, or divert.</p><div class="r-row">${bt(' r-bp','go-hangar',`FLY SORTIE #${s.id} (${s.destStrip.code})`)}${bt(' r-ba','go-book',`SORTIE BOOK (${fmt(st.totalSorties)})`)}${bt('','go-help','CONTROLS')}</div><div class="r-sb">${[[fmt(st.totalSorties),'SORTIES'],[st.strips,'STRIPS'],[st.jobs,'JOBS'],[st.airframes,'AIRCRAFT'],[st.fronts,'FRONTS'],[`${t.earned}/${fmt(st.totalMedals)}`,'MEDALS']].map(([v,l])=>`<span><b>${v}</b> ${l}</span>`).join('')}</div>`,actions);
}

function renderDebriefScreen(root, { sortie: s, debrief: d }, actions) {
  if (!d) return;
  const col = d.medal===3?'#ffd24d':d.medal===2?'#d6e3f0':d.medal===1?'#e3965b':d.phase==='DIVERTED'?'#5ee0ff':'#ff5e52';
  modal(root,`SORTIE #${s.id} DEBRIEF · ${s.job.name.toUpperCase()} · ${s.destStrip.name.toUpperCase()}`,`<h2 style="color:${col};margin:4px 0 6px;font-size:30px">${d.medalLabel}</h2><div class="r-dr">${d.outcomeReason}</div><div class="r-pg" style="margin:14px 0">${kpi('JOB DISCIPLINE',d.discipline.detail,d.discipline.passed?'good':'warn')}${kpi('PEAK WING ICE / BOOTS',`${d.peakIcePct}% · ${d.bootsUsed} CYCLES`)}${kpi('BOOT HEALTH LEFT',`${d.bootHealthAfter}% (PERSISTS)`)}${kpi('NET PAYOUT / PURSE',`${d.netPay>=0?'+':''}${d.netPay} KR → ${d.purseAfter} KR`,d.netPay>=0?'good':'bad')}${kpi('ICE REPORT LAYERS',`${d.layersCount}/3 (+${d.iceReportBonus} KR)`)}${kpi('FUEL LEFT / PEAK G',`${d.fuelLeftKg} KG · ${d.maxGLoad.toFixed(2)} G`)}</div><div class="r-row">${bt(' r-bp','go-book','NEXT DAY · SORTIE BOOK')}${bt(' r-ba','go-hangar','HANGAR & REPAIRS')}${bt('','refly','REFLY SORTIE')}</div>`,actions);
}

function renderPauseScreen(root, { sortie: s }, actions) {
  modal(root,`PAUSED · SORTIE #${s.id}`,`<h2 style="margin:4px 0 12px">RIMEWATCH</h2><div class="r-row">${bt(' r-bp','resume','RESUME [P]')}${bt('','refly','RESTART [R]')}${bt('','go-hangar','HANGAR')}${bt('','go-book','SORTIE BOOK')}${bt('','go-help','CONTROLS')}</div>`,actions);
}

function renderHelpScreen(root, _d, actions) {
  modal(root,'PILOT FLIGHT MANUAL',`<h2 style="margin:4px 0 10px">CONTROLS & ICING SURVIVAL</h2><div class="r-hc2"><div><b>FLIGHT CONTROLS</b><p><b>W/S</b> or Wheel — Throttle</p><p><b>Arrows / I K A D</b> — Pitch & Roll (<b>V</b> Mouse Yoke)</p><p><b>Q/E</b> — Rudder · <b>F</b> Flaps · <b>G</b> Gear · <b>X</b> Brakes</p><p><b>L</b> Lights · <b>J/Enter</b> Mail Drop · <b>C</b> Cam · <b>M</b> Mute · <b>R</b> Restart</p></div><div><b>WING ICING & ESCAPE</b><p><b>B / Space</b> — Fire Pneumatic De-Ice Boots (cracks ice in shards; worn boots shed unevenly)</p><p><b>1 / 2 / 3</b> — Lock Escape Vector: Descend to Warm Air, Climb Through Tops, or Divert</p><p>Watch the <b>Red Vstall Bug</b> & <b>6s Stall Curve</b>: ice & bank G raise stall speed!</p></div></div><div class="r-row" style="margin-top:14px">${bt(' r-bp','close-help','CLOSE')}</div>`,actions);
}

function buildFjordMapSvg(sortie) {
  const to=(x,z)=>[((x+8200)/16400)*320,((z+7200)/14400)*280], [ox,oz]=to(sortie.originStrip.x,sortie.originStrip.z), [dx,dz]=to(sortie.destStrip.x,sortie.destStrip.z);
  const sc={paved:'#f2f7fc',gravel:'#ffb84d',snow:'#7ae8ff',water:'#42a8ff'};
  const nodes=FJORD_STRIPS.map((s,i)=>{const [sx,sy]=to(s.x,s.z),isD=i===sortie.stripIdx,isO=s.id===sortie.originStrip.id;return `<g data-strip="${i}" style="cursor:pointer"><circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="${isD?8:isO?6.5:4.8}" fill="${isD?'#ff5938':isO?'#4ef29c':sc[s.surface]}" stroke="#06111e" stroke-width="1.8"/><text x="${(sx+8).toFixed(0)}" y="${(sy+3).toFixed(0)}" fill="${isD?'#ffd166':'#eaf4fc'}" font-size="${isD?11.5:9.5}">${s.code}</text></g>`;}).join('');
  return `<svg class="r-mp" viewBox="0 0 320 280"><rect width="320" height="280" fill="#2c445c" rx="8"/><path d="M118,0C145,65 98,136 135,204 150,238 110,262 94,280h54c22-44 44-92 24-146-18-48 8-94-8-134zM8,110C95,96 180,126 312,94v32C185,158 90,128 8,142zM22,206C120,194 210,222 308,196v28C200,248 112,222 22,232z" fill="#071626"/><path d="M70,18Q182,118 270,240" fill="none" stroke="rgba(94,224,255,.22)" stroke-width="58" stroke-linecap="round"/><line x1="${ox.toFixed(0)}" y1="${oz.toFixed(0)}" x2="${dx.toFixed(0)}" y2="${dz.toFixed(0)}" stroke="#ffbe55" stroke-width="3" stroke-dasharray="7,4"/><g font-weight="900" font-family="monospace">${nodes}<rect x="6" y="255" width="308" height="20" rx="4" fill="rgba(6,14,24,.88)"/>${[['#f2f7fc',14,'PAVED'],['#ffb84d',84,'GRAVEL'],['#7ae8ff',160,'SNOW'],['#42a8ff',230,'WATER']].map(([col,x,l])=>`<text x="${x}" y="269" fill="${col}" font-size="8.8">● ${l}</text>`).join('')}</g></svg>`;
}

function buildMiniProfileHtml(wf) {
  const ib=(wf.icingBaseFt/40).toFixed(0), ih=Math.max(16,(wf.icingTopFt-wf.icingBaseFt)/40).toFixed(0), wh=wf.surfaceTempC>=.4?Math.max(12,wf.warmLowMaxFt/40).toFixed(0):0, inv=wf.warmAloftMinFt<5000?(wf.warmAloftMinFt/40).toFixed(0):100;
  return `<div class="r-mpr">${inv<100?`<i style="bottom:${inv}%;height:${100-inv}%;background:#f5aa3a"></i>`:''}<i style="bottom:${ib}%;height:${ih}%;background:#52d8ff"></i>${wh?`<i style="bottom:0;height:${wh}%;background:#38d996"></i>`:''}</div>`;
}

function buildAirframeSilhouetteSvg(id, col) {
  const s = { twin:`<path d="M5,16H41M23,5V28M15,12v8M31,12v8M18,26H28" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/><circle cx="15" cy="11" r="2.2" fill="#e8f6ff"/><circle cx="31" cy="11" r="2.2" fill="#e8f6ff"/>`, single:`<path d="M6,15H40M23,6V27M18,25H28" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/><circle cx="23" cy="6" r="2.3" fill="#e8f6ff"/>`, skiplane:`<path d="M6,14H40M23,6V24M19,23H27" stroke="${col}" stroke-width="2.3" stroke-linecap="round"/><path d="M13,29h8m4,0h8" stroke="#ffbe55" stroke-width="2.6" stroke-linecap="round"/>`, floatplane:`<path d="M7,13H39M23,6V22M19,21H27" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/><rect x="14" y="24" width="4" height="8" rx="2" fill="#7ae8ff"/><rect x="28" y="24" width="4" height="8" rx="2" fill="#7ae8ff"/>`, amphibian:`<path d="M5,15H41M18,27H28" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="23" cy="17" rx="4.2" ry="10" fill="${col}" stroke="#7ae8ff" stroke-width="1.3"/>` }[id] || '';
  return `<svg class="r-fi" viewBox="0 0 46 34">${s}</svg>`;
}

function buildForecastBandHtml(f) {
  const ib=(f.icingBaseFt/40).toFixed(1), ih=((f.icingTopFt-f.icingBaseFt)/40).toFixed(1), wh=f.surfaceTempC>=.4?(f.warmLowMaxFt/40).toFixed(1):0, inv=f.warmAloftMinFt<5000?f.warmAloftMinFt/40:100;
  return `<div class="r-fbx"><div class="r-fbw">${inv<100?`<div class="r-fw" style="bottom:${inv.toFixed(1)}%;height:${(100-inv).toFixed(1)}%">WARM INVERSION +${f.aloftTempC.toFixed(0)}°C</div>`:''}<div class="r-fic" style="bottom:${ib}%;height:${ih}%">ICING ${f.icingBaseFt}–${f.icingTopFt} FT · ${f.icingPeakTempC.toFixed(0)}°C</div>${wh?`<div class="r-fw" style="bottom:0;height:${wh}%;background:rgba(52,216,148,.42);color:#c2ffe3">WARM VALLEY +${f.surfaceTempC.toFixed(0)}°C</div>`:''}</div><div class="r-fme">Wind ${f.windDirDeg}°/${f.windKt}kt (G${f.gustKt}) · Vis ${(f.visibilityM/1000).toFixed(1)}km · ${f.short}</div></div>`;
}

const on=(v)=>v?' on':'', fmt=(n)=>n.toLocaleString('en-US');
const ph=(l,r='',mt=0)=>`<div class="r-ph"${mt?` style="margin-top:${mt}px"`:''}>${l}${r?`<span>${r}</span>`:''}</div>`;
const bt=(c,a,t,dis)=>`<button class="r-b${c}" data-a="${a}"${dis?' disabled':''}>${t}</button>`;
const topBar=(b,id,dm,acts)=>`<div class="r-tb"><div><span class="r-bd">${b}</span><span class="r-pid">${id}</span><span class="r-pdm">${dm}</span></div><div class="r-ta">${acts}</div></div>`;
const modal=(root,k,body,actions)=>{root.innerHTML=`<div class="r-mw2"><div class="r-md"><div class="r-kk">${k}</div>${body}</div></div>`;bindActions(root,actions);};
const bindActions=(root,actions)=>root.querySelectorAll('[data-a]').forEach((b)=>b.addEventListener('click',()=>actions[b.dataset.a]?.()));
const kpi=(l,v,c='')=>`<div class="r-kp"><span>${l}</span><b${c?` class="${c}"`:''}>${v}</b></div>`;
