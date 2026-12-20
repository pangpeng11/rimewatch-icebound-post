// Campaign & Meta-Loop UI Screens: Title Screen, Sortie Book (Fjord Map + 12x12 Matrix +
// Weather Forecast + 5-Airframe Fleet), Hangar Loadout (MTOW Weight Trade + Boot Repair),
// Sortie Debrief (Medals + Ledger + Ice Report), Pause & Controls Help.

import { FJORD_STRIPS, JOB_KINDS, AIRFRAMES, START_STATES, SORTIE_CATALOG_STATS, encodeSortieId } from './sortie-generator.js';
import { WEATHER_FRONTS } from './icing-and-layers.js';
import { computeLoadoutPerformance, getCampaignMedalTotals } from './campaign-and-loadout.js';

export function renderScreenOverlay(root, mode, ctxData, actions) {
  if (mode === 'flight') {
    root.innerHTML = '';
    root.style.pointerEvents = 'none';
    return;
  }
  root.style.pointerEvents = 'auto';

  if (mode === 'title') renderTitleScreen(root, ctxData, actions);
  else if (mode === 'book') renderSortieBook(root, ctxData, actions);
  else if (mode === 'hangar') renderHangarLoadout(root, ctxData, actions);
  else if (mode === 'debrief') renderDebriefScreen(root, ctxData, actions);
  else if (mode === 'pause') renderPauseScreen(root, ctxData, actions);
  else if (mode === 'help') renderHelpScreen(root, ctxData, actions);
}

function renderTitleScreen(root, { campaign, sortie }, actions) {
  const totals = getCampaignMedalTotals(campaign);
  const s = SORTIE_CATALOG_STATS;
  root.innerHTML = `
    <div class="rw-title-wrap">
      <div class="rw-title-card">
        <div class="rw-kicker">NORDFJORD WINTER AIR SERVICE · DAY ${campaign.day}</div>
        <h1 class="rw-logo">RIMEWATCH</h1>
        <div class="rw-tagline">THE ICE IS FLYING THE PLANE.</div>
        <p class="rw-lead">Wing rime raises your stall speed inside freezing fjord cloud layers. Fire pneumatic de-ice boots to buy time, then decide: descend to warm valley air, climb through the tops, or divert.</p>
        <div class="rw-btn-row">
          <button class="rw-btn rw-btn-primary" data-act="go-hangar">FLY SORTIE #${sortie.id} (${sortie.destStrip.code})</button>
          <button class="rw-btn rw-btn-accent" data-act="go-book">SORTIE BOOK (${s.totalSorties.toLocaleString('en-US')})</button>
          <button class="rw-btn" data-act="go-help">CONTROLS</button>
        </div>
        <div class="rw-stat-bar">
          <span><b>${s.totalSorties.toLocaleString('en-US')}</b> SORTIES</span>
          <span><b>${s.strips}</b> STRIPS</span>
          <span><b>${s.jobs}</b> JOBS</span>
          <span><b>${s.airframes}</b> AIRCRAFT</span>
          <span><b>${s.fronts}</b> FRONTS</span>
          <span><b>${totals.earned} / ${s.totalMedals.toLocaleString('en-US')}</b> MEDALS</span>
        </div>
      </div>
    </div>`;
  bindActions(root, actions);
}

