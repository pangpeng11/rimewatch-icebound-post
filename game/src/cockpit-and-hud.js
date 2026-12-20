// High-DPI 2D canvas renderer for Chase HUD, Cockpit Crisis canopy (feathery creeping frost,
// riveted glareshield, moving gloved yoke, lit de-ice switch), 6 warm-backlit analog dials
// with dynamic sliding red Vstall bug, vertical temperature layer strip, and live Dilemma Card.
import { SORTIE_CATALOG_STATS } from './sortie-generator.js';

const F = '"Segoe UI",system-ui,sans-serif', M = '"JetBrains Mono",Consolas,monospace';
const PI = Math.PI, TAU = PI * 2, rnd = Math.round, cl = (v, a, b) => Math.max(a, Math.min(b, v));

function box(c, x, y, w, h, r, fill, str, lw = 1.5) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (str) { c.strokeStyle = str; c.lineWidth = lw; c.stroke(); }
}
function txt(c, s, x, y, f, col, a = 'left') { c.textAlign = a; c.font = f; c.fillStyle = col; c.fillText(s, x, y); }

export function drawFlightHudAndCockpit(c, w, h, vm) {
  c.clearRect(0, 0, w, h);
  const { state: st, sortie, atmo, dilemma, cameraMode: cam, showCoverBanner: cov, toast, mouseSteer, paused } = vm;
  if (!st || !sortie) return;
  if (cam === 'cockpit') { drawWindshieldFrost(c, w, h, st.windshieldFrost, st.iceLoad); drawCockpitPanel(c, w, h, st, sortie, atmo); }
  drawPrimaryTelemetryHeader(c, w, st, sortie, atmo, cov);
  drawTemperatureLayerStrip(c, w, st, sortie, cam);
  if (dilemma?.active && cam !== 'cockpit') drawIcingDilemmaCard(c, w, dilemma, cov);
  if (!cov) drawJobCornerCard(c, st, sortie, cam);
  if (cam !== 'cockpit') drawChaseInstrumentStrip(c, h, st, sortie, cov);
  if (cov) drawCoverTaglineAndTicker(c, w, h, sortie, st);
  else { c.fillStyle = 'rgba(7,14,24,.82)'; c.fillRect(0, h - 24, w, 24); txt(c, `[W/S] THR  [ARROWS/AD] FLY  [Q/E] RUDDER  [B/SPACE] DE-ICE  [1/2/3] ESCAPE  [F] FLAPS  [G] GEAR  [X] BRAKE  [L] LIGHTS  [C] CAM:${cam.toUpperCase()}  [V] MOUSE:${mouseSteer ? 'ON' : 'OFF'}  [H] HELP`, w * 0.5, h - 8, `700 11px ${M}`, '#b9d4e8', 'center'); }
  if (st.warnings?.length && !cov) {
    const y0 = cam === 'cockpit' ? 124 : 122;
    st.warnings.slice(0, 2).forEach((t, i) => {
      const pw = Math.max(210, t.length * 9.5 + 24);
      box(c, (w - pw) * 0.5, y0 + i * 29, pw, 24, 6, t.includes('STALL') || t.includes('HEAVY') ? 'rgba(201,36,30,.92)' : 'rgba(184,108,18,.9)');
      txt(c, t, w * 0.5, y0 + i * 29 + 16, `900 12.5px ${M}`, '#fff', 'center');
    });
  }
  if (toast) { const tw = Math.min(540, toast.length * 9.5 + 34); box(c, (w - tw) * 0.5, 132, tw, 32, 8, 'rgba(12,30,48,.94)', '#6be5ff', 2); txt(c, toast, w * 0.5, 153, `800 13px ${F}`, '#fff', 'center'); }
  if (paused) { c.fillStyle = 'rgba(7,14,24,.52)'; c.fillRect(0, 0, w, h); }
}

