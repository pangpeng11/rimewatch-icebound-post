// Campaign UI Screens: Title, Sortie Book (Fjord Map + 12x12 Matrix + Forecast + Fleet),
// Hangar Loadout (MTOW Weight Trade + Boot Repair), Debrief, Pause & Controls Help.
import { FJORD_STRIPS, JOB_KINDS, AIRFRAMES, START_STATES, SORTIE_CATALOG_STATS, encodeSortieId } from './sortie-generator.js';
import { WEATHER_FRONTS } from './icing-and-layers.js';
import { computeLoadoutPerformance, getCampaignMedalTotals } from './campaign-and-loadout.js';

const kpi = (l, v, c = '') => `<div class="rw-kpi"><span>${l}</span><b${c ? ` class="${c}"` : ''}>${v}</b></div>`;
const fmt = (n) => n.toLocaleString('en-US');

export function renderScreenOverlay(root, mode, data, actions) {
  if (mode === 'flight') { root.innerHTML = ''; root.style.pointerEvents = 'none'; return; }
  root.style.pointerEvents = 'auto';
  ({ title: renderTitleScreen, book: renderSortieBook, hangar: renderHangarLoadout, debrief: renderDebriefScreen, pause: renderPauseScreen, help: renderHelpScreen })[mode]?.(root, data, actions);
}

function renderTitleScreen(root, { campaign: c, sortie: s }, actions) {
  const t = getCampaignMedalTotals(c), st = SORTIE_CATALOG_STATS;
  root.innerHTML = `<div class="rw-title-wrap"><div class="rw-title-card">
    <div class="rw-kicker">NORDFJORD WINTER AIR SERVICE · DAY ${c.day}</div>
    <h1 class="rw-logo">RIMEWATCH</h1><div class="rw-tagline">THE ICE IS FLYING THE PLANE.</div>
    <p class="rw-lead">Wing rime raises stall speed inside freezing cloud layers. Fire pneumatic de-ice boots to buy time, then decide: descend to warm air, climb through the tops, or divert.</p>
    <div class="rw-btn-row">
      <button class="rw-btn rw-btn-primary" data-act="go-hangar">FLY SORTIE #${s.id} (${s.destStrip.code})</button>
      <button class="rw-btn rw-btn-accent" data-act="go-book">SORTIE BOOK (${fmt(st.totalSorties)})</button>
      <button class="rw-btn" data-act="go-help">CONTROLS</button>
    </div>
    <div class="rw-stat-bar"><span><b>${fmt(st.totalSorties)}</b> SORTIES</span><span><b>${st.strips}</b> STRIPS</span><span><b>${st.jobs}</b> JOBS</span><span><b>${st.airframes}</b> AIRCRAFT</span><span><b>${st.fronts}</b> FRONTS</span><span><b>${t.earned}/${fmt(st.totalMedals)}</b> MEDALS</span></div>
  </div></div>`;
  bindActions(root, actions);
}