function renderSortieBook(root, { campaign, sortie }, actions) {
  const totals = getCampaignMedalTotals(campaign);
  const mapSvg = buildFjordMapSvg(sortie);
  const f = sortie.front;

  const jobRows = JOB_KINDS.map((j, jIdx) => {
    const active = jIdx === sortie.jobIdx;
    const candId = encodeSortieId(sortie.stripIdx, jIdx, sortie.airframeIdx, sortie.frontIdx, sortie.startStateIdx);
    const medal = campaign.completedMedals[candId] || 0;
    const stars = [1, 2, 3].map((m) => `<span class="rw-m ${medal >= m ? 'on' : ''}">★</span>`).join('');
    return `<button class="rw-job-cell ${active ? 'active' : ''}" data-job="${jIdx}">
      <div class="rw-job-name">${j.name}</div>
      <div class="rw-job-rule">${j.short}</div>
      <div class="rw-job-medals">${stars}</div>
    </button>`;
  }).join('');

  const frontBtns = WEATHER_FRONTS.map((wf, i) => `
    <button class="rw-chip ${i === sortie.frontIdx ? 'active' : ''}" data-front="${i}">
      <b>${wf.short}</b><span>${wf.icingBaseFt}–${wf.icingTopFt} ft</span>
    </button>`).join('');

  const startBtns = START_STATES.map((st, i) => `
    <button class="rw-chip ${i === sortie.startStateIdx ? 'active' : ''}" data-start="${i}">
      <b>${st.short}</b><span>${st.id === 'clean' ? 'Pre-heated' : 'Hoarfrost'}</span>
    </button>`).join('');

  const fleetCards = AIRFRAMES.map((af, i) => {
    const cond = campaign.fleet[af.id] || { bootHealthPct: 90 };
    const compat = af.surfaces.includes(sortie.destStrip.surface);
    return `<button class="rw-fleet-row ${i === sortie.airframeIdx ? 'active' : ''}" data-af="${i}">
      <div class="rw-fleet-top">
        <b>${af.name}</b>
        <span class="rw-badge ${compat ? 'ok' : 'warn'}">${af.surfaces.join('/').toUpperCase()}</span>
      </div>
      <div class="rw-fleet-sub">${af.deiceLabel} · Vstall ${af.stallKt} kt · Boots ${Math.round(cond.bootHealthPct)}%</div>
      <div class="rw-bar"><div style="width:${Math.round(cond.bootHealthPct)}%;background:${cond.bootHealthPct < 65 ? '#ff5f4f' : '#5ee0ff'}"></div></div>
    </button>`;
  }).join('');

  root.innerHTML = `
    <div class="rw-screen rw-book">
      <div class="rw-topbar">
        <div>
          <span class="rw-brand">RIMEWATCH · SORTIE BOOK</span>
          <span class="rw-pill-id">SORTIE #${sortie.id.toLocaleString('en-US')} / ${SORTIE_CATALOG_STATS.totalSorties.toLocaleString('en-US')}</span>
          <span class="rw-pill-dim">DAY ${campaign.day} · PURSE ${campaign.purseKr.toLocaleString('en-US')} KR · MEDALS ${totals.earned}/${totals.totalMedals.toLocaleString('en-US')}</span>
        </div>
        <div class="rw-top-actions">
          <button class="rw-btn" data-act="random-sortie">RANDOM</button>
          <button class="rw-btn rw-btn-accent" data-act="go-hangar">HANGAR LOADOUT →</button>
          <button class="rw-btn rw-btn-primary" data-act="launch-now">FLY NOW</button>
        </div>
      </div>

      <div class="rw-book-grid">
        <section class="rw-panel">
          <div class="rw-panel-h">12 FJORD STRIPS & ROUTE MAP <span>${sortie.originStrip.code} → ${sortie.destStrip.code} · ${sortie.distNm.toFixed(1)} NM</span></div>
          ${mapSvg}
          <div class="rw-strip-info">
            <div><b>${sortie.destStrip.name} (${sortie.destStrip.code})</b> · ${sortie.destStrip.lengthM}m ${sortie.destStrip.surface.toUpperCase()} · Elev ${sortie.destStrip.elevFt} ft</div>
            <div class="rw-muted">${sortie.destStrip.hazard}</div>
          </div>
          <div class="rw-strip-chips">
            ${FJORD_STRIPS.map((s, i) => `<button class="rw-mini ${i === sortie.stripIdx ? 'active' : ''}" data-strip="${i}">${s.code}<em>${s.surface[0].toUpperCase()}</em></button>`).join('')}
          </div>
        </section>

        <section class="rw-panel">
          <div class="rw-panel-h">12 JOB DISCIPLINES <span>PAY ~${sortie.payEstimate} KR</span></div>
          <div class="rw-job-grid">${jobRows}</div>
          <div class="rw-brief-box">
            <b>${sortie.job.name.toUpperCase()} BRIEF:</b> ${sortie.briefing}
          </div>
          <div class="rw-panel-h" style="margin-top:8px">WEATHER FRONT (4) & DAWN STATE (2)</div>
          <div class="rw-chip-row">${frontBtns}</div>
          <div class="rw-chip-row" style="margin-top:6px">${startBtns}</div>
        </section>

        <section class="rw-panel">
          <div class="rw-panel-h">FORECAST TEMP LAYERS <span>${f.name.toUpperCase()}</span></div>
          ${buildForecastBandHtml(f)}
          <div class="rw-panel-h" style="margin-top:10px">5-AIRFRAME FLEET STATUS</div>
          <div class="rw-fleet-list">${fleetCards}</div>
        </section>
      </div>
    </div>`;

  bindActions(root, actions);
  root.querySelectorAll('[data-strip]').forEach((el) => el.addEventListener('click', () => actions.selectParam('stripIdx', Number(el.dataset.strip))));
  root.querySelectorAll('[data-job]').forEach((el) => el.addEventListener('click', () => actions.selectParam('jobIdx', Number(el.dataset.job))));
  root.querySelectorAll('[data-af]').forEach((el) => el.addEventListener('click', () => actions.selectParam('airframeIdx', Number(el.dataset.af))));
  root.querySelectorAll('[data-front]').forEach((el) => el.addEventListener('click', () => actions.selectParam('frontIdx', Number(el.dataset.front))));
  root.querySelectorAll('[data-start]').forEach((el) => el.addEventListener('click', () => actions.selectParam('startStateIdx', Number(el.dataset.start))));
}

