// Persistent winter-season campaign state, hangar MTOW weight-and-balance calculator
// (fuel vs cargo vs de-ice fluid vs boot repair), purse economy, medals, and debrief.
import { AIRFRAMES, SORTIE_CATALOG_STATS, encodeSortieId } from './sortie-generator.js';
import { getIcingAerodynamicEffects } from './icing-and-layers.js';
import { evaluateJobDiscipline } from './flight-model.js';

const KEY = 'rimewatch_campaign_v1', rnd = Math.round, cl = (v, a, b) => Math.max(a, Math.min(b, v));

export function createDefaultCampaign() {
  const fleet = {};
  for (const af of AIRFRAMES) fleet[af.id] = { bootHealthPct: af.id === 'twin' ? 76 : af.id === 'skiplane' ? 84 : 92, airframeWearPct: 96, sortiesFlown: 0 };
  return { day: 6, purseKr: 1420, flightHours: 11.4, iceReportsLogged: 7, selectedSortieId: encodeSortieId(5, 0, 0, 0, 0), completedMedals: {}, fleet, loadout: { fuelKg: 170, cargoKg: 190, deiceFluidL: 16 } };
}

export function loadCampaign() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY); if (!raw) return createDefaultCampaign();
    const p = JSON.parse(raw), b = createDefaultCampaign();
    return { ...b, ...p, fleet: { ...b.fleet, ...(p.fleet || {}) }, loadout: { ...b.loadout, ...(p.loadout || {}) }, completedMedals: p.completedMedals || {} };
  } catch { return createDefaultCampaign(); }
}

export function saveCampaign(c) { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(c)); } catch {} }

export function clampLoadoutForSortie(l, sortie) {
  const af = sortie.airframe;
  return { fuelKg: cl(rnd(l.fuelKg), 40, af.maxFuelKg), cargoKg: cl(rnd(l.cargoKg), Math.min(af.maxCargoKg, sortie.job.cargoReqKg), af.maxCargoKg), deiceFluidL: cl(rnd(l.deiceFluidL), 0, af.maxFluidL) };
}

export function computeLoadoutPerformance(sortie, rawL, c) {
  const af = sortie.airframe, cond = c.fleet[af.id] || { bootHealthPct: 90 }, l = clampLoadoutForSortie(rawL, sortie);
  const fluidKg = rnd(l.deiceFluidL * 0.9), grossWeightKg = af.emptyKg + l.fuelKg + l.cargoKg + fluidKg, weightMarginKg = af.maxGrossKg - grossWeightKg;
  const wR = grossWeightKg / af.maxGrossKg, clean = getIcingAerodynamicEffects(0, af.stallKt, wR, 1), iced = getIcingAerodynamicEffects(0.45, af.stallKt, wR, 1);
  const routeFuelKg = rnd(((sortie.distNm / af.cruiseKt) * 60 + 4.5) * af.fuelBurnKgMin * (0.9 + 0.16 * wR));
  const bonusCargoKg = Math.max(0, l.cargoKg - sortie.job.cargoReqKg), bonusFreightPay = rnd(bonusCargoKg * 0.85);
  const consumableCostKr = rnd(l.fuelKg * 0.45 + l.deiceFluidL * 3.5), bootHealthPct = rnd(cond.bootHealthPct);
  return {
    loadout: l, fluidKg, grossWeightKg, maxGrossKg: af.maxGrossKg, weightMarginKg, overweight: weightMarginKg < 0, weightPct: rnd(wR * 100),
    cleanStallKt: rnd(clean.levelStallKt), icedStallKt: rnd(iced.levelStallKt),
    climbCleanFpm: rnd(af.climbFpm * (1.08 - 0.22 * wR)), climbIcedFpm: rnd(af.climbFpm * 0.62 * (1.08 - 0.22 * wR) - 65),
    routeFuelKg, fuelReserveKg: l.fuelKg - routeFuelKg, rangeNm: rnd((l.fuelKg / af.fuelBurnKgMin) * (af.cruiseKt / 60)),
    deiceCycles: Math.min(af.maxCycles, Math.floor(l.deiceFluidL / (af.deiceType === 'alcohol' ? 4.5 : 2))), maxCycles: af.maxCycles,
    bootHealthPct, bootRepairCostKr: rnd(Math.max(0, 100 - bootHealthPct) * 4.5), bonusCargoKg, bonusFreightPay, consumableCostKr,
    projectedNetKr: sortie.payEstimate + bonusFreightPay - consumableCostKr,
  };
}