function renderSortieBook(root, { campaign: c, sortie: s }, actions) {
  const t = getCampaignMedalTotals(c), f = s.front;
  const jobs = JOB_KINDS.map((j, i) => {
    const m = c.completedMedals[encodeSortieId(s.stripIdx, i, s.airframeIdx, s.frontIdx, s.startStateIdx)] || 0;
    return `<button class="rw-job-cell ${i === s.jobIdx ? 'active' : ''}" data-job="${i}"><div class="rw-job-name">${j.name}</div><div class="rw-job-rule">${j.short}</div><div class="rw-job-medals">${[1, 2, 3].map((k) => `<span class="rw-m ${m >= k ? 'on' : ''}">★</span>`).join('')}</div></button>`;
  }).join('');
  const fronts = WEATHER_FRONTS.map((wf, i) => `<button class="rw-chip ${i === s.frontIdx ? 'active' : ''}" data-front="${i}"><b>${wf.short}</b><span>${wf.icingBaseFt}–${wf.icingTopFt} ft</span></button>`).join('');
  const starts = START_STATES.map((st, i) => `<button class="rw-chip ${i === s.startStateIdx ? 'active' : ''}" data-start="${i}"><b>${st.short}</b><span>${st.id === 'clean' ? 'Pre-heated' : 'Hoarfrost'}</span></button>`).join('');
  const fleet = AIRFRAMES.map((af, i) => {
    const bh = Math.round((c.fleet[af.id] || { bootHealthPct: 90 }).bootHealthPct), ok = af.surfaces.includes(s.destStrip.surface);
    return `<button class="rw-fleet-row ${i === s.airframeIdx ? 'active' : ''}" data-af="${i}"><div class="rw-fleet-top"><b>${af.name}</b><span class="rw-badge ${ok ? 'ok' : 'warn'}">${af.surfaces.join('/').toUpperCase()}</span></div><div class="rw-fleet-sub">${af.deiceLabel} · Vstall ${af.stallKt} kt · Boots ${bh}%</div><div class="rw-bar"><div style="width:${bh}%;background:${bh < 65 ? '#ff5f4f' : '#5ee0ff'}"></div></div></button>`;
  }).join('');

  root.innerHTML = `<div class="rw-screen rw-book">
    <div class="rw-topbar">
      <div><span class="rw-brand">RIMEWATCH · SORTIE BOOK</span><span class="rw-pill-id">SORTIE #${fmt(s.id)} / ${fmt(SORTIE_CATALOG_STATS.totalSorties)}</span><span class="rw-pill-dim">DAY ${c.day} · PURSE ${fmt(c.purseKr)} KR · MEDALS ${t.earned}/${fmt(t.totalMedals)}</span></div>
      <div class="rw-top-actions"><button class="rw-btn" data-act="random-sortie">RANDOM</button><button class="rw-btn rw-btn-accent" data-act="go-hangar">HANGAR LOADOUT →</button><button class="rw-btn rw-btn-primary" data-act="launch-now">FLY NOW</button></div>
    </div>
    <div class="rw-book-grid">
      <section class="rw-panel">
        <div class="rw-panel-h">12 FJORD STRIPS & ROUTE MAP <span>${s.originStrip.code} → ${s.destStrip.code} · ${s.distNm.toFixed(1)} NM</span></div>
        ${buildFjordMapSvg(s)}
        <div class="rw-strip-info"><div><b>${s.destStrip.name} (${s.destStrip.code})</b> · ${s.destStrip.lengthM}m ${s.destStrip.surface.toUpperCase()} · Elev ${s.destStrip.elevFt} ft</div><div class="rw-muted">${s.destStrip.hazard}</div></div>
        <div class="rw-strip-chips">${FJORD_STRIPS.map((st, i) => `<button class="rw-mini ${i === s.stripIdx ? 'active' : ''}" data-strip="${i}">${st.code}<em>${st.surface[0].toUpperCase()}</em></button>`).join('')}</div>
      </section>
      <section class="rw-panel">
        <div class="rw-panel-h">12 JOB DISCIPLINES <span>PAY ~${s.payEstimate} KR</span></div>
        <div class="rw-job-grid">${jobs}</div>
        <div class="rw-brief-box"><b>${s.job.name.toUpperCase()} BRIEF:</b> ${s.briefing}</div>
        <div class="rw-panel-h" style="margin-top:8px">WEATHER FRONT (4) & DAWN STATE (2)</div>
        <div class="rw-chip-row">${fronts}</div><div class="rw-chip-row" style="margin-top:6px">${starts}</div>
      </section>
      <section class="rw-panel">
        <div class="rw-panel-h">FORECAST TEMP LAYERS <span>${f.name.toUpperCase()}</span></div>
        ${buildForecastBandHtml(f)}
        <div class="rw-panel-h" style="margin-top:10px">5-AIRFRAME FLEET STATUS</div>
        <div class="rw-fleet-list">${fleet}</div>
      </section>
    </div></div>`;
  bindActions(root, actions);
  [['strip', 'stripIdx'], ['job', 'jobIdx'], ['af', 'airframeIdx'], ['front', 'frontIdx'], ['start', 'startStateIdx']].forEach(([a, k]) => root.querySelectorAll(`[data-${a}]`).forEach((el) => el.addEventListener('click', () => actions.selectParam(k, Number(el.dataset[a])))));
}