function drawPrimaryTelemetryHeader(c, w, st, sortie, atmo, cov) {
  const dng = !st.onGround && st.stallMarginKt < 11, bw = cov ? 534 : 500, bh = cov ? 90 : 76, x = cov ? w - bw - 20 : (w - bw) * 0.5, y = 14;
  box(c, x, y, bw, bh, 10, 'rgba(9,18,30,.88)', dng ? '#ff5247' : '#56ccf2', 2);
  const cols = [
    [`${rnd(st.airspeedKt)}KT`, `VSTALL ${rnd(st.stallSpeedKt)} KT`, dng ? '#ff6459' : '#f4f9ff', dng ? '#ff7c73' : '#7ae8ff'],
    [`${rnd(st.altFt).toLocaleString('en-US')}FT`, `${atmo.layer} ${atmo.tempC >= 0 ? '+' : ''}${atmo.tempC.toFixed(1)}°C`, atmo.layer === 'ICING' ? '#7ae8ff' : atmo.layer === 'WARM' ? '#ffcb6b' : '#f4f9ff', atmo.layer === 'ICING' ? '#5ee0ff' : '#ffcb6b'],
    [`${String(rnd(st.headingDeg) % 360).padStart(3, '0')}°`, `DEST ${sortie.destStrip.code} · ${rnd(st.fuelKg)}KG`, '#ffd166', '#b7cee0'],
  ];
  const cw = bw / 3;
  cols.forEach(([v, sub, c1, c2], i) => {
    const cx = x + i * cw + cw * 0.5;
    if (i) { c.strokeStyle = 'rgba(130,178,215,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + i * cw, y + 10); c.lineTo(x + i * cw, y + bh - 10); c.stroke(); }
    txt(c, v, cx, y + (cov ? 48 : 42), `900 ${cov ? 37 : 32}px ${M}`, c1, 'center');
    txt(c, sub, cx, y + bh - 12, `800 ${cov ? 13 : 11}px ${F}`, c2, 'center');
  });
  if (!st.onGround || cov) {
    const m = rnd(st.stallMarginKt);
    box(c, x + 10, y + bh + 6, 266, 26, 6, m < 10 ? 'rgba(202,36,30,.95)' : m < 18 ? 'rgba(196,114,18,.92)' : 'rgba(14,34,52,.9)', m < 10 ? '#ffa39b' : '#5ee0ff', 1.5);
    txt(c, `STALL MARGIN ${m >= 0 ? '+' : ''}${m} KT · ICE ${rnd(st.iceLoad * 100)}%`, x + 20, y + bh + 23, `900 13px ${M}`, '#fff');
  }
}

function drawTemperatureLayerStrip(c, w, st, sortie, cam) {
  const f = sortie.front, sw = 88, sh = cam === 'cockpit' ? 276 : 296, x = w - sw - 16, y = cam === 'cockpit' ? 114 : 154;
  const toY = (ft) => y + sh - cl(ft / 4000, 0, 1) * sh;
  box(c, x - 6, y - 26, sw + 12, sh + 38, 10, 'rgba(8,17,29,.9)', 'rgba(110,178,224,.48)');
  txt(c, 'TEMP LAYERS', x + sw * 0.5, y - 9, `900 11px ${F}`, '#9fd8f5', 'center');
  c.fillStyle = '#142d4a'; c.fillRect(x, y, sw, sh);
  if (f.warmAloftMinFt < 5000) {
    const y0 = toY(4000), y1 = toY(f.warmAloftMinFt);
    c.fillStyle = 'rgba(245,165,52,.46)'; c.fillRect(x, y0, sw, y1 - y0);
    txt(c, `WARM +${f.aloftTempC.toFixed(0)}°C`, x + sw * 0.5, (y0 + y1) * 0.5 + 4, `900 10px ${F}`, '#ffe099', 'center');
  } else txt(c, 'CLEAR TOPS', x + sw * 0.5, y + 20, `800 10px ${F}`, '#8db4d6', 'center');

  const yT = toY(f.icingTopFt), yB = toY(f.icingBaseFt);
  c.fillStyle = 'rgba(72,202,245,.48)'; c.fillRect(x, yT, sw, yB - yT);
  c.save(); c.beginPath(); c.rect(x, yT, sw, yB - yT); c.clip(); c.strokeStyle = 'rgba(225,248,255,.34)'; c.lineWidth = 2;
  for (let d = -sh; d < sw + sh; d += 12) { c.beginPath(); c.moveTo(x + d, yT); c.lineTo(x + d - 40, yB); c.stroke(); }
  c.restore(); c.strokeStyle = '#6ce5ff'; c.lineWidth = 2; c.strokeRect(x, yT, sw, yB - yT);
  txt(c, 'ICING BAND', x + sw * 0.5, (yT + yB) * 0.5 - 2, `900 11px ${F}`, '#fff', 'center');
  txt(c, `${f.icingPeakTempC.toFixed(0)}°C RIME`, x + sw * 0.5, (yT + yB) * 0.5 + 12, `800 10px ${M}`, '#dcf8ff', 'center');

  if (f.surfaceTempC >= 0.4) {
    const yW = toY(f.warmLowMaxFt); c.fillStyle = 'rgba(242,169,60,.48)'; c.fillRect(x, yW, sw, y + sh - yW);
    txt(c, `WARM +${f.surfaceTempC.toFixed(0)}°C`, x + sw * 0.5, (yW + y + sh) * 0.5 + 4, `900 10px ${F}`, '#ffe39e', 'center');
  } else txt(c, `COLD ${f.surfaceTempC.toFixed(0)}°C`, x + sw * 0.5, y + sh - 10, `800 10px ${F}`, '#9cb8d4', 'center');

  const py = toY(st.altFt);
  c.fillStyle = '#ff5c38'; c.beginPath(); c.moveTo(x - 10, py - 7); c.lineTo(x + 6, py); c.lineTo(x - 10, py + 7); c.closePath(); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, py); c.lineTo(x + sw, py); c.stroke();
  txt(c, `${rnd(st.altFt)} FT`, x + sw * 0.5, y + sh + 9, `900 10px ${M}`, '#ffe38f', 'center');
}

