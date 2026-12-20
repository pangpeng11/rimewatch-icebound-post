// High-DPI 2D canvas renderer for Chase HUD, Cockpit Crisis canopy (with creeping windshield
// frost, riveted glareshield, moving yoke, lit de-ice switch), 6 warm-backlit analog dials
// with dynamic sliding red Vstall bug, vertical temperature layer strip, and live Dilemma Card.

import { SORTIE_CATALOG_STATS } from './sortie-generator.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"JetBrains Mono", "Consolas", monospace';

export function drawFlightHudAndCockpit(ctx, w, h, vm) {
  ctx.clearRect(0, 0, w, h);
  const { state, sortie, atmo, dilemma, cameraMode, showCoverBanner, toast, mouseSteer, paused } = vm;
  if (!state || !sortie) return;

  if (cameraMode === 'cockpit') {
    drawWindshieldFrost(ctx, w, h, state.windshieldFrost, state.iceLoad);
    drawCockpitCanopyAndPanel(ctx, w, h, state, sortie, atmo);
  }

  // Top primary telemetry bar (huge contrast numbers readable at thumbnail scale!)
  drawPrimaryTelemetryHeader(ctx, w, h, state, sortie, atmo, cameraMode, showCoverBanner);

  // Right-edge vertical temperature layer strip (Warm / Icing / Clear + live aircraft marker)
  drawTemperatureLayerStrip(ctx, w, h, state, sortie, atmo, cameraMode);

  // Live 3-way Icing Dilemma Card (Descend / Climb / Divert with live computed state numbers)
  if (dilemma && dilemma.active && cameraMode !== 'cockpit') {
    drawIcingDilemmaCard(ctx, w, h, dilemma, showCoverBanner);
  }

  // Left-side Stall-Margin Warning Tape & Job Discipline Card
  drawStallAndJobPanel(ctx, w, h, state, sortie, cameraMode, showCoverBanner);

  // Chase/Orbit bottom analog instrument cluster + boots bar
  if (cameraMode !== 'cockpit') {
    drawChaseInstrumentStrip(ctx, w, h, state, sortie, showCoverBanner);
  }

  // Cover showcase tagline + honest parametric stats ticker (on Title flyby / ?shot=cover)
  if (showCoverBanner) {
    drawCoverTaglineAndTicker(ctx, w, h, sortie, state);
  } else {
    drawCompactKeyHintBar(ctx, w, h, state, cameraMode, mouseSteer);
  }

  // Active flight warnings & toast banner
  if (state.warnings && state.warnings.length > 0 && !showCoverBanner) {
    drawWarningPills(ctx, w, h, state.warnings, cameraMode);
  }
  if (toast) {
    drawToast(ctx, w, h, toast);
  }
  if (paused) {
    ctx.fillStyle = 'rgba(7,14,24,0.52)';
    ctx.fillRect(0, 0, w, h);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPrimaryTelemetryHeader(ctx, w, h, state, sortie, atmo, cameraMode, isCover) {
  const stallDanger = !state.onGround && state.stallMarginKt < 11;
  const boxW = isCover ? 540 : 510;
  const boxH = isCover ? 92 : 76;
  const x = isCover ? w - boxW - 22 : (w - boxW) * 0.5;
  const y = 14;

  roundRect(ctx, x, y, boxW, boxH, 10);
  ctx.fillStyle = 'rgba(9, 18, 30, 0.86)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stallDanger ? '#ff5247' : '#56ccf2';
  ctx.stroke();

  const cols = [
    {
      label: `VSTALL ${Math.round(state.stallSpeedKt)} KT`,
      val: `${Math.round(state.airspeedKt)}`,
      unit: 'KT',
      col: stallDanger ? '#ff6459' : '#f4f9ff',
      subCol: stallDanger ? '#ff6459' : '#7ae8ff',
    },
    {
      label: `${atmo.layer} ${atmo.tempC >= 0 ? '+' : ''}${atmo.tempC.toFixed(1)}°C`,
      val: `${Math.round(state.altFt).toLocaleString('en-US')}`,
      unit: 'FT',
      col: atmo.layer === 'ICING' ? '#7ae8ff' : atmo.layer === 'WARM' ? '#ffcb6b' : '#f4f9ff',
      subCol: atmo.layer === 'ICING' ? '#5ee0ff' : '#ffcb6b',
    },
    {
      label: `DEST ${sortie.destStrip.code} · ${Math.round(state.fuelKg)}KG`,
      val: String(Math.round(state.headingDeg) % 360).padStart(3, '0'),
      unit: '°',
      col: '#ffd166',
      subCol: '#b7cee0',
    },
  ];

  const colW = boxW / 3;
  cols.forEach((c, i) => {
    const cx = x + i * colW + colW * 0.5;
    if (i > 0) {
      ctx.strokeStyle = 'rgba(130, 178, 215, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + i * colW, y + 10);
      ctx.lineTo(x + i * colW, y + boxH - 10);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = `900 ${isCover ? 38 : 32}px ${MONO}`;
    ctx.fillStyle = c.col;
    ctx.fillText(c.val + c.unit, cx, y + (isCover ? 48 : 42));
    ctx.font = `800 ${isCover ? 13 : 11}px ${FONT}`;
    ctx.fillStyle = c.subCol;
    ctx.fillText(c.label, cx, y + boxH - 12);
  });

  // Prominent Stall Margin Pill right below header
  if (!state.onGround || isCover) {
    const margin = Math.round(state.stallMarginKt);
    const pillW = 248;
    const pillH = 26;
    const px = x + 12;
    const py = y + boxH + 7;
    roundRect(ctx, px, py, pillW, pillH, 6);
    ctx.fillStyle = margin < 10 ? 'rgba(196, 36, 30, 0.94)' : margin < 18 ? 'rgba(196, 114, 18, 0.92)' : 'rgba(14, 34, 52, 0.88)';
    ctx.fill();
    ctx.strokeStyle = margin < 10 ? '#ff9b93' : '#5ee0ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `900 13px ${MONO}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`STALL MARGIN ${margin >= 0 ? '+' : ''}${margin} KT · ICE ${Math.round(state.iceLoad * 100)}%`, px + 10, py + 17);
  }
}

function drawTemperatureLayerStrip(ctx, w, h, state, sortie, atmo, cameraMode) {
  const f = sortie.front;
  const stripW = 86;
  const stripH = cameraMode === 'cockpit' ? 290 : 300;
  const x = w - stripW - 18;
  const y = cameraMode === 'cockpit' ? 114 : 154;
  const maxAlt = 4000;
  const altToY = (ft) => y + stripH - Math.max(0, Math.min(1, ft / maxAlt)) * stripH;

  roundRect(ctx, x - 6, y - 28, stripW + 12, stripH + 40, 10);
  ctx.fillStyle = 'rgba(8, 17, 29, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 178, 224, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `900 11px ${FONT}`;
  ctx.fillStyle = '#9fd8f5';
  ctx.fillText('TEMP LAYERS', x + stripW * 0.5, y - 10);

  // Draw bands: Clear / Warm Aloft / Icing Cloud / Warm Valley
  ctx.fillStyle = '#152d4a';
  ctx.fillRect(x, y, stripW, stripH);

  // Warm Aloft Inversion band if present
  if (f.warmAloftMinFt < 5000) {
    const yTop = altToY(maxAlt);
    const yBot = altToY(f.warmAloftMinFt);
    ctx.fillStyle = 'rgba(245, 165, 52, 0.42)';
    ctx.fillRect(x, yTop, stripW, yBot - yTop);
    ctx.fillStyle = '#ffd580';
    ctx.font = `800 10px ${FONT}`;
    ctx.fillText(`WARM +${f.aloftTempC.toFixed(0)}°C`, x + stripW * 0.5, (yTop + yBot) * 0.5 + 4);
  } else {
    ctx.fillStyle = '#8db4d6';
    ctx.font = `800 10px ${FONT}`;
    ctx.fillText('CLEAR TOPS', x + stripW * 0.5, y + 20);
  }

  // Freezing Icing Cloud Band (high-contrast cyan with frost hatch)
  const yIceTop = altToY(f.icingTopFt);
  const yIceBot = altToY(f.icingBaseFt);
  ctx.fillStyle = 'rgba(72, 202, 245, 0.46)';
  ctx.fillRect(x, yIceTop, stripW, yIceBot - yIceTop);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, yIceTop, stripW, yIceBot - yIceTop);
  ctx.clip();
  ctx.strokeStyle = 'rgba(220, 248, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let d = -stripH; d < stripW + stripH; d += 12) {
    ctx.beginPath();
    ctx.moveTo(x + d, yIceTop);
    ctx.lineTo(x + d - 40, yIceBot);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#6ce5ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, yIceTop, stripW, yIceBot - yIceTop);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 11px ${FONT}`;
  ctx.fillText('ICING BAND', x + stripW * 0.5, (yIceTop + yIceBot) * 0.5 - 2);
  ctx.font = `800 10px ${MONO}`;
  ctx.fillStyle = '#d4f6ff';
  ctx.fillText(`${f.icingPeakTempC.toFixed(0)}°C RIME`, x + stripW * 0.5, (yIceTop + yIceBot) * 0.5 + 12);

  // Warm Valley Band near sea level
  if (f.surfaceTempC >= 0.4) {
    const yWTop = altToY(f.warmLowMaxFt);
    const yWBot = altToY(0);
    ctx.fillStyle = 'rgba(242, 169, 60, 0.48)';
    ctx.fillRect(x, yWTop, stripW, yWBot - yWTop);
    ctx.fillStyle = '#ffe099';
    ctx.font = `900 10px ${FONT}`;
    ctx.fillText(`WARM +${f.surfaceTempC.toFixed(0)}°C`, x + stripW * 0.5, (yWTop + yWBot) * 0.5 + 4);
  } else {
    ctx.fillStyle = '#9cb8d4';
    ctx.font = `800 10px ${FONT}`;
    ctx.fillText(`COLD ${f.surfaceTempC.toFixed(0)}°C`, x + stripW * 0.5, y + stripH - 12);
  }

  // Aircraft live altitude pointer inside the layer strip
  const py = altToY(state.altFt);
  ctx.fillStyle = '#ff5c38';
  ctx.beginPath();
  ctx.moveTo(x - 10, py - 7);
  ctx.lineTo(x + 6, py);
  ctx.lineTo(x - 10, py + 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, py);
  ctx.lineTo(x + stripW, py);
  ctx.stroke();

  ctx.font = `900 10px ${MONO}`;
  ctx.fillStyle = '#ffe38f';
  ctx.fillText(`${Math.round(state.altFt)} FT`, x + stripW * 0.5, y + stripH + 9);
}

function drawIcingDilemmaCard(ctx, w, h, dilemma, isCover) {
  const cardW = isCover ? 378 : 344;
  const rowH = isCover ? 64 : 58;
  const cardH = 44 + dilemma.options.length * (rowH + 7) + 8;
  const x = w - cardW - 116;
  const y = isCover ? 152 : 114;

  roundRect(ctx, x, y, cardW, cardH, 10);
  ctx.fillStyle = 'rgba(10, 19, 32, 0.92)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = dilemma.severity === 'SEVERE' ? '#ff4d42' : '#5ee0ff';
  ctx.stroke();

  // Header bar
  roundRect(ctx, x + 2, y + 2, cardW - 4, 34, 8);
  ctx.fillStyle = dilemma.severity === 'SEVERE' ? 'rgba(186, 36, 30, 0.85)' : 'rgba(20, 92, 134, 0.85)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = `900 14px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`RIME ${dilemma.icePct}% · DECIDE ESCAPE [1/2/3]`, x + 12, y + 24);

  dilemma.options.forEach((opt, i) => {
    const ry = y + 43 + i * (rowH + 7);
    const selected = dilemma.selectedKey === opt.key;
    roundRect(ctx, x + 9, ry, cardW - 18, rowH, 7);
    ctx.fillStyle = selected ? 'rgba(232, 108, 44, 0.34)' : 'rgba(22, 38, 56, 0.86)';
    ctx.fill();
    ctx.lineWidth = selected ? 2.5 : 1.2;
    ctx.strokeStyle = selected ? '#ffbe55' : opt.caution ? 'rgba(255, 110, 92, 0.65)' : 'rgba(110, 185, 224, 0.45)';
    ctx.stroke();

    // Key badge
    roundRect(ctx, x + 16, ry + 11, 26, 26, 5);
    ctx.fillStyle = selected ? '#ff9d3b' : '#25425e';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = `900 15px ${MONO}`;
    ctx.fillStyle = selected ? '#0d1520' : '#ffffff';
    ctx.fillText(String(opt.key), x + 29, ry + 29);

    ctx.textAlign = 'left';
    ctx.font = `900 13px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(opt.title, x + 50, ry + 20);

    ctx.font = `800 12px ${MONO}`;
    ctx.fillStyle = opt.caution ? '#ff8b7d' : '#7ef2c8';
    ctx.fillText(opt.metricPrimary, x + 50, ry + 38);

    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = '#c4daeb';
    ctx.fillText(opt.metricSecondary, x + 50, ry + 54);
  });
}

function drawStallAndJobPanel(ctx, w, h, state, sortie, cameraMode, isCover) {
  if (isCover) return; // Cover puts bold RIMEWATCH title & tagline on top-left instead!
  const x = 16;
  const y = 14;
  const bw = 278;
  const bh = cameraMode === 'cockpit' ? 104 : 118;

  roundRect(ctx, x, y, bw, bh, 10);
  ctx.fillStyle = 'rgba(9, 18, 30, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(112, 178, 220, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `900 12px ${MONO}`;
  ctx.fillStyle = '#ff9c47';
  ctx.fillText(`SORTIE #${sortie.id} · ${sortie.job.name.toUpperCase()}`, x + 12, y + 22);

  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = '#eef6fc';
  ctx.fillText(`${sortie.originStrip.code} → ${sortie.destStrip.name} (${sortie.destStrip.surface.toUpperCase()})`, x + 12, y + 40);

  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = '#9ec7e3';
  ctx.fillText(sortie.job.short + ' · ' + sortie.front.short, x + 12, y + 58);

  const distDestNm = Math.hypot(sortie.destStrip.x - state.x, sortie.destStrip.z - state.z) / 1852;
  const bearing = ((Math.atan2(sortie.destStrip.x - state.x, -(sortie.destStrip.z - state.z)) * 180) / Math.PI + 360) % 360;
  ctx.font = `800 12px ${MONO}`;
  ctx.fillStyle = '#7ef2c8';
  ctx.fillText(`DEST ${distDestNm.toFixed(1)} NM · BRG ${String(Math.round(bearing)).padStart(3, '0')}°`, x + 12, y + 78);

  ctx.fillStyle = state.deiceCyclesLeft <= 1 ? '#ff7066' : '#6ce5ff';
  const bootTxt = state.bootActiveTimer > 0
    ? `BOOTS INFLATING (${state.bootActiveTimer.toFixed(1)}s)`
    : `BOOTS ${state.deiceCyclesLeft}/${state.deiceCyclesMax} · [B] SHED ICE`;
  ctx.fillText(bootTxt, x + 12, y + 98);
}

function drawChaseInstrumentStrip(ctx, w, h, state, sortie, isCover) {
  const r = isCover ? 40 : 35;
  const gap = isCover ? 92 : 82;
  const totalW = gap * 6 + 18;
  const startX = 24;
  const baseY = isCover ? h - 86 : h - 78;

  roundRect(ctx, startX - 10, baseY - r - 14, totalW, r * 2 + 24, 12);
  ctx.fillStyle = 'rgba(10, 18, 28, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 178, 212, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const cx0 = startX + r + 2;
  drawAirspeedDial(ctx, cx0, baseY, r, state);
  drawAttitudeDial(ctx, cx0 + gap, baseY, r, state);
  drawAltimeterDial(ctx, cx0 + gap * 2, baseY, r, state);
  drawVsiDial(ctx, cx0 + gap * 3, baseY, r, state);
  drawHeadingDial(ctx, cx0 + gap * 4, baseY, r, state, sortie);
  drawIceFuelDial(ctx, cx0 + gap * 5, baseY, r, state);

  // De-ice boot status card beside dials
  const bx = startX + totalW + 8;
  const bw = isCover ? 228 : 204;
  const bh = r * 2 + 24;
  roundRect(ctx, bx, baseY - r - 14, bw, bh, 12);
  ctx.fillStyle = state.bootActiveTimer > 0 ? 'rgba(20, 96, 130, 0.94)' : 'rgba(12, 22, 34, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = state.bootActiveTimer > 0 ? '#7ef2ff' : '#e87935';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `900 13px ${FONT}`;
  ctx.fillStyle = state.bootActiveTimer > 0 ? '#7ef2ff' : '#ffd166';
  ctx.fillText(state.bootActiveTimer > 0 ? 'DE-ICE BOOTS: SHEDDING!' : `DE-ICE [B] · ${state.deiceCyclesLeft}/${state.deiceCyclesMax} LEFT`, bx + 12, baseY - 22);

  // Ice load meter bar
  const barW = bw - 24;
  ctx.fillStyle = '#182b3f';
  ctx.fillRect(bx + 12, baseY - 11, barW, 13);
  ctx.fillStyle = state.iceLoad > 0.5 ? '#ff594f' : '#5ee0ff';
  ctx.fillRect(bx + 12, baseY - 11, barW * Math.min(1, state.iceLoad), 13);
  ctx.strokeStyle = '#9adcf5';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 12, baseY - 11, barW, 13);

  ctx.font = `800 11px ${MONO}`;
  ctx.fillStyle = '#eef6fc';
  ctx.fillText(`RIME ${Math.round(state.iceLoad * 100)}% · THR ${Math.round(state.throttle * 100)}% · FLP ${state.flaps * 15}°`, bx + 12, baseY + 18);
  ctx.fillStyle = '#9ec7e3';
  ctx.fillText(`G ${state.gLoad.toFixed(1)} · BOOT HLTH ${Math.round(state.bootHealthPct)}%`, bx + 12, baseY + 34);
}

function drawCoverTaglineAndTicker(ctx, w, h, sortie, state) {
  // Bold top-left RIMEWATCH title & hook tagline — unmistakable at 768x480 contact sheet!
  const px = 22;
  const py = 14;
  roundRect(ctx, px, py, 560, 108, 12);
  ctx.fillStyle = 'rgba(8, 17, 29, 0.86)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(116, 214, 248, 0.65)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `900 17px ${MONO}`;
  ctx.fillStyle = '#6be5ff';
  ctx.fillText(`RIMEWATCH · SORTIE #${sortie.id} · ${sortie.airframe.name.toUpperCase()}`, px + 16, py + 26);

  ctx.font = `900 34px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('THE ICE IS FLYING THE PLANE.', px + 16, py + 66);

  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = '#ffbe5c';
  ctx.fillText(`WING ICE RAISES STALL SPEED (${Math.round(state.stallSpeedKt)} KT) · DESCEND, CLIMB OR DIVERT`, px + 16, py + 92);

  // Full-width bottom honest stats ticker derived straight from SORTIE_CATALOG_STATS
  const th = 32;
  ctx.fillStyle = 'rgba(7, 14, 24, 0.94)';
  ctx.fillRect(0, h - th, w, th);
  ctx.fillStyle = '#5ee0ff';
  ctx.fillRect(0, h - th, w, 2);

  const s = SORTIE_CATALOG_STATS;
  const ticker = `${s.totalSorties.toLocaleString('en-US')} SORTIES  ·  ${s.strips} FJORD STRIPS  ·  ${s.jobs} JOB KINDS  ·  ${s.airframes} AIRCRAFT  ·  ${s.fronts} WEATHER FRONTS  ·  ${s.startStates} START STATES  ·  ${s.totalMedals.toLocaleString('en-US')} MEDALS`;
  ctx.textAlign = 'center';
  ctx.font = `900 14px ${MONO}`;
  ctx.fillStyle = '#edf7ff';
  ctx.fillText(ticker, w * 0.5, h - 10);
}

function drawCompactKeyHintBar(ctx, w, h, state, cameraMode, mouseSteer) {
  ctx.fillStyle = 'rgba(7, 14, 24, 0.8)';
  ctx.fillRect(0, h - 24, w, 24);
  ctx.textAlign = 'center';
  ctx.font = `700 11px ${MONO}`;
  ctx.fillStyle = '#b9d4e8';
  ctx.fillText(
    `[W/S] THR  [ARROWS/AD] FLY  [Q/E] RUDDER  [B/SPACE] DE-ICE BOOTS  [1/2/3] ESCAPE  [F] FLAPS  [G] GEAR  [X] BRAKE  [L] LIGHTS  [C] CAM:${cameraMode.toUpperCase()}  [V] MOUSE:${mouseSteer ? 'ON' : 'OFF'}  [H] HELP`,
    w * 0.5,
    h - 8
  );
}

function drawWarningPills(ctx, w, h, warnings, cameraMode) {
  const y = cameraMode === 'cockpit' ? 104 : 118;
  warnings.slice(0, 3).forEach((txt, i) => {
    const pw = Math.max(210, txt.length * 9.5 + 24);
    const px = (w - pw) * 0.5;
    const py = y + i * 30;
    roundRect(ctx, px, py, pw, 25, 6);
    ctx.fillStyle = txt.includes('STALL') || txt.includes('HEAVY') ? 'rgba(201, 36, 30, 0.92)' : 'rgba(184, 108, 18, 0.9)';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = `900 13px ${MONO}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(txt, w * 0.5, py + 17);
  });
}

function drawToast(ctx, w, h, toast) {
  const tw = Math.min(540, toast.length * 10 + 36);
  roundRect(ctx, (w - tw) * 0.5, h - 148, tw, 34, 8);
  ctx.fillStyle = 'rgba(14, 34, 54, 0.94)';
  ctx.fill();
  ctx.strokeStyle = '#6be5ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(toast, w * 0.5, h - 126);
}

// ---- COCKPIT CRISIS OVERLAY (creeping windshield frost, riveted panel, 6 huge dials, de-ice switch, yoke) ----

function drawWindshieldFrost(ctx, w, h, frost, iceLoad) {
  const amt = Math.max(0.08, Math.min(1, Math.max(frost, iceLoad * 0.95)));
  const reachX = w * (0.08 + amt * 0.23);
  const reachY = h * (0.06 + amt * 0.16);

  // Cold frosty vignette gradient around canopy borders
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.34, Math.min(w, h) * (0.38 - amt * 0.14), w * 0.5, h * 0.38, w * 0.64);
  grad.addColorStop(0, 'rgba(210, 242, 255, 0)');
  grad.addColorStop(0.65, `rgba(195, 234, 255, ${amt * 0.22})`);
  grad.addColorStop(1, `rgba(232, 248, 255, ${0.28 + amt * 0.55})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h * 0.68);

  // Jagged crystalline frost needles creeping inward from top, left, and right windshield edges
  ctx.save();
  ctx.fillStyle = `rgba(228, 246, 255, ${0.28 + amt * 0.46})`;
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 + amt * 0.45})`;
  ctx.lineWidth = 1.4;

  // Left & Right edge frost teeth
  for (const side of [-1, 1]) {
    const baseX = side < 0 ? 0 : w;
    ctx.beginPath();
    ctx.moveTo(baseX, 0);
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const py = (i / steps) * h * 0.66;
      const tooth = (0.45 + 0.55 * Math.abs(Math.sin(i * 2.3 + side))) * reachX * (1 - 0.32 * Math.sin((i / steps) * Math.PI));
      ctx.lineTo(baseX - side * tooth, py);
    }
    ctx.lineTo(baseX, h * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Top canopy frost fringe
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 0; i <= 22; i++) {
    const px = (i / 22) * w;
    const drop = (0.35 + 0.65 * Math.abs(Math.cos(i * 1.9))) * reachY;
    ctx.lineTo(px, drop);
  }
  ctx.lineTo(w, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCockpitCanopyAndPanel(ctx, w, h, state, sortie, atmo) {
  const dashTop = Math.round(h * 0.575);

  // Riveted aluminum windshield pillars + center mullion + overhead brow
  ctx.fillStyle = '#18212b';
  ctx.fillRect(0, 0, w, 16);
  // Left & Right A-pillars
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(54, 0); ctx.lineTo(28, dashTop); ctx.lineTo(0, dashTop); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0); ctx.lineTo(w - 54, 0); ctx.lineTo(w - 28, dashTop); ctx.lineTo(w, dashTop); ctx.closePath(); ctx.fill();
  // Slim center compass post
  ctx.fillStyle = '#1b242f';
  ctx.fillRect(w * 0.5 - 7, 0, 14, dashTop);

  // Glare shield lip & weathered steel instrument panel
  const panelGrad = ctx.createLinearGradient(0, dashTop, 0, h);
  panelGrad.addColorStop(0, '#2a3440');
  panelGrad.addColorStop(0.08, '#1b232d');
  panelGrad.addColorStop(1, '#10161d');
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.moveTo(0, dashTop + 14);
  ctx.quadraticCurveTo(w * 0.5, dashTop - 22, w, dashTop + 14);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4c5f73';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Panel rivets & warm weathered metallic plate behind gauges
  const plateX = Math.round(w * 0.14);
  const plateW = Math.round(w * 0.72);
  const plateY = dashTop + 14;
  const plateH = h - dashTop - 36;
  roundRect(ctx, plateX, plateY, plateW, plateH, 12);
  ctx.fillStyle = '#202a36';
  ctx.fill();
  ctx.strokeStyle = '#4f6478';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 6 giant backlit analog gauges across the bush-plane panel (sharp even at 256px!)
  const r = Math.min(64, Math.floor((plateW - 210) / 12.6));
  const rowY = plateY + Math.min(82, plateH * 0.44);
  const gStartX = plateX + r + 24;
  const gStep = r * 2 + 18;

  drawAirspeedDial(ctx, gStartX, rowY, r, state);
  drawAttitudeDial(ctx, gStartX + gStep, rowY, r, state);
  drawAltimeterDial(ctx, gStartX + gStep * 2, rowY, r, state);
  drawVsiDial(ctx, gStartX + gStep * 3, rowY, r, state);
  drawHeadingDial(ctx, gStartX + gStep * 4, rowY, r, state, sortie);
  drawIceFuelDial(ctx, gStartX + gStep * 5, rowY, r, state);

  // Illuminated DE-ICE BOOTS Master Switch + Annunciator Lamp (far right of cockpit panel)
  const swX = plateX + plateW - 166;
  const swY = plateY + 14;
  const swW = 150;
  const swH = 112;
  roundRect(ctx, swX, swY, swW, swH, 9);
  ctx.fillStyle = state.bootActiveTimer > 0 ? '#164c6b' : '#2c1c1e';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = state.bootActiveTimer > 0 ? '#7ef2ff' : '#ff6b4a';
  ctx.stroke();

  // Glowing warning lamp
  ctx.beginPath();
  ctx.arc(swX + 26, swY + 26, 11, 0, Math.PI * 2);
  ctx.fillStyle = state.bootActiveTimer > 0 ? '#69f0ff' : state.iceLoad > 0.25 ? '#ff4a3d' : '#ffaa3b';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `900 13px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('DE-ICE BOOTS', swX + 44, swY + 24);
  ctx.font = `800 11px ${MONO}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(state.bootActiveTimer > 0 ? 'CYCLING ON' : 'PRESS [B]', swX + 44, swY + 40);

  // Toggle lever graphic
  roundRect(ctx, swX + 16, swY + 56, swW - 32, 42, 6);
  ctx.fillStyle = state.bootActiveTimer > 0 ? '#32c8f0' : '#d94826';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = `900 14px ${MONO}`;
  ctx.fillStyle = '#09131e';
  ctx.fillText(`CYCLES ${state.deiceCyclesLeft}/${state.deiceCyclesMax}`, swX + swW * 0.5, swY + 75);
  ctx.font = `800 11px ${MONO}`;
  ctx.fillText(`ICE ${Math.round(state.iceLoad * 100)}% · OAT ${atmo.tempC.toFixed(0)}°C`, swX + swW * 0.5, swY + 91);

  // Left cockpit Throttle / Flaps Quadrant + Stall Margin Vertical Tape
  const qx = 20;
  const qy = dashTop + 26;
  roundRect(ctx, qx, qy, 134, 152, 8);
  ctx.fillStyle = 'rgba(14, 22, 33, 0.92)';
  ctx.fill();
  ctx.strokeStyle = '#ff6b4a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `900 12px ${FONT}`;
  ctx.fillStyle = '#ffbe55';
  ctx.fillText('STALL MARGIN', qx + 67, qy + 20);
  const mgn = Math.round(state.stallMarginKt);
  ctx.font = `900 32px ${MONO}`;
  ctx.fillStyle = mgn < 10 ? '#ff594f' : '#7ef2c8';
  ctx.fillText(`${mgn >= 0 ? '+' : ''}${mgn}`, qx + 67, qy + 56);
  ctx.font = `800 11px ${MONO}`;
  ctx.fillStyle = '#cde6f7';
  ctx.fillText(`KT ABOVE VSTALL`, qx + 67, qy + 74);
  ctx.fillStyle = '#ff8b7d';
  ctx.fillText(`VSTALL ${Math.round(state.stallSpeedKt)} KT`, qx + 67, qy + 96);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`THR ${Math.round(state.throttle * 100)}% · FLP ${state.flaps * 15}°`, qx + 67, qy + 118);
  ctx.fillStyle = state.buffet > 0.2 ? '#ff594f' : '#80c4e8';
  ctx.fillText(state.buffet > 0.2 ? 'BUFFET ACTIVE!' : `BOOT ${Math.round(state.bootHealthPct)}%`, qx + 67, qy + 138);

  // Articulated bush-plane Control Yoke at bottom center (rotates with roll & vibrates with buffet!)
  const yokeX = w * 0.36;
  const yokeY = h - 38 + state.controlElevator * 16 + (state.buffet > 0.1 ? Math.sin(performance.now() * 0.06) * state.buffet * 5 : 0);
  ctx.save();
  ctx.translate(yokeX, yokeY);
  ctx.rotate(state.controlAileron * 0.42);
  ctx.strokeStyle = '#11161d';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-76, -34);
  ctx.quadraticCurveTo(-76, 10, 0, 10);
  ctx.quadraticCurveTo(76, 10, 76, -34);
  ctx.stroke();
  ctx.strokeStyle = '#384654';
  ctx.lineWidth = 6;
  ctx.stroke();
  // Leather glove grips
  ctx.fillStyle = '#6e452b';
  roundRect(ctx, -87, -42, 22, 42, 8); ctx.fill();
  roundRect(ctx, 65, -42, 22, 42, 8); ctx.fill();
  ctx.restore();
}

