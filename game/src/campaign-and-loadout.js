// Persistent winter campaign: MTOW weight trade, boot wear repatch vs fly-patched & debrief.
import { AIRFRAMES, SORTIE_CATALOG_STATS, encodeSortieId } from './sortie-generator.js';
import { getIcingAerodynamicEffects } from './icing-and-layers.js';
import { evaluateJobDiscipline } from './flight-model.js';

export function computeLoadoutPerformance(sortie, rawL, c) {
  const af=sortie.airframe, cond=c.fleet[af.id]||{bootHealthPct:90}, l=clampLoadoutForSortie(rawL,sortie);
  const fluidKg=rnd(l.deiceFluidL*.9), grossWeightKg=af.emptyKg+l.fuelKg+l.cargoKg+fluidKg, weightMarginKg=af.maxGrossKg-grossWeightKg, wR=grossWeightKg/af.maxGrossKg;
  const clean=getIcingAerodynamicEffects(0,af.stallKt,wR,1), iced=getIcingAerodynamicEffects(.54,af.stallKt,wR,1);
  const routeFuelKg=rnd(((sortie.distNm/af.cruiseKt)*60+4.5)*af.fuelBurnKgMin*(.9+.16*wR));
  const bonusCargoKg=max(0,l.cargoKg-sortie.job.cargoReqKg), bonusFreightPay=rnd(bonusCargoKg*.85), consumableCostKr=rnd(l.fuelKg*.45+l.deiceFluidL*3.5);
  const bootHealthPct=rnd(cond.bootHealthPct), bootWorn=bootHealthPct<80, maxUsableCycles=bootWorn?max(1,af.maxCycles-1):af.maxCycles;
  return {
    loadout:l,fluidKg,grossWeightKg,maxGrossKg:af.maxGrossKg,weightMarginKg,overweight:weightMarginKg<0,weightPct:rnd(wR*100),
    cleanStallKt:rnd(clean.levelStallKt),icedStallKt:rnd(iced.levelStallKt),climbCleanFpm:rnd(af.climbFpm*(1.08-.22*wR)),climbIcedFpm:rnd(af.climbFpm*.56*(1.08-.22*wR)-70),
    routeFuelKg,fuelReserveKg:l.fuelKg-routeFuelKg,rangeNm:rnd((l.fuelKg/af.fuelBurnKgMin)*(af.cruiseKt/60)),
    deiceCycles:min(maxUsableCycles,Math.floor(l.deiceFluidL/(af.deiceType==='alcohol'?4.5:2))),maxCycles:af.maxCycles,maxUsableCycles,
    bootHealthPct,bootWorn,bootAsymDeg:bootWorn?max(2,rnd((86-bootHealthPct)*.22)):0,bootRepairCostKr:rnd(max(0,100-bootHealthPct)*4.5),
    bonusCargoKg,bonusFreightPay,consumableCostKr,projectedNetKr:sortie.payEstimate+bonusFreightPay-consumableCostKr,
  };
}

export function applyBootRepair(c, afId) {
  const cond = c.fleet[afId]; if (!cond) return { ok: false, msg: 'Unknown airframe' };
  const cost = rnd(max(0,100-rnd(cond.bootHealthPct))*4.5);
  if (!cost) return { ok: false, msg: 'Boots already 100%' };
  if (c.purseKr < cost) return { ok: false, msg: `Need ${cost} Kr` };
  c.purseKr -= cost; cond.bootHealthPct = 100; cond.airframeWearPct = min(100,cond.airframeWearPct+10); c.flyPatched = false; saveCampaign(c);
  return { ok: true, cost, msg: `Boots patched to 100% (-${cost} Kr)` };
}

export const nextSortieId=(s)=>encodeSortieId(s.stripIdx,s.jobIdx+1,s.airframeIdx,s.frontIdx,s.startStateIdx);