function drawIcingDilemmaCard(c, w, dil, cov) {
  const cw = cov ? 372 : 340, rh = cov ? 64 : 58, ch = 44 + dil.options.length * (rh + 7) + 8;
  const x = w - cw - 116, y = cov ? 152 : 114, sev = dil.severity === 'SEVERE';
  box(c, x, y, cw, ch, 10, 'rgba(10,19,32,.92)', sev ? '#ff4d42' : '#5ee0ff', 2.4);
  box(c, x + 2, y + 2, cw - 4, 34, 8, sev ? 'rgba(186,36,30,.88)' : 'rgba(20,92,134,.88)');
  txt(c, `RIME ${dil.icePct}% · DECIDE ESCAPE [1/2/3]`, x + 12, y + 24, `900 14px ${F}`, '#fff');
  dil.options.forEach((o, i) => {
    const ry = y + 43 + i * (rh + 7), sel = dil.selectedKey === o.key;
    box(c, x + 9, ry, cw - 18, rh, 7, sel ? 'rgba(232,108,44,.36)' : 'rgba(22,38,56,.88)', sel ? '#ffbe55' : o.caution ? 'rgba(255,110,92,.68)' : 'rgba(110,185,224,.45)', sel ? 2.4 : 1.2);
    box(c, x + 16, ry + 11, 26, 26, 5, sel ? '#ff9d3b' : '#25425e');
    txt(c, String(o.key), x + 29, ry + 29, `900 15px ${M}`, sel ? '#0d1520' : '#fff', 'center');
    txt(c, o.title, x + 50, ry + 20, `900 13px ${F}`, '#fff');
    txt(c, o.metricPrimary, x + 50, ry + 38, `800 12px ${M}`, o.caution ? '#ff8b7d' : '#7ef2c8');
    txt(c, o.metricSecondary, x + 50, ry + 54, `700 11px ${F}`, '#c4daeb');
  });
}