// ---- SHARED WARM-BACKLIT ANALOG DIALS (reused cleanly in Chase & Cockpit!) ----

function drawDialShell(ctx, cx, cy, r, title) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#111820';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, r * 0.08);
  ctx.strokeStyle = '#5f7388';
  ctx.stroke();

  // Warm backlit face rim
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  ctx.fillStyle = '#17222e';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(8, Math.round(r * 0.22))}px ${FONT}`;
  ctx.fillStyle = '#ffb85c';
  ctx.fillText(title, cx, cy - r * 0.36);
  ctx.restore();
}

function drawNeedle(ctx, cx, cy, len, angleRad, color = '#ffffff', width = 2.6) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, len * 0.22);
  ctx.lineTo(0, -len);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(3, width * 1.4), 0, Math.PI * 2);
  ctx.fillStyle = '#d4dee8';
  ctx.fill();
  ctx.restore();
}

function drawAirspeedDial(ctx, cx, cy, r, state) {
  drawDialShell(ctx, cx, cy, r, 'IAS KT');
  const mapKt = (kt) => ((Math.max(20, Math.min(160, kt)) - 20) / 140) * Math.PI * 1.65 - Math.PI * 0.825;

  // Dynamic RED ICE-STALL ZONE expanding as Vstall rises!
  const aMin = mapKt(20) - Math.PI / 2;
  const aStall = mapKt(state.stallSpeedKt) - Math.PI / 2;
  const aMax = mapKt(145) - Math.PI / 2;

  ctx.lineWidth = Math.max(4, r * 0.13);
  ctx.beginPath();
  ctx.strokeStyle = '#2ecc71';
  ctx.arc(cx, cy, r * 0.78, aStall, aMax);
  ctx.stroke();

  ctx.beginPath();
  ctx.strokeStyle = '#ff473d';
  ctx.arc(cx, cy, r * 0.78, aMin, aStall);
  ctx.stroke();

  // Moving red Vstall bug marker
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(mapKt(state.stallSpeedKt));
  ctx.fillStyle = '#ff473d';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.64);
  ctx.lineTo(-4.5, -r * 0.9);
  ctx.lineTo(4.5, -r * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawNeedle(ctx, cx, cy, r * 0.76, mapKt(state.airspeedKt), '#ffffff', Math.max(2.2, r * 0.06));
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(9, Math.round(r * 0.27))}px ${MONO}`;
  ctx.fillStyle = state.stallMarginKt < 10 ? '#ff6961' : '#ffffff';
  ctx.fillText(String(Math.round(state.airspeedKt)), cx, cy + r * 0.56);
}