function renderHangarLoadout(root, { campaign, sortie }, actions) {
  const perf = computeLoadoutPerformance(sortie, campaign.loadout, campaign);
  const af = sortie.airframe;
  const f = sortie.front;
  const emptyPct = (af.emptyKg / af.maxGrossKg) * 100;
  const fuelPct = (perf.loadout.fuelKg / af.maxGrossKg) * 100;
  const cargoPct = (perf.loadout.cargoKg / af.maxGrossKg) * 100;
  const fluidPct = (perf.fluidKg / af.maxGrossKg) * 100;

  root.innerHTML = `
    <div class="rw-hangar-overlay">
      <div class="rw-topbar">
        <div>
          <span class="rw-brand">RIMEWATCH · HANGAR & LOADOUT</span>
          <span class="rw-pill-id">DAY ${campaign.day} · PURSE ${campaign.purseKr.toLocaleString('en-US')} KR</span>
          <span class="rw-pill-dim">SORTIE #${sortie.id} · ${sortie.job.name.toUpperCase()} → ${sortie.destStrip.name} (${sortie.distNm.toFixed(1)} NM)</span>
        </div>
        <div class="rw-top-actions">
          <button class="rw-btn" data-act="go-book">← SORTIE BOOK</button>
          <button class="rw-btn rw-btn-primary" data-act="launch-now" ${perf.overweight ? 'disabled' : ''}>${perf.overweight ? 'OVERWEIGHT · TRIM LOAD' : 'LAUNCH SORTIE →'}</button>
        </div>
      </div>

      <div class="rw-hangar-layout">
        <div class="rw-hangar-left-badge">
          <div class="rw-airframe-tag">
            <div class="rw-kicker">${af.role.toUpperCase()}</div>
            <div class="rw-big-name">${af.name}</div>
            <div class="rw-muted">${af.deiceLabel} · ${sortie.startState.short}</div>
          </div>
          <div class="rw-forecast-mini">
            <div class="rw-panel-h">FORECAST: ${f.name.toUpperCase()}</div>
            ${buildForecastBandHtml(f)}
          </div>
        </div>

        <aside class="rw-hangar-card">
          <div class="rw-panel-h">MTOW WEIGHT TRADE <span>${perf.grossWeightKg} / ${perf.maxGrossKg} KG</span></div>
          <div class="rw-mtow-bar ${perf.overweight ? 'over' : ''}">
            <div style="width:${Math.min(100, emptyPct)}%;background:#4a5d73" title="Empty"></div>
            <div style="width:${Math.min(100, fuelPct)}%;background:#f2b63d" title="Fuel"></div>
            <div style="width:${Math.min(100, cargoPct)}%;background:#e86431" title="Cargo"></div>
            <div style="width:${Math.min(100, fluidPct)}%;background:#46d4ff" title="De-Ice"></div>
          </div>
          <div class="rw-mtow-legend">
            <span><i style="background:#f2b63d"></i>FUEL ${perf.loadout.fuelKg}kg</span>
            <span><i style="background:#e86431"></i>CARGO ${perf.loadout.cargoKg}kg</span>
            <span><i style="background:#46d4ff"></i>DE-ICE ${perf.fluidKg}kg</span>
            <b class="${perf.overweight ? 'bad' : 'good'}">${perf.overweight ? `OVER +${-perf.weightMarginKg} KG` : `+${perf.weightMarginKg} KG MGN`}</b>
          </div>

          <div class="rw-slider-box">
            <label>
              <b>FUEL LOAD</b>
              <span>${perf.loadout.fuelKg} kg · Range ${perf.rangeNm} NM · Res ${perf.fuelReserveKg >= 0 ? '+' : ''}${perf.fuelReserveKg} kg</span>
            </label>
            <input type="range" min="40" max="${af.maxFuelKg}" step="5" value="${perf.loadout.fuelKg}" data-load="fuelKg" />
          </div>

          <div class="rw-slider-box">
            <label>
              <b>CARGO PAYLOAD (MIN ${sortie.job.cargoReqKg} KG)</b>
              <span>${perf.loadout.cargoKg} kg · Bonus +${perf.bonusFreightPay} Kr</span>
            </label>
            <input type="range" min="${Math.min(af.maxCargoKg, sortie.job.cargoReqKg)}" max="${af.maxCargoKg}" step="5" value="${perf.loadout.cargoKg}" data-load="cargoKg" />
          </div>

          <div class="rw-slider-box">
            <label>
              <b>DE-ICE FLUID / CYCLES</b>
              <span>${perf.loadout.deiceFluidL} L · <b>${perf.deiceCycles} / ${perf.maxCycles} CYCLES</b></span>
            </label>
            <input type="range" min="0" max="${af.maxFluidL}" step="2" value="${perf.loadout.deiceFluidL}" data-load="deiceFluidL" />
          </div>

          <div class="rw-boot-row">
            <div>
              <div class="rw-kicker">DE-ICE BOOT CONDITION</div>
              <div class="rw-boot-val">${perf.bootHealthPct}% ${perf.bootHealthPct < 80 ? '· WORN SHEDDING' : '· SOUND'}</div>
            </div>
            <button class="rw-btn ${perf.bootRepairCostKr > 0 ? 'rw-btn-accent' : ''}" data-act="repair-boots" ${perf.bootRepairCostKr === 0 || campaign.purseKr < perf.bootRepairCostKr ? 'disabled' : ''}>
              ${perf.bootRepairCostKr === 0 ? 'BOOTS 100%' : `PATCH BOOTS (-${perf.bootRepairCostKr} KR)`}
            </button>
          </div>

          <div class="rw-perf-grid">
            <div class="rw-kpi"><span>CLEAN → ICED VSTALL</span><b class="warn">${perf.cleanStallKt} → ${perf.icedStallKt} KT</b></div>
            <div class="rw-kpi"><span>CLIMB IN ICE LAYER</span><b class="${perf.climbIcedFpm < 260 ? 'bad' : 'good'}">+${perf.climbIcedFpm} FPM</b></div>
            <div class="rw-kpi"><span>CONSUMABLE COST</span><b>-${perf.consumableCostKr} KR</b></div>
            <div class="rw-kpi"><span>EST. NET PROFIT</span><b class="good">+${perf.projectedNetKr} KR</b></div>
          </div>
        </aside>
      </div>
    </div>`;

  bindActions(root, actions);
  root.querySelectorAll('input[data-load]').forEach((inp) => {
    inp.addEventListener('input', () => actions.updateLoadout(inp.dataset.load, Number(inp.value)));
  });
}