function drawJobCornerCard(c, st, sortie, cam) {
  const x = 16, y = 14, nm = Math.hypot(sortie.destStrip.x - st.x, sortie.destStrip.z - st.z) / 1852;
  const brg = ((Math.atan2(sortie.destStrip.x - st.x, -(sortie.destStrip.z - st.z)) * 180) / PI + 360) % 360;
  box(c, x, y, 278, cam === 'cockpit' ? 104 : 114, 10, 'rgba(9,18,30,.86)', 'rgba(112,178,220,.48)');
  txt(c, `SORTIE #${sortie.id} · ${sortie.job.name.toUpperCase()}`, x + 12, y + 22, `900 12px ${M}`, '#ff9c47');
  txt(c, `${sortie.originStrip.code} → ${sortie.destStrip.name} (${sortie.destStrip.surface.toUpperCase()})`, x + 12, y + 40, `700 12px ${F}`, '#eef6fc');
  txt(c, `${sortie.job.short} · ${sortie.front.short}`, x + 12, y + 57, `700 11px ${F}`, '#9ec7e3');
  txt(c, `DEST ${nm.toFixed(1)} NM · BRG ${String(rnd(brg)).padStart(3, '0')}°`, x + 12, y + 76, `800 12px ${M}`, '#7ef2c8');
  txt(c, st.bootActiveTimer > 0 ? `BOOTS INFLATING (${st.bootActiveTimer.toFixed(1)}s)` : `BOOTS ${st.deiceCyclesLeft}/${st.deiceCyclesMax} · [B] SHED ICE`, x + 12, y + 95, `800 12px ${M}`, st.deiceCyclesLeft <= 1 ? '#ff7066' : '#6ce5ff');
}

function drawChaseInstrumentStrip(c, h, st, sortie, cov) {
  const r = cov ? 40 : 35, gap = cov ? 92 : 82, tw = gap * 6 + 18, sx = 22, by = cov ? h - 86 : h - 78;
  box(c, sx - 10, by - r - 14, tw, r * 2 + 24, 12, 'rgba(10,18,28,.9)', 'rgba(130,178,212,.45)');
  drawSixPackDials(c, sx + r + 2, by, r, gap, st, sortie);
  const bx = sx + tw + 6, bw = cov ? 236 : 208, act = st.bootActiveTimer > 0;
  box(c, bx, by - r - 14, bw, r * 2 + 24, 12, act ? 'rgba(18,96,132,.95)' : 'rgba(12,22,34,.9)', act ? '#7ef2ff' : '#e87935', 2);
  txt(c, act ? 'DE-ICE BOOTS: SHEDDING!' : `DE-ICE [B] · ${st.deiceCyclesLeft}/${st.deiceCyclesMax}`, bx + 12, by - 22, `900 13px ${F}`, act ? '#7ef2ff' : '#ffd166');
  c.fillStyle = '#182b3f'; c.fillRect(bx + 12, by - 11, bw - 24, 13);
  c.fillStyle = st.iceLoad > 0.5 ? '#ff594f' : '#5ee0ff'; c.fillRect(bx + 12, by - 11, (bw - 24) * Math.min(1, st.iceLoad), 13);
  c.strokeStyle = '#9adcf5'; c.lineWidth = 1; c.strokeRect(bx + 12, by - 11, bw - 24, 13);
  txt(c, `RIME ${rnd(st.iceLoad * 100)}% · THR ${rnd(st.throttle * 100)}% · FLP ${st.flaps * 15}°`, bx + 12, by + 18, `800 11px ${M}`, '#eef6fc');
  txt(c, `G ${st.gLoad.toFixed(1)} · BOOTS ${st.deiceCyclesLeft}/${st.deiceCyclesMax} · HLTH ${rnd(st.bootHealthPct)}%`, bx + 12, by + 35, `800 11px ${M}`, '#9ec7e3');
}