export function settleSortieDebrief(c, sortie, st, perf) {
  const cond=c.fleet[sortie.airframe.id], discipline=evaluateJobDiscipline(st,sortie), layersCount=Object.values(st.layersCrossed||{}).filter(Boolean).length;
  let medal=0, medalLabel='NO MEDAL', grossPay=0, repairPenalty=0;
  if(st.phase==='LANDED'){
    grossPay=sortie.payEstimate+perf.bonusFreightPay;
    const inT=st.elapsedSec<=(sortie.targetSec||sortie.job.targetSec), clean=st.minStallMarginAirborneKt>=6&&st.touchdownFpm<=320;
    if(discipline.passed&&inT&&clean){medal=3;medalLabel='GOLD MEDAL';grossPay=rnd(grossPay*1.25);}
    else if(discipline.passed||inT){medal=2;medalLabel='SILVER MEDAL';grossPay=rnd(grossPay*1.1);}
    else{medal=1;medalLabel='BRONZE MEDAL';}
  } else if(st.phase==='DIVERTED'){grossPay=rnd(sortie.payEstimate*.35);medalLabel='SAFE DIVERSION';}
  else{repairPenalty=260;medalLabel='AIRFRAME DAMAGED';}
  const grade=st.phase==='CRASHED'?'F':st.phase==='DIVERTED'?'D':medal===3&&st.touchdownFpm<=260&&abs(st.touchdownCenterM||0)<=9?'S':['C','C','B','A'][medal];
  const iceReportBonus=layersCount>=2?55:20, netPay=grossPay+iceReportBonus-perf.consumableCostKr-repairPenalty;
  c.day++; c.purseKr=max(150,c.purseKr+netPay); c.flightHours=rnd((c.flightHours+st.elapsedSec/3600)*10)/10; c.iceReportsLogged+=layersCount>=2?1:0;
  if(cond){cond.bootHealthPct=rnd(max(25,st.bootHealthPct));cond.airframeWearPct=rnd(max(35,cond.airframeWearPct-(st.phase==='CRASHED'?18:2)));cond.sortiesFlown++;}
  if(medal>(c.completedMedals[sortie.id]||0)) c.completedMedals[sortie.id]=medal;
  saveCampaign(c);
  return {phase:st.phase,outcomeReason:st.outcomeReason,medal,medalLabel,grade,nextSortieId:nextSortieId(sortie),dayAfter:c.day,touchdownKt:st.touchdownKt||rnd(st.airspeedKt),touchdownCenterM:st.touchdownCenterM||0,recorder:st.recorder||[],bootRepairCostKr:rnd(max(0,100-rnd(st.bootHealthPct))*4.5),discipline,grossPay,iceReportBonus,consumableCostKr:perf.consumableCostKr,repairPenalty,netPay,purseAfter:c.purseKr,peakIcePct:rnd(st.peakIceLoad*100),bootsUsed:st.bootsUsedCount,bootHealthAfter:rnd(st.bootHealthPct),touchdownFpm:st.touchdownFpm,maxGLoad:st.maxGLoad,fuelLeftKg:rnd(st.fuelKg),elapsedSec:rnd(st.elapsedSec),layersCount};
}

export function clampLoadoutForSortie(l, sortie) {
  const af = sortie.airframe;
  return { fuelKg: cl(rnd(l.fuelKg),40,af.maxFuelKg), cargoKg: cl(rnd(l.cargoKg),min(af.maxCargoKg,sortie.job.cargoReqKg),af.maxCargoKg), deiceFluidL: cl(rnd(l.deiceFluidL),0,af.maxFluidL) };
}

export function getCampaignMedalTotals(c, stripIdx = null) {
  let earned = 0, stripEarned = 0, sortiesCleared = 0;
  for (const [k,v] of Object.entries(c.completedMedals||{})) if (v>0) { earned+=v; sortiesCleared++; if (stripIdx!==null && Math.floor((Number(k)-1)/480)===stripIdx) stripEarned+=v; }
  return { earned, stripEarned, sortiesCleared, medalsPerStrip: SORTIE_CATALOG_STATS.medalsPerStrip, totalMedals: SORTIE_CATALOG_STATS.totalMedals, totalSorties: SORTIE_CATALOG_STATS.totalSorties };
}

export function createDefaultCampaign() {
  const fleet = Object.fromEntries(AIRFRAMES.map((af)=>[af.id,{bootHealthPct:af.id==='twin'?68:af.id==='skiplane'?84:92,airframeWearPct:96,sortiesFlown:af.id==='twin'?9:2}]));
  return { day: 9, purseKr: 1420, flightHours: 14.6, iceReportsLogged: 9, flyPatched: true, selectedSortieId: encodeSortieId(5,0,0,0,1), completedMedals: {}, fleet, loadout: { fuelKg: 70, cargoKg: 460, deiceFluidL: 16 } };
}

export function loadCampaign() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY); if (!raw) return createDefaultCampaign();
    const p = JSON.parse(raw), b = createDefaultCampaign();
    return { ...b, ...p, fleet: { ...b.fleet, ...(p.fleet||{}) }, loadout: { ...b.loadout, ...(p.loadout||{}) }, completedMedals: p.completedMedals||{} };
  } catch { return createDefaultCampaign(); }
}

export function saveCampaign(c) { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(c)); } catch {} }
const KEY = 'rimewatch_campaign_v2', { min, max, abs, round: rnd } = Math, cl = (v, a, b) => max(a, min(b, v));