function renderHangarLoadout(root, { campaign: c, sortie: s }, actions) {
  const p = computeLoadoutPerformance(s, c.loadout, c), af = s.airframe, f = s.front;
  const pct = (v) => Math.min(100, (v / af.maxGrossKg) * 100).toFixed(1);
  const sld = (lbl, sub, k, min, max, stp, val) => `<div class="rw-slider-box"><label><b>${lbl}</b><span>${sub}</span></label><input type="range" min="${min}" max="${max}" step="${stp}" value="${val}" data-load="${k}"/></div>`;
  root.innerHTML = `<div class="rw-hangar-overlay">
    <div class="rw-topbar">
      <div><span class="rw-brand">RIMEWATCH · HANGAR & LOADOUT</span><span class="rw-pill-id">DAY ${c.day} · PURSE ${fmt(c.purseKr)} KR</span><span class="rw-pill-dim">SORTIE #${s.id} · ${s.job.name.toUpperCase()} → ${s.destStrip.name} (${s.distNm.toFixed(1)} NM)</span></div>
      <div class="rw-top-actions"><button class="rw-btn" data-act="go-book">← SORTIE BOOK</button><button class="rw-btn rw-btn-primary" data-act="launch-now" ${p.overweight ? 'disabled' : ''}>${p.overweight ? 'OVERWEIGHT · TRIM' : 'LAUNCH SORTIE →'}</button></div>
    </div>
    <div class="rw-hangar-layout">
      <div class="rw-hangar-left-badge">
        <div class="rw-airframe-tag"><div class="rw-kicker">${af.role.toUpperCase()}</div><div class="rw-big-name">${af.name}</div><div class="rw-muted">${af.deiceLabel} · ${s.startState.short}</div></div>
        <div class="rw-forecast-mini"><div class="rw-panel-h">FORECAST: ${f.name.toUpperCase()}</div>${buildForecastBandHtml(f)}</div>
      </div>
      <aside class="rw-hangar-card">
        <div class="rw-panel-h">MTOW WEIGHT TRADE <span>${p.grossWeightKg} / ${p.maxGrossKg} KG</span></div>
        <div class="rw-mtow-bar ${p.overweight ? 'over' : ''}"><div style="width:${pct(af.emptyKg)}%;background:#4a5d73"></div><div style="width:${pct(p.loadout.fuelKg)}%;background:#f2b63d"></div><div style="width:${pct(p.loadout.cargoKg)}%;background:#e86431"></div><div style="width:${pct(p.fluidKg)}%;background:#46d4ff"></div></div>
        <div class="rw-mtow-legend"><span><i style="background:#f2b63d"></i>FUEL ${p.loadout.fuelKg}kg</span><span><i style="background:#e86431"></i>CARGO ${p.loadout.cargoKg}kg</span><span><i style="background:#46d4ff"></i>DE-ICE ${p.fluidKg}kg</span><b class="${p.overweight ? 'bad' : 'good'}">${p.overweight ? `OVER +${-p.weightMarginKg} KG` : `+${p.weightMarginKg} KG MGN`}</b></div>
        ${sld('FUEL LOAD', `${p.loadout.fuelKg} kg · Range ${p.rangeNm} NM · Res ${p.fuelReserveKg >= 0 ? '+' : ''}${p.fuelReserveKg} kg`, 'fuelKg', 40, af.maxFuelKg, 5, p.loadout.fuelKg)}
        ${sld(`CARGO PAYLOAD (MIN ${s.job.cargoReqKg} KG)`, `${p.loadout.cargoKg} kg · Bonus +${p.bonusFreightPay} Kr`, 'cargoKg', Math.min(af.maxCargoKg, s.job.cargoReqKg), af.maxCargoKg, 5, p.loadout.cargoKg)}
        ${sld('DE-ICE FLUID / CYCLES', `${p.loadout.deiceFluidL} L · <b>${p.deiceCycles} / ${p.maxCycles} CYCLES</b>`, 'deiceFluidL', 0, af.maxFluidL, 2, p.loadout.deiceFluidL)}
        <div class="rw-boot-row"><div><div class="rw-kicker">DE-ICE BOOT CONDITION</div><div class="rw-boot-val">${p.bootHealthPct}% ${p.bootHealthPct < 80 ? '· WORN SHEDDING' : '· SOUND'}</div></div><button class="rw-btn ${p.bootRepairCostKr ? 'rw-btn-accent' : ''}" data-act="repair-boots" ${!p.bootRepairCostKr || c.purseKr < p.bootRepairCostKr ? 'disabled' : ''}>${p.bootRepairCostKr ? `PATCH BOOTS (-${p.bootRepairCostKr} KR)` : 'BOOTS 100%'}</button></div>
        <div class="rw-perf-grid">${kpi('CLEAN → ICED VSTALL', `${p.cleanStallKt} → ${p.icedStallKt} KT`, 'warn')}${kpi('CLIMB IN ICE LAYER', `+${p.climbIcedFpm} FPM`, p.climbIcedFpm < 260 ? 'bad' : 'good')}${kpi('CONSUMABLE COST', `-${p.consumableCostKr} KR`)}${kpi('EST. NET PROFIT', `+${p.projectedNetKr} KR`, 'good')}</div>
      </aside>
    </div></div>`;
  bindActions(root, actions);
  root.querySelectorAll('input[data-load]').forEach((i) => i.addEventListener('input', () => actions.updateLoadout(i.dataset.load, Number(i.value))));
}