function drawAttitudeDial(ctx, cx, cy, r, state) {
  drawDialShell(ctx, cx, cy, r, '');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-state.rollRad);
  const py = Math.max(-r * 0.6, Math.min(r * 0.6, state.pitchRad * r * 1.4));
  ctx.fillStyle = '#24669c';
  ctx.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 1.5 + py);
  ctx.fillStyle = '#594230';
  ctx.fillRect(-r * 1.5, py, r * 3, r * 1.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, py);
  ctx.lineTo(r, py);
  ctx.stroke();
  ctx.restore();

  // Fixed miniature orange aircraft reference bar
  ctx.strokeStyle = '#ff9838';
  ctx.lineWidth = Math.max(2.5, r * 0.08);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.48, cy);
  ctx.lineTo(cx - r * 0.14, cy);
  ctx.moveTo(cx + r * 0.14, cy);
  ctx.lineTo(cx + r * 0.48, cy);
  ctx.stroke();
}

function drawAltimeterDial(ctx, cx, cy, r, state) {
  drawDialShell(ctx, cx, cy, r, 'ALT FT');
  const a100 = ((state.altFt % 1000) / 1000) * Math.PI * 2;
  const a1000 = ((state.altFt % 10000) / 10000) * Math.PI * 2;
  drawNeedle(ctx, cx, cy, r * 0.52, a1000, '#ffb85c', Math.max(2.6, r * 0.08));
  drawNeedle(ctx, cx, cy, r * 0.78, a100, '#ffffff', Math.max(2.0, r * 0.05));
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(8, Math.round(r * 0.24))}px ${MONO}`;
  ctx.fillStyle = '#7ae8ff';
  ctx.fillText(String(Math.round(state.altFt)), cx, cy + r * 0.56);
}

function drawVsiDial(ctx, cx, cy, r, state) {
  drawDialShell(ctx, cx, cy, r, 'VSI');
  const clamped = Math.max(-2000, Math.min(2000, state.vsiFpm));
  const ang = -Math.PI * 0.5 + (clamped / 2000) * Math.PI * 0.78;
  drawNeedle(ctx, cx, cy, r * 0.74, ang, clamped < -650 ? '#ff6459' : '#7ef2c8', Math.max(2.2, r * 0.06));
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(8, Math.round(r * 0.23))}px ${MONO}`;
  ctx.fillStyle = '#d7ecf7';
  const sign = state.vsiFpm >= 0 ? '+' : '';
  ctx.fillText(sign + Math.round(state.vsiFpm / 10) * 10, cx, cy + r * 0.56);
}