function drawCoverTaglineAndTicker(c, w, h, sortie, st) {
  box(c, 20, 14, 566, 108, 12, 'rgba(8,17,29,.88)', 'rgba(116,214,248,.72)', 2);
  txt(c, `RIMEWATCH · SORTIE #${sortie.id} · ${sortie.airframe.name.toUpperCase()}`, 36, 40, `900 16px ${M}`, '#6be5ff');
  txt(c, 'THE ICE IS FLYING THE PLANE.', 36, 80, `900 34px ${F}`, '#fff');
  txt(c, `WING ICE RAISES STALL SPEED (${rnd(st.stallSpeedKt)} KT) · DESCEND, CLIMB OR DIVERT`, 36, 106, `800 14px ${F}`, '#ffbe5c');
  c.fillStyle = 'rgba(7,14,24,.95)'; c.fillRect(0, h - 32, w, 32); c.fillStyle = '#5ee0ff'; c.fillRect(0, h - 32, w, 2);
  const s = SORTIE_CATALOG_STATS;
  txt(c, `${s.totalSorties.toLocaleString('en-US')} SORTIES  ·  ${s.strips} FJORD STRIPS  ·  ${s.jobs} JOB KINDS  ·  ${s.airframes} AIRCRAFT  ·  ${s.fronts} WEATHER FRONTS  ·  ${s.startStates} START STATES  ·  ${s.totalMedals.toLocaleString('en-US')} MEDALS`, w * 0.5, h - 10, `900 14px ${M}`, '#edf7ff', 'center');
}

function drawWindshieldFrost(c, w, h, frost, ice) {
  const a = cl(Math.max(frost, ice * 0.95), 0.12, 1), th = h * 0.6;
  const halo = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(225,244,255,${0.48 + a * 0.36})`); g.addColorStop(0.55, `rgba(195,232,252,${a * 0.26})`); g.addColorStop(1, 'rgba(195,232,252,0)');
    c.fillStyle = g; c.fillRect(rx, ry, rw, rh);
  };
  halo(0, 0, w * (0.14 + a * 0.16), 0, 0, 0, w * 0.36, th);
  halo(w, 0, w * (0.86 - a * 0.16), 0, w * 0.64, 0, w * 0.36, th);
  halo(0, 0, 0, h * (0.1 + a * 0.14), 0, 0, w, h * 0.28);

  const br = (x0, y0, ang, len, al) => {
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    c.strokeStyle = `rgba(240,250,255,${al})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.lineWidth = 1;
    for (let k = 0.35; k <= 0.82; k += 0.24) {
      const bx = x0 + (x1 - x0) * k, by = y0 + (y1 - y0) * k, sb = len * (0.34 - k * 0.14);
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(ang + 0.62) * sb, by + Math.sin(ang + 0.62) * sb);
      c.moveTo(bx, by); c.lineTo(bx + Math.cos(ang - 0.62) * sb, by + Math.sin(ang - 0.62) * sb); c.stroke();
    }
  };
  for (let i = 0; i < 16; i++) {
    const py = 24 + (i / 15) * (th - 42), ln = (55 + ((i * 37) % 75)) * (0.45 + a * 0.85);
    br(14, py, -0.22 + ((i % 5) - 2) * 0.14, ln, 0.32 + a * 0.45);
    br(w - 14, py, PI + 0.22 + ((i % 5) - 2) * 0.14, ln, 0.32 + a * 0.45);
  }
  for (let i = 0; i < 16; i++) br(45 + (i / 15) * (w - 90), 12, PI * 0.5 + ((i % 5) - 2) * 0.18, (36 + ((i * 29) % 58)) * (0.4 + a * 0.8), 0.28 + a * 0.4);
}

