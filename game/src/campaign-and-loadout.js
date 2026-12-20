// Persistent winter-season campaign state, hangar MTOW weight-and-balance calculator
// (fuel vs cargo vs de-ice fluid vs boot repair), purse economy, medals, and debrief.

import { AIRFRAMES, SORTIE_CATALOG_STATS, encodeSortieId } from './sortie-generator.js';
import { getIcingAerodynamicEffects } from './icing-and-layers.js';
import { evaluateJobDiscipline } from './flight-model.js';

const STORAGE_KEY = 'rimewatch_campaign_v1';

export function createDefaultCampaign() {
  const fleet = {};
  for (const af of AIRFRAMES) {
    fleet[af.id] = {
      bootHealthPct: af.id === 'twin' ? 76 : af.id === 'skiplane' ? 84 : 92,
      airframeWearPct: 96,
      sortiesFlown: 0,
    };
  }
  return {
    day: 6,
    purseKr: 1420,
    flightHours: 11.4,
    iceReportsLogged: 7,
    selectedSortieId: encodeSortieId(5, 0, 0, 0, 0), // Kaldvaag Medevac, Fjord Twin-6, Warm-Front Inversion, Clean
    completedMedals: {
      // Pre-seeded realistic season progress? No — keep honest: 0 on fresh start!
    },
    fleet,
    loadout: {
      fuelKg: 170,
      cargoKg: 190,
      deiceFluidL: 16,
    },
  };
}

export function loadCampaign() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return createDefaultCampaign();
    const parsed = JSON.parse(raw);
    const base = createDefaultCampaign();
    return {
      ...base,
      ...parsed,
      fleet: { ...base.fleet, ...(parsed.fleet || {}) },
      loadout: { ...base.loadout, ...(parsed.loadout || {}) },
      completedMedals: parsed.completedMedals || {},
    };
  } catch {
    return createDefaultCampaign();
  }
}

export function saveCampaign(campaign) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(campaign));
  } catch {
    // Headless or private mode without storage
  }
}

export function clampLoadoutForSortie(loadout, sortie) {
  const af = sortie.airframe;
  const minCargo = Math.min(af.maxCargoKg, sortie.job.cargoReqKg);
  const fuelKg = Math.max(40, Math.min(af.maxFuelKg, Math.round(loadout.fuelKg)));
  const cargoKg = Math.max(minCargo, Math.min(af.maxCargoKg, Math.round(loadout.cargoKg)));
  const deiceFluidL = Math.max(0, Math.min(af.maxFluidL, Math.round(loadout.deiceFluidL)));
  return { fuelKg, cargoKg, deiceFluidL };
}

export function computeLoadoutPerformance(sortie, rawLoadout, campaign) {
  const af = sortie.airframe;
  const cond = campaign.fleet[af.id] || { bootHealthPct: 90, airframeWearPct: 95, sortiesFlown: 0 };
  const loadout = clampLoadoutForSortie(rawLoadout, sortie);

  const fluidKg = Math.round(loadout.deiceFluidL * 0.9);
  const grossWeightKg = af.emptyKg + loadout.fuelKg + loadout.cargoKg + fluidKg;
  const weightMarginKg = af.maxGrossKg - grossWeightKg;
  const overweight = weightMarginKg < 0;
  const weightRatio = grossWeightKg / af.maxGrossKg;

  const cleanAero = getIcingAerodynamicEffects(0, af.stallKt, weightRatio, 1.0);
  const iced40Aero = getIcingAerodynamicEffects(0.42, af.stallKt, weightRatio, 1.0);
  const climbCleanFpm = Math.round(af.climbFpm * (1.08 - 0.22 * weightRatio));
  const climbIcedFpm = Math.round(af.climbFpm * 0.62 * (1.08 - 0.22 * weightRatio) - 65);

  // Estimate range vs route distance
  const routeTimeMin = (sortie.distNm / af.cruiseKt) * 60 + 4.5; // climb + approach allowance
  const routeFuelKg = Math.round(routeTimeMin * af.fuelBurnKgMin * (0.9 + 0.16 * weightRatio));
  const fuelReserveKg = loadout.fuelKg - routeFuelKg;
  const rangeNm = Math.round((loadout.fuelKg / af.fuelBurnKgMin) * (af.cruiseKt / 60));

  const fluidUnitCost = af.deiceType === 'alcohol' ? 4.5 : 2.0;
  const deiceCycles = Math.min(af.maxCycles, Math.floor(loadout.deiceFluidL / fluidUnitCost));

  const bonusCargoKg = Math.max(0, loadout.cargoKg - sortie.job.cargoReqKg);
  const bonusFreightPay = Math.round(bonusCargoKg * 0.85);
  const consumableCostKr = Math.round(loadout.fuelKg * 0.45 + loadout.deiceFluidL * 3.5);
  const bootRepairNeeded = Math.max(0, 100 - Math.round(cond.bootHealthPct));
  const bootRepairCostKr = Math.round(bootRepairNeeded * 4.5);

  return {
    loadout,
    fluidKg,
    grossWeightKg,
    maxGrossKg: af.maxGrossKg,
    weightMarginKg,
    overweight,
    weightPct: Math.round((grossWeightKg / af.maxGrossKg) * 100),
    cleanStallKt: Math.round(cleanAero.levelStallKt),
    icedStallKt: Math.round(iced40Aero.levelStallKt),
    climbCleanFpm,
    climbIcedFpm,
    routeFuelKg,
    fuelReserveKg,
    rangeNm,
    deiceCycles,
    maxCycles: af.maxCycles,
    bootHealthPct: Math.round(cond.bootHealthPct),
    bootRepairCostKr,
    bonusCargoKg,
    bonusFreightPay,
    consumableCostKr,
    projectedNetKr: sortie.payEstimate + bonusFreightPay - consumableCostKr,
  };
}