function renderDebriefScreen(root, { sortie: s, debrief: d }, actions) {
  if (!d) return;
  const col = d.medal === 3 ? '#ffd24d' : d.medal === 2 ? '#d6e3f0' : d.medal === 1 ? '#e3965b' : d.phase === 'DIVERTED' ? '#5ee0ff' : '#ff5e52';
  root.innerHTML = `<div class="rw-modal-wrap"><div class="rw-modal">
    <div class="rw-kicker">SORTIE #${s.id} DEBRIEF · ${s.job.name.toUpperCase()} · ${s.destStrip.name.toUpperCase()}</div>
    <h2 style="color:${col};margin:4px 0 6px;font-size:30px">${d.medalLabel}</h2>
    <div class="rw-debrief-reason">${d.outcomeReason}</div>
    <div class="rw-perf-grid" style="margin:14px 0">
      ${kpi('JOB DISCIPLINE', d.discipline.detail, d.discipline.passed ? 'good' : 'warn')}${kpi('PEAK WING ICE / BOOTS', `${d.peakIcePct}% · ${d.bootsUsed} CYCLES`)}
      ${kpi('BOOT HEALTH LEFT', `${d.bootHealthAfter}% (PERSISTS)`)}${kpi('NET PAYOUT / PURSE', `${d.netPay >= 0 ? '+' : ''}${d.netPay} KR → ${d.purseAfter} KR`, d.netPay >= 0 ? 'good' : 'bad')}
      ${kpi('ICE REPORT LAYERS', `${d.layersCount}/3 (+${d.iceReportBonus} KR)`)}${kpi('FUEL LEFT / PEAK G', `${d.fuelLeftKg} KG · ${d.maxGLoad.toFixed(2)} G`)}
    </div>
    <div class="rw-btn-row"><button class="rw-btn rw-btn-primary" data-act="go-book">NEXT DAY · SORTIE BOOK</button><button class="rw-btn rw-btn-accent" data-act="go-hangar">HANGAR & REPAIRS</button><button class="rw-btn" data-act="refly">REFLY SORTIE</button></div>
  </div></div>`;
  bindActions(root, actions);
}

function renderPauseScreen(root, { sortie: s }, actions) {
  root.innerHTML = `<div class="rw-modal-wrap"><div class="rw-modal"><div class="rw-kicker">PAUSED · SORTIE #${s.id}</div><h2 style="margin:4px 0 12px">RIMEWATCH</h2><div class="rw-btn-row"><button class="rw-btn rw-btn-primary" data-act="resume">RESUME [P]</button><button class="rw-btn" data-act="refly">RESTART [R]</button><button class="rw-btn" data-act="go-hangar">HANGAR</button><button class="rw-btn" data-act="go-book">SORTIE BOOK</button><button class="rw-btn" data-act="go-help">CONTROLS</button></div></div></div>`;
  bindActions(root, actions);
}

function renderHelpScreen(root, _d, actions) {
  root.innerHTML = `<div class="rw-modal-wrap"><div class="rw-modal"><div class="rw-kicker">PILOT FLIGHT MANUAL</div><h2 style="margin:4px 0 10px">CONTROLS & ICING SURVIVAL</h2>
    <div class="rw-help-cols">
      <div><b>FLIGHT CONTROLS</b><p><b>W/S</b> or Wheel — Throttle</p><p><b>Arrows / I K A D</b> — Pitch & Roll (<b>V</b> Mouse Yoke)</p><p><b>Q/E</b> — Rudder · <b>F</b> Flaps · <b>G</b> Gear · <b>X</b> Brakes</p><p><b>L</b> Lights · <b>J/Enter</b> Mail Drop · <b>C</b> Cam · <b>M</b> Mute · <b>R</b> Restart</p></div>
      <div><b>WING ICING & ESCAPE</b><p><b>B / Space</b> — Fire Pneumatic De-Ice Boots (cracks ice in chunks; limited cycles, residual ice remains)</p><p><b>1 / 2 / 3</b> — Lock Dilemma Target: Descend to Warm Air, Climb Through Tops, or Divert to Nearest Strip</p><p>Watch the <b>Red Vstall Bug</b> on Airspeed: ice & steep turns raise stall speed!</p></div>
    </div><div class="rw-btn-row" style="margin-top:14px"><button class="rw-btn rw-btn-primary" data-act="close-help">CLOSE</button></div></div></div>`;
  bindActions(root, actions);
}