function drawCockpitPanel(c, w, h, st, sortie, atmo) {
  const dt = rnd(h * 0.585);
  c.fillStyle = '#18212b'; c.fillRect(0, 0, w, 15); c.fillRect(w * 0.5 - 3, 0, 6, dt);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(44, 0); c.lineTo(22, dt); c.lineTo(0, dt); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(w, 0); c.lineTo(w - 44, 0); c.lineTo(w - 22, dt); c.lineTo(w, dt); c.closePath(); c.fill();

  const pg = c.createLinearGradient(0, dt, 0, h);
  pg.addColorStop(0, '#2c3745'); pg.addColorStop(0.08, '#1b242f'); pg.addColorStop(1, '#0f151d');
  c.fillStyle = pg; c.beginPath(); c.moveTo(0, dt + 12); c.quadraticCurveTo(w * 0.5, dt - 18, w, dt + 12);
  c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill(); c.strokeStyle = '#53687e'; c.lineWidth = 3; c.stroke();

  const qx = 16, qy = dt + 20, mgn = rnd(st.stallMarginKt);
  box(c, qx, qy, 146, 152, 8, 'rgba(14,22,33,.95)', '#ff6b4a', 2);
  txt(c, 'STALL MARGIN', qx + 73, qy + 20, `900 12px ${F}`, '#ffbe55', 'center');
  txt(c, `${mgn >= 0 ? '+' : ''}${mgn} KT`, qx + 73, qy + 56, `900 30px ${M}`, mgn < 10 ? '#ff594f' : '#7ef2c8', 'center');
  txt(c, `VSTALL ${rnd(st.stallSpeedKt)} KT`, qx + 73, qy + 78, `800 12px ${M}`, '#ff948a', 'center');
  txt(c, `THR ${rnd(st.throttle * 100)}% · FLP ${st.flaps * 15}°`, qx + 73, qy + 102, `800 11px ${M}`, '#ffd166', 'center');
  txt(c, st.buffet > 0.2 ? 'STALL BUFFET!' : `BOOT ${rnd(st.bootHealthPct)}%`, qx + 73, qy + 124, `900 11px ${M}`, st.buffet > 0.2 ? '#ff594f' : '#80c4e8', 'center');
  txt(c, `OAT ${atmo.tempC.toFixed(1)}°C`, qx + 73, qy + 142, `800 11px ${M}`, '#6ce5ff', 'center');

  const px = 174, pw = w - 368, py = dt + 14, ph = h - dt - 44, gs = pw / 6, r = Math.min(58, Math.floor(gs * 0.43));
  box(c, px, py, pw, ph, 12, '#1f2936', '#52687d', 2);
  drawSixPackDials(c, px + gs * 0.5, py + Math.min(76, ph * 0.42), r, gs, st, sortie);

  const sx = w - 182, sy = dt + 20, sw = 166, act = st.bootActiveTimer > 0;
  box(c, sx, sy, sw, 152, 10, act ? '#154d6e' : '#2d1c1e', act ? '#7ef2ff' : '#ff6b4a', 2.5);
  c.beginPath(); c.arc(sx + 26, sy + 28, 11, 0, TAU); c.fillStyle = act ? '#69f0ff' : st.iceLoad > 0.25 ? '#ff4a3d' : '#ffaa3b'; c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  txt(c, 'DE-ICE BOOTS', sx + 46, sy + 25, `900 13px ${F}`, '#fff');
  txt(c, act ? 'SHEDDING ON' : 'PRESS [B]', sx + 46, sy + 42, `800 11px ${M}`, '#ffd166');
  box(c, sx + 14, sy + 58, sw - 28, 48, 7, act ? '#32c8f0' : '#d94826');
  txt(c, `CYCLES ${st.deiceCyclesLeft}/${st.deiceCyclesMax}`, sx + sw * 0.5, sy + 80, `900 15px ${M}`, '#09131e', 'center');
  txt(c, `RIME ${rnd(st.iceLoad * 100)}%`, sx + sw * 0.5, sy + 97, `900 12px ${M}`, '#09131e', 'center');
  txt(c, `BOOT HLTH ${rnd(st.bootHealthPct)}%`, sx + sw * 0.5, sy + 132, `800 11px ${M}`, '#cde6f7', 'center');

  // Moving bush-plane control yoke with leather-gloved grips
  const yy = h - 36 + st.controlElevator * 16 + (st.buffet > 0.1 ? Math.sin(performance.now() * 0.06) * st.buffet * 5 : 0);
  c.save(); c.translate(w * 0.34, yy); c.rotate(st.controlAileron * 0.48);
  c.strokeStyle = '#0e1319'; c.lineWidth = 20; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-88, -44); c.quadraticCurveTo(-88, 12, 0, 12); c.quadraticCurveTo(88, 12, 88, -44); c.stroke();
  c.strokeStyle = '#3c4d5e'; c.lineWidth = 7; c.stroke();
  box(c, -20, -4, 40, 24, 6, '#1a232e', '#6f879e'); box(c, -100, -56, 26, 48, 9, '#7a4b2c', '#452815', 2); box(c, 74, -56, 26, 48, 9, '#7a4b2c', '#452815', 2);
  c.restore();
}