export function applyBootRepair(campaign, airframeId) {
  const cond = campaign.fleet[airframeId];
  if (!cond) return { ok: false, msg: 'Unknown airframe' };
  const missing = Math.max(0, 100 - Math.round(cond.bootHealthPct));
  if (missing === 0) return { ok: false, msg: 'Boots already 100%' };
  const cost = Math.round(missing * 4.5);
  if (campaign.purseKr < cost) return { ok: false, msg: `Need ${cost} Kr` };
  campaign.purseKr -= cost;
  cond.bootHealthPct = 100;
  cond.airframeWearPct = Math.min(100, cond.airframeWearPct + 10);
  saveCampaign(campaign);
  return { ok: true, cost, msg: `Boots patched to 100% (-${cost} Kr)` };
}

export function settleSortieDebrief(campaign, sortie, flightState, loadoutPerf) {
  const af = sortie.airframe;
  const cond = campaign.fleet[af.id];
  const discipline = evaluateJobDiscipline(flightState, sortie);
  const layersCount = Object.values(flightState.layersCrossed || {}).filter(Boolean).length;

  let medal = 0; // 0=none, 1=Bronze, 2=Silver, 3=Gold
  let medalLabel = 'NO MEDAL';
  let grossPay = 0;
  let repairPenalty = 0;

  if (flightState.phase === 'LANDED') {
    grossPay = sortie.payEstimate + loadoutPerf.bonusFreightPay;
    const withinTime = flightState.elapsedSec <= sortie.job.targetSec;
    const cleanMargin = flightState.minStallMarginAirborneKt >= 6 && flightState.touchdownFpm <= 320;
    if (discipline.passed && withinTime && cleanMargin) {
      medal = 3;
      medalLabel = 'GOLD MEDAL';
      grossPay = Math.round(grossPay * 1.25);
    } else if (discipline.passed || withinTime) {
      medal = 2;
      medalLabel = 'SILVER MEDAL';
      grossPay = Math.round(grossPay * 1.1);
    } else {
      medal = 1;
      medalLabel = 'BRONZE MEDAL';
    }
  } else if (flightState.phase === 'DIVERTED') {
    // Smart airmanship saves the aircraft and pays partial standby + ice report fee
    grossPay = Math.round(sortie.payEstimate * 0.35);
    medalLabel = 'SAFE DIVERSION';
  } else {
    repairPenalty = 260;
    medalLabel = 'AIRFRAME DAMAGED';
  }

  const iceReportBonus = layersCount >= 2 ? 55 : 20;
  const netPay = grossPay + iceReportBonus - loadoutPerf.consumableCostKr - repairPenalty;

  campaign.day += 1;
  campaign.purseKr = Math.max(150, campaign.purseKr + netPay);
  campaign.flightHours = Math.round((campaign.flightHours + flightState.elapsedSec / 3600) * 10) / 10;
  campaign.iceReportsLogged += layersCount >= 2 ? 1 : 0;

  if (cond) {
    cond.bootHealthPct = Math.round(Math.max(25, flightState.bootHealthPct));
    cond.airframeWearPct = Math.round(Math.max(35, cond.airframeWearPct - (flightState.phase === 'CRASHED' ? 18 : 2)));
    cond.sortiesFlown += 1;
  }

  if (medal > 0) {
    const prev = campaign.completedMedals[sortie.id] || 0;
    if (medal > prev) campaign.completedMedals[sortie.id] = medal;
  }
  saveCampaign(campaign);

  return {
    phase: flightState.phase,
    outcomeReason: flightState.outcomeReason,
    medal,
    medalLabel,
    discipline,
    grossPay,
    iceReportBonus,
    consumableCostKr: loadoutPerf.consumableCostKr,
    repairPenalty,
    netPay,
    purseAfter: campaign.purseKr,
    peakIcePct: Math.round(flightState.peakIceLoad * 100),
    bootsUsed: flightState.bootsUsedCount,
    bootHealthAfter: Math.round(flightState.bootHealthPct),
    touchdownFpm: flightState.touchdownFpm,
    maxGLoad: flightState.maxGLoad,
    fuelLeftKg: Math.round(flightState.fuelKg),
    elapsedSec: Math.round(flightState.elapsedSec),
    layersCount,
  };
}

export function getCampaignMedalTotals(campaign) {
  let earned = 0;
  let sortiesCleared = 0;
  for (const val of Object.values(campaign.completedMedals || {})) {
    if (val > 0) {
      earned += val;
      sortiesCleared += 1;
    }
  }
  return {
    earned,
    sortiesCleared,
    totalMedals: SORTIE_CATALOG_STATS.totalMedals,
    totalSorties: SORTIE_CATALOG_STATS.totalSorties,
  };
}