function renderDebriefScreen(root, { campaign, sortie, debrief }, actions) {
  if (!debrief) return;
  const medalCol = debrief.medal === 3 ? '#ffd24d' : debrief.medal === 2 ? '#d6e3f0' : debrief.medal === 1 ? '#e3965b' : debrief.phase === 'DIVERTED' ? '#5ee0ff' : '#ff5e52';
  root.innerHTML = `
    <div class="rw-modal-wrap">
      <div class="rw-modal">
        <div class="rw-kicker">SORTIE #${sortie.id} DEBRIEF · ${sortie.job.name.toUpperCase()} · ${sortie.destStrip.name.toUpperCase()}</div>
        <h2 style="color:${medalCol};margin:4px 0 6px;font-size:30px">${debrief.medalLabel}</h2>
        <div class="rw-debrief-reason">${debrief.outcomeReason}</div>
        <div class="rw-perf-grid" style="margin:14px 0">
          <div class="rw-kpi"><span>JOB DISCIPLINE</span><b class="${debrief.discipline.passed ? 'good' : 'warn'}">${debrief.discipline.detail}</b></div>
          <div class="rw-kpi"><span>PEAK WING ICE / BOOTS</span><b>${debrief.peakIcePct}% · ${debrief.bootsUsed} CYCLES</b></div>
          <div class="rw-kpi"><span>BOOT HEALTH LEFT</span><b>${debrief.bootHealthAfter}% (PERSISTS)</b></div>
          <div class="rw-kpi"><span>NET PAYOUT / PURSE</span><b class="${debrief.netPay >= 0 ? 'good' : 'bad'}">${debrief.netPay >= 0 ? '+' : ''}${debrief.netPay} KR → ${debrief.purseAfter} KR</b></div>
          <div class="rw-kpi"><span>ICE REPORT LAYERS</span><b>${debrief.layersCount}/3 (+${debrief.iceReportBonus} KR)</b></div>
          <div class="rw-kpi"><span>FUEL LEFT / PEAK G</span><b>${debrief.fuelLeftKg} KG · ${debrief.maxGLoad.toFixed(2)} G</b></div>
        </div>
        <div class="rw-btn-row">
          <button class="rw-btn rw-btn-primary" data-act="go-book">NEXT DAY · SORTIE BOOK</button>
          <button class="rw-btn rw-btn-accent" data-act="go-hangar">HANGAR & REPAIRS</button>
          <button class="rw-btn" data-act="refly">REFLY SORTIE</button>
        </div>
      </div>
    </div>`;
  bindActions(root, actions);
}