function buildFjordMapSvg(sortie) {
  const to = (x, z) => [((x + 8200) / 16400) * 320, ((z + 7200) / 14400) * 280];
  const [ox, oz] = to(sortie.originStrip.x, sortie.originStrip.z), [dx, dz] = to(sortie.destStrip.x, sortie.destStrip.z);
  const sc = { paved: '#f0f6fc', gravel: '#f0b654', snow: '#7ae8ff', water: '#42a8ff' };
  const nodes = FJORD_STRIPS.map((s, i) => {
    const [sx, sy] = to(s.x, s.z), isD = i === sortie.stripIdx, isO = s.id === sortie.originStrip.id;
    return `<g data-strip="${i}" style="cursor:pointer"><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${isD ? 7.5 : isO ? 6 : 4.5}" fill="${isD ? '#ff5938' : isO ? '#4ef29c' : sc[s.surface]}" stroke="#09131e" stroke-width="1.6"/><text x="${(sx + 8).toFixed(1)}" y="${(sy + 3.5).toFixed(1)}" fill="${isD ? '#ffd166' : '#dcebf7'}" font-size="${isD ? 11 : 9}" font-weight="900" font-family="monospace">${s.code}</text></g>`;
  }).join('');
  return `<svg class="rw-map-svg" viewBox="0 0 320 280"><rect width="320" height="280" fill="#1b3045" rx="8"/><ellipse cx="64" cy="56" rx="48" ry="26" fill="none" stroke="#2c4863" stroke-width="1.2"/><ellipse cx="250" cy="64" rx="54" ry="30" fill="none" stroke="#2c4863" stroke-width="1.2"/><ellipse cx="242" cy="212" rx="58" ry="28" fill="none" stroke="#2c4863" stroke-width="1.2"/><path d="M118,0 C145,65 98,136 135,204 C150,238 110,262 94,280 L146,280 C168,236 190,188 170,134 C152,86 178,40 162,0 Z" fill="#0b1d2e"/><path d="M10,112 C95,98 180,128 310,96 L310,126 C185,158 90,128 10,142 Z" fill="#0b1d2e"/><path d="M26,208 C120,196 210,224 304,198 L304,224 C200,246 112,222 26,232 Z" fill="#0b1d2e"/><line x1="${ox.toFixed(1)}" y1="${oz.toFixed(1)}" x2="${dx.toFixed(1)}" y2="${dz.toFixed(1)}" stroke="#ffbe55" stroke-width="2.6" stroke-dasharray="6,4"/>${nodes}<rect x="6" y="256" width="308" height="19" rx="4" fill="rgba(8,16,26,.82)"/><text x="14" y="269" fill="#f0f6fc" font-size="8.5" font-weight="800" font-family="monospace">● PAVED</text><text x="84" y="269" fill="#f0b654" font-size="8.5" font-weight="800" font-family="monospace">● GRAVEL</text><text x="160" y="269" fill="#7ae8ff" font-size="8.5" font-weight="800" font-family="monospace">● SNOW</text><text x="230" y="269" fill="#42a8ff" font-size="8.5" font-weight="800" font-family="monospace">● WATER</text></svg>`;
}

function buildForecastBandHtml(f) {
  const ib = (f.icingBaseFt / 40).toFixed(1), ih = ((f.icingTopFt - f.icingBaseFt) / 40).toFixed(1);
  const wh = f.surfaceTempC >= 0.4 ? (f.warmLowMaxFt / 40).toFixed(1) : 0;
  const inv = f.warmAloftMinFt < 5000 ? f.warmAloftMinFt / 40 : 100;
  return `<div class="rw-forecast-box"><div class="rw-f-band-wrap">${inv < 100 ? `<div class="rw-f-warm" style="bottom:${inv.toFixed(1)}%;height:${(100 - inv).toFixed(1)}%">WARM INVERSION +${f.aloftTempC.toFixed(0)}°C</div>` : ''}<div class="rw-f-ice" style="bottom:${ib}%;height:${ih}%">ICING ${f.icingBaseFt}–${f.icingTopFt} FT · ${f.icingPeakTempC.toFixed(0)}°C</div>${wh ? `<div class="rw-f-warm" style="bottom:0;height:${wh}%">WARM VALLEY +${f.surfaceTempC.toFixed(0)}°C</div>` : ''}</div><div class="rw-f-meta">Wind ${f.windDirDeg}°/${f.windKt}kt (G${f.gustKt}) · Vis ${(f.visibilityM / 1000).toFixed(1)}km · ${f.short}</div></div>`;
}

function bindActions(root, actions) { root.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => actions[b.dataset.act]?.())); }