function drawSixPackDials(c, x0, y, r, step, st, sortie) {
  const shell = (cx, title) => {
    c.beginPath(); c.arc(cx, y, r, 0, TAU); c.fillStyle = '#111820'; c.fill();
    c.lineWidth = Math.max(2.5, r * 0.08); c.strokeStyle = '#62788f'; c.stroke();
    c.beginPath(); c.arc(cx, y, r * 0.9, 0, TAU); c.fillStyle = '#16222f'; c.fill();
    if (title) txt(c, title, cx, y - r * 0.34, `900 ${Math.max(8, rnd(r * 0.22))}px ${F}`, '#ffb85c', 'center');
  };
  const ndl = (cx, len, ang, col = '#fff', lw = 2.4) => {
    c.save(); c.translate(cx, y); c.rotate(ang); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, len * 0.22); c.lineTo(0, -len); c.stroke();
    c.beginPath(); c.arc(0, 0, Math.max(3, lw * 1.3), 0, TAU); c.fillStyle = '#d4dee8'; c.fill(); c.restore();
  };
  const fNum = `900 ${Math.max(8, rnd(r * 0.26))}px ${M}`;

  // 1. Airspeed w/ dynamic sliding red Vstall arc + bug
  let cx = x0; shell(cx, 'IAS KT');
  const mKt = (kt) => ((cl(kt, 20, 160) - 20) / 140) * PI * 1.65 - PI * 0.825;
  c.lineWidth = Math.max(4, r * 0.13);
  c.beginPath(); c.strokeStyle = '#2ecc71'; c.arc(cx, y, r * 0.78, mKt(st.stallSpeedKt) - PI / 2, mKt(145) - PI / 2); c.stroke();
  c.beginPath(); c.strokeStyle = '#ff473d'; c.arc(cx, y, r * 0.78, mKt(20) - PI / 2, mKt(st.stallSpeedKt) - PI / 2); c.stroke();
  c.save(); c.translate(cx, y); c.rotate(mKt(st.stallSpeedKt)); c.fillStyle = '#ff473d';
  c.beginPath(); c.moveTo(0, -r * 0.62); c.lineTo(-5, -r * 0.9); c.lineTo(5, -r * 0.9); c.closePath(); c.fill(); c.restore();
  ndl(cx, r * 0.76, mKt(st.airspeedKt), '#fff', Math.max(2.2, r * 0.06));
  txt(c, String(rnd(st.airspeedKt)), cx, y + r * 0.56, fNum, st.stallMarginKt < 10 ? '#ff6961' : '#fff', 'center');

  // 2. Attitude Horizon
  cx += step; shell(cx, '');
  c.save(); c.beginPath(); c.arc(cx, y, r * 0.86, 0, TAU); c.clip(); c.translate(cx, y); c.rotate(-st.rollRad);
  const py = cl(st.pitchRad * r * 1.4, -r * 0.6, r * 0.6);
  c.fillStyle = '#24669c'; c.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 1.5 + py);
  c.fillStyle = '#594230'; c.fillRect(-r * 1.5, py, r * 3, r * 1.5);
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-r, py); c.lineTo(r, py); c.stroke(); c.restore();
  c.strokeStyle = '#ff9838'; c.lineWidth = Math.max(2.5, r * 0.08);
  c.beginPath(); c.moveTo(cx - r * 0.48, y); c.lineTo(cx - r * 0.14, y); c.moveTo(cx + r * 0.14, y); c.lineTo(cx + r * 0.48, y); c.stroke();

  // 3. Altimeter
  cx += step; shell(cx, 'ALT FT');
  ndl(cx, r * 0.52, ((st.altFt % 10000) / 10000) * TAU, '#ffb85c', Math.max(2.6, r * 0.08));
  ndl(cx, r * 0.78, ((st.altFt % 1000) / 1000) * TAU, '#fff', Math.max(2, r * 0.05));
  txt(c, String(rnd(st.altFt)), cx, y + r * 0.56, fNum, '#7ae8ff', 'center');

  // 4. VSI
  cx += step; shell(cx, 'VSI');
  const v = cl(st.vsiFpm, -2000, 2000);
  ndl(cx, r * 0.74, -PI * 0.5 + (v / 2000) * PI * 0.78, v < -650 ? '#ff6459' : '#7ef2c8', Math.max(2.2, r * 0.06));
  txt(c, (st.vsiFpm >= 0 ? '+' : '') + rnd(st.vsiFpm / 10) * 10, cx, y + r * 0.56, fNum, '#d7ecf7', 'center');

  // 5. Heading + Cyan Guidance Bug
  cx += step; shell(cx, 'HDG');
  const brg = ((Math.atan2(sortie.destStrip.x - st.x, -(sortie.destStrip.z - st.z)) * 180) / PI + 360) % 360;
  c.save(); c.translate(cx, y); c.rotate(((brg - st.headingDeg) * PI) / 180); c.fillStyle = '#5ee0ff';
  c.beginPath(); c.moveTo(0, -r * 0.86); c.lineTo(-5, -r * 0.62); c.lineTo(5, -r * 0.62); c.closePath(); c.fill(); c.restore();
  c.fillStyle = '#ff9838'; c.fillRect(cx - 1.5, y - r * 0.88, 3, r * 0.25);
  txt(c, String(rnd(st.headingDeg) % 360).padStart(3, '0'), cx, y + r * 0.56, fNum, '#ffd166', 'center');

  // 6. Ice & Fuel Dual Arc
  cx += step; shell(cx, 'ICE/FL');
  const ice = cl(st.iceLoad, 0, 1), fl = cl(st.fuelKg / Math.max(1, st.startFuelKg), 0, 1);
  c.lineWidth = Math.max(4, r * 0.14);
  c.beginPath(); c.strokeStyle = ice > 0.5 ? '#ff5247' : '#5ee0ff'; c.arc(cx, y, r * 0.72, PI * 0.72, PI * (0.72 + ice * 0.56)); c.stroke();
  c.beginPath(); c.strokeStyle = fl < 0.2 ? '#ff5247' : '#ffbe4f'; c.arc(cx, y, r * 0.72, PI * 0.28 - fl * PI * 0.56, PI * 0.28); c.stroke();
  txt(c, `${rnd(ice * 100)}%`, cx, y + 4, fNum, '#7ae8ff', 'center');
  txt(c, `${rnd(st.fuelKg)}K`, cx, y + r * 0.56, fNum, '#ffcf6e', 'center');
}