export function applyBootRepair(c, afId) {
  const cond = c.fleet[afId]; if (!cond) return { ok: false, msg: 'Unknown airframe' };
  const cost = rnd(Math.max(0, 100 - rnd(cond.bootHealthPct)) * 4.5);
  if (!cost) return { ok: false, msg: 'Boots already 100%' };
  if (c.purseKr < cost) return { ok: false, msg: `Need ${cost} Kr` };
  c.purseKr -= cost; cond.bootHealthPct = 100; cond.airframeWearPct = Math.min(100, cond.airframeWearPct + 10); saveCampaign(c);
  return { ok: true, cost, msg: `Boots patched to 100% (-${cost} Kr)` };
}

export function settleSortieDebrief(c, sortie, st, perf) {
  const cond = c.fleet[sortie.airframe.id], discipline = evaluateJobDiscipline(st, sortie), layersCount = Object.values(st.layersCrossed || {}).filter(Boolean).length;
  let medal = 0, medalLabel = 'NO MEDAL', grossPay = 0, repairPenalty = 0;
  if (st.phase === 'LANDED') {
    grossPay = sortie.payEstimate + perf.bonusFreightPay;
    const inT = st.elapsedSec <= sortie.job.targetSec, clean = st.minStallMarginAirborneKt >= 6 && st.touchdownFpm <= 320;
    if (discipline.passed && inT && clean) { medal = 3; medalLabel = 'GOLD MEDAL'; grossPay = rnd(grossPay * 1.25); }
    else if (discipline.passed || inT) { medal = 2; medalLabel = 'SILVER MEDAL'; grossPay = rnd(grossPay * 1.1); }
    else { medal = 1; medalLabel = 'BRONZE MEDAL'; }
  } else if (st.phase === 'DIVERTED') { grossPay = rnd(sortie.payEstimate * 0.35); medalLabel = 'SAFE DIVERSION'; }
  else { repairPenalty = 260; medalLabel = 'AIRFRAME DAMAGED'; }

  const iceReportBonus = layersCount >= 2 ? 55 : 20, netPay = grossPay + iceReportBonus - perf.consumableCostKr - repairPenalty;
  c.day += 1; c.purseKr = Math.max(150, c.purseKr + netPay); c.flightHours = rnd((c.flightHours + st.elapsedSec / 3600) * 10) / 10;
  c.iceReportsLogged += layersCount >= 2 ? 1 : 0;
  if (cond) { cond.bootHealthPct = rnd(Math.max(25, st.bootHealthPct)); cond.airframeWearPct = rnd(Math.max(35, cond.airframeWearPct - (st.phase === 'CRASHED' ? 18 : 2))); cond.sortiesFlown += 1; }
  if (medal > (c.completedMedals[sortie.id] || 0)) c.completedMedals[sortie.id] = medal;
  saveCampaign(c);
  return {
    phase: st.phase, outcomeReason: st.outcomeReason, medal, medalLabel, discipline, grossPay, iceReportBonus,
    consumableCostKr: perf.consumableCostKr, repairPenalty, netPay, purseAfter: c.purseKr, peakIcePct: rnd(st.peakIceLoad * 100),
    bootsUsed: st.bootsUsedCount, bootHealthAfter: rnd(st.bootHealthPct), touchdownFpm: st.touchdownFpm, maxGLoad: st.maxGLoad,
    fuelLeftKg: rnd(st.fuelKg), elapsedSec: rnd(st.elapsedSec), layersCount,
  };
}

export function getCampaignMedalTotals(c) {
  let earned = 0, sortiesCleared = 0;
  for (const v of Object.values(c.completedMedals || {})) if (v > 0) { earned += v; sortiesCleared++; }
  return { earned, sortiesCleared, totalMedals: SORTIE_CATALOG_STATS.totalMedals, totalSorties: SORTIE_CATALOG_STATS.totalSorties };
}