function drawHeadingDial(ctx, cx, cy, r, state, sortie) {
  drawDialShell(ctx, cx, cy, r, 'HDG');
  const destBrg = ((Math.atan2(sortie.destStrip.x - state.x, -(sortie.destStrip.z - state.z)) * 180) / Math.PI + 360) % 360;
  const relRad = ((destBrg - state.headingDeg) * Math.PI) / 180;

  // Cyan destination heading bug on compass rim
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(relRad);
  ctx.fillStyle = '#5ee0ff';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.86);
  ctx.lineTo(-5, -r * 0.62);
  ctx.lineTo(5, -r * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Lubber line + numeric heading
  ctx.fillStyle = '#ff9838';
  ctx.fillRect(cx - 1.5, cy - r * 0.88, 3, r * 0.25);
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(9, Math.round(r * 0.28))}px ${MONO}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(String(Math.round(state.headingDeg) % 360).padStart(3, '0'), cx, cy + r * 0.56);
}

function drawIceFuelDial(ctx, cx, cy, r, state) {
  drawDialShell(ctx, cx, cy, r, 'ICE/FL');
  const iceFrac = Math.max(0, Math.min(1, state.iceLoad));
  const fuelFrac = Math.max(0, Math.min(1, state.fuelKg / Math.max(1, state.startFuelKg)));

  // Left cyan-red Ice arc
  ctx.lineWidth = Math.max(4, r * 0.14);
  ctx.beginPath();
  ctx.strokeStyle = iceFrac > 0.5 ? '#ff5247' : '#5ee0ff';
  ctx.arc(cx, cy, r * 0.72, Math.PI * 0.72, Math.PI * (0.72 + iceFrac * 0.56));
  ctx.stroke();

  // Right amber Fuel arc
  ctx.beginPath();
  ctx.strokeStyle = fuelFrac < 0.2 ? '#ff5247' : '#ffbe4f';
  ctx.arc(cx, cy, r * 0.72, Math.PI * 0.28 - fuelFrac * Math.PI * 0.56, Math.PI * 0.28);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(8, Math.round(r * 0.24))}px ${MONO}`;
  ctx.fillStyle = '#7ae8ff';
  ctx.fillText(`${Math.round(iceFrac * 100)}%`, cx, cy + 4);
  ctx.fillStyle = '#ffcf6e';
  ctx.fillText(`${Math.round(state.fuelKg)}K`, cx, cy + r * 0.56);
}