function renderPauseScreen(root, { sortie }, actions) {
  root.innerHTML = `
    <div class="rw-modal-wrap">
      <div class="rw-modal">
        <div class="rw-kicker">FLIGHT PAUSED · SORTIE #${sortie.id}</div>
        <h2 style="margin:4px 0 12px">RIMEWATCH</h2>
        <div class="rw-btn-row">
          <button class="rw-btn rw-btn-primary" data-act="resume">RESUME [P]</button>
          <button class="rw-btn" data-act="refly">RESTART [R]</button>
          <button class="rw-btn" data-act="go-hangar">HANGAR</button>
          <button class="rw-btn" data-act="go-book">SORTIE BOOK</button>
          <button class="rw-btn" data-act="go-help">CONTROLS</button>
        </div>
      </div>
    </div>`;
  bindActions(root, actions);
}

function renderHelpScreen(root, _data, actions) {
  root.innerHTML = `
    <div class="rw-modal-wrap">
      <div class="rw-modal">
        <div class="rw-kicker">PILOT FLIGHT MANUAL</div>
        <h2 style="margin:4px 0 10px">CONTROLS & ICING SURVIVAL</h2>
        <div class="rw-help-cols">
          <div>
            <b>FLIGHT CONTROLS</b>
            <p><b>W / S</b> or Wheel — Throttle Up / Down</p>
            <p><b>Arrows / I K A D</b> — Pitch & Roll (V = Mouse Yoke)</p>
            <p><b>Q / E</b> — Rudder & Ground Steering</p>
            <p><b>F</b> — Flaps (0°/15°/35°) · <b>G</b> — Gear · <b>X</b> — Brakes</p>
            <p><b>L</b> — Landing Lights · <b>J / Enter</b> — Drop Mail Sack</p>
            <p><b>C</b> — Chase / Cockpit / Orbit · <b>M</b> — Mute · <b>R</b> — Restart</p>
          </div>
          <div>
            <b>WING ICING & ESCAPE</b>
            <p><b>B / Space</b> — Fire Pneumatic De-Ice Boots (cracks ice in chunks; limited cycles, residual ice remains)</p>
            <p><b>1 / 2 / 3</b> — Lock Dilemma Target: Descend to Warm Air, Climb Through Tops, or Divert to Nearest Strip</p>
            <p>Watch the <b>Red Vstall Bug</b> on the Airspeed dial: ice raises stall speed and steep turns raise it further!</p>
          </div>
        </div>
        <div class="rw-btn-row" style="margin-top:14px">
          <button class="rw-btn rw-btn-primary" data-act="close-help">CLOSE</button>
        </div>
      </div>
    </div>`;
  bindActions(root, actions);
}

function buildFjordMapSvg(sortie) {
  const toSvg = (wx, wz) => [((wx + 8200) / 16400) * 320, ((wz + 7200) / 14400) * 230];
  const [ox, oz] = toSvg(sortie.originStrip.x, sortie.originStrip.z);
  const [dx, dz] = toSvg(sortie.destStrip.x, sortie.destStrip.z);
  const surfCol = { paved: '#f0f6fc', gravel: '#e6b15c', snow: '#7ae8ff', water: '#46a8ff' };

  const nodes = FJORD_STRIPS.map((s, i) => {
    const [sx, sy] = toSvg(s.x, s.z);
    const isDest = i === sortie.stripIdx;
    const isOrig = s.id === sortie.originStrip.id;
    return `<g data-strip="${i}" style="cursor:pointer">
      <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${isDest ? 7 : isOrig ? 5.5 : 4.2}" fill="${isDest ? '#ff5938' : isOrig ? '#4ef29c' : surfCol[s.surface]}" stroke="#09131e" stroke-width="1.5"/>
      <text x="${(sx + 7).toFixed(1)}" y="${(sy + 3).toFixed(1)}" fill="${isDest ? '#ffd166' : '#d2e5f5'}" font-size="${isDest ? 10 : 8.5}" font-weight="800" font-family="monospace">${s.code}</text>
    </g>`;
  }).join('');

  return `<svg class="rw-map-svg" viewBox="0 0 320 230" xmlns="http://www.w3.org/2000/svg">
    <rect width="320" height="230" fill="#182b3e" rx="8"/>
    <path d="M120,0 C145,55 100,115 135,170 C150,198 110,215 95,230 L145,230 C168,195 190,155 170,112 C152,72 178,34 162,0 Z" fill="#0b1d2e"/>
    <path d="M15,95 C95,84 180,108 308,82 L308,108 C185,134 90,110 15,122 Z" fill="#0b1d2e"/>
    <path d="M35,175 C120,164 210,188 300,168 L300,190 C200,208 112,188 35,196 Z" fill="#0b1d2e"/>
    <line x1="${ox.toFixed(1)}" y1="${oz.toFixed(1)}" x2="${dx.toFixed(1)}" y2="${dz.toFixed(1)}" stroke="#ffbe55" stroke-width="2.4" stroke-dasharray="6,4"/>
    ${nodes}
  </svg>`;
}

function buildForecastBandHtml(f) {
  const maxAlt = 4000;
  const pct = (ft) => `${Math.max(0, Math.min(100, (ft / maxAlt) * 100)).toFixed(1)}%`;
  const iceB = (f.icingBaseFt / maxAlt) * 100;
  const iceH = ((f.icingTopFt - f.icingBaseFt) / maxAlt) * 100;
  const warmH = f.surfaceTempC >= 0.4 ? (f.warmLowMaxFt / maxAlt) * 100 : 0;
  const invB = f.warmAloftMinFt < 5000 ? (f.warmAloftMinFt / maxAlt) * 100 : 100;
  return `<div class="rw-forecast-box">
    <div class="rw-f-band-wrap">
      ${invB < 100 ? `<div class="rw-f-warm" style="bottom:${invB.toFixed(1)}%;height:${(100 - invB).toFixed(1)}%">WARM INVERSION +${f.aloftTempC.toFixed(0)}°C</div>` : ''}
      <div class="rw-f-ice" style="bottom:${iceB.toFixed(1)}%;height:${iceH.toFixed(1)}%">ICING ${f.icingBaseFt}–${f.icingTopFt} FT · ${f.icingPeakTempC.toFixed(0)}°C</div>
      ${warmH > 0 ? `<div class="rw-f-warm" style="bottom:0;height:${warmH.toFixed(1)}%">WARM VALLEY +${f.surfaceTempC.toFixed(0)}°C</div>` : ''}
    </div>
    <div class="rw-f-meta">Wind ${f.windDirDeg}° / ${f.windKt} kt (G${f.gustKt}) · Vis ${(f.visibilityM / 1000).toFixed(1)} km · ${f.short}</div>
  </div>`;
}

function bindActions(root, actions) {
  root.querySelectorAll('[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const a = btn.dataset.act;
      if (actions[a]) actions[a]();
    });
  });
}
