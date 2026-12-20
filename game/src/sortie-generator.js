// Honest deterministic sortie generator:
// 12 fjord strips x 12 job kinds x 5 airframes x 4 weather fronts x 2 start states
// = 5,760 sorties, 3 medals each = 17,280 medals.
import { WEATHER_FRONTS } from './icing-and-layers.js';

export const FJORD_STRIPS = [
  ['skarvik', 'SKV', 'Skarvik Base', -4200, 4600, 48, 52, 940, 'paved', 'Main fjord mouth; busy harbour traffic'],
  ['isfjord', 'ISF', 'Isfjord Head', -1800, -4800, 125, 175, 620, 'gravel', 'Steep glacial walls; narrow go-around'],
  ['vindnes', 'VND', 'Vindnes Point', 5200, 2800, 185, 195, 560, 'paved', 'Exposed headland; crosswind shear'],
  ['brevik', 'BRV', 'Brevik Ice Bay', -5800, -1200, 0, 85, 760, 'water', 'Glacial water lane; drift ice floes'],
  ['solheim', 'SLH', 'Solheim Bench', 3400, -3600, 1180, 250, 510, 'snow', 'High ski shelf inside icing cloud base'],
  ['kaldvaag', 'KLD', 'Kaldvaag Cove', 1650, 1100, 72, 68, 460, 'gravel', 'Short clinic strip tucked under ridge'],
  ['nordlys', 'NDL', 'Nordlys Skerry', 6400, -1400, 64, 330, 640, 'paved', 'Outer dark beacon island; sea mist'],
  ['frostdal', 'FRS', 'Frostdal Bowl', -2900, -600, 780, 140, 580, 'snow', 'Valley cold pool traps sub-zero air'],
  ['lyngen', 'LYN', 'Lyngen Quay', -400, 3400, 0, 28, 740, 'water', 'Timber harbour water lane & trawlers'],
  ['steinoy', 'STN', 'Steinoy Ridge', 3800, 5100, 145, 305, 485, 'gravel', 'Lighthouse bluff with rotor wind'],
  ['gronvik', 'GRN', 'Gronvik Fjord', -5100, 1900, 58, 15, 610, 'paved', 'Tight bend on final around promontory'],
  ['trollborg', 'TRL', 'Trollborg Post', 850, -5600, 1460, 210, 495, 'snow', 'High research post inside icing tops'],
].map(([id, code, name, x, z, elevFt, headingDeg, lengthM, surface, hazard]) => ({ id, code, name, x, z, elevFt, headingDeg, lengthM, surface, hazard }));

export const JOB_KINDS = [
  ['medevac', 'Medevac', 'G-LIMIT ≤1.8G', 'Keep peak load under 1.8 G & deliver fast', 95, 360, 'maxG', 1.8, 210],
  ['mail_drop', 'Mail Drop', 'PARACHUTE DRIFT', 'Drop 3 mail sacks into flare circle in wind', 80, 310, 'drops', 3, 230],
  ['survey_photo', 'Survey Photo', 'ALT BAND ±150', 'Hold 1,800±150 ft & wings level across 3 runs', 60, 330, 'surveyBand', 1800, 240],
  ['heavy_cargo', 'Heavy Cargo', 'STALL MARGIN', 'Fly near MTOW; guard rising stall speed', 260, 410, 'stallMargin', 8, 250],
  ['passenger', 'Passenger', 'SOFT ≤240 FPM', 'Smooth touchdown under 240 fpm & <30° bank', 145, 340, 'softLand', 240, 240],
  ['night_beacon', 'Night Beacon', 'LIGHTS ON', 'Approach dark strip with landing lights lit', 100, 370, 'lights', 1, 230],
  ['clinic_supply', 'Clinic Supply', 'SHORT STOP', 'Touch down early & halt inside 65% of strip', 130, 350, 'shortStop', 0.65, 220],
  ['ferry', 'Ferry Transfer', 'FUEL PLAN', 'Cross long fjord leg with ≥22 kg reserve', 40, 320, 'fuelReserve', 22, 270],
  ['search_pattern', 'Search Pattern', 'GRID + SPOT', 'Fly 3-leg search grid & spot vessel flare', 70, 390, 'searchGrid', 3, 260],
  ['ice_patrol', 'Ice Patrol', 'LOG 3 LAYERS', 'Sample Warm, Icing & Clear layers + land safe', 65, 400, 'iceLayers', 3, 250],
  ['school_run', 'School Run', 'TIMED & GENTLE', 'Beat the bell (<190 s) with gentle <25° turns', 120, 335, 'schoolRun', 190, 190],
  ['storm_relief', 'Storm Relief', 'CROSSWIND LAND', 'Deliver emergency gear in gusting crosswind', 185, 430, 'crosswind', 15, 250],
].map(([id, name, short, discipline, cargoReqKg, payBase, rule, limitVal, targetSec]) => ({ id, name, short, discipline, cargoReqKg, payBase, rule, limitVal, targetSec }));

export const AIRFRAMES = [
  ['twin', 'Fjord Twin-6', 'Boot-Equipped Utility Twin', 'boots', 'Pneumatic Boots (6 cyc)', 6, 24, 1280, 2220, 340, 520, 56, 124, 156, 880, 9200, 1.55, ['paved', 'gravel'], '#d94826', '#ece7dd'],
  ['single', 'Kestrel 185', 'Light Single · Alcohol Prop', 'alcohol', 'Alcohol TKS Spray (4)', 4, 22, 780, 1460, 230, 320, 48, 118, 146, 960, 6500, 0.98, ['paved', 'gravel'], '#c73a2b', '#f2e8cf'],
  ['skiplane', 'Polar Ski-4', 'Alpine Bush Skiplane', 'boots', 'Wing Boots (5 cyc)', 5, 18, 890, 1680, 250, 390, 45, 108, 136, 920, 7100, 1.12, ['snow', 'gravel', 'paved'], '#e06d1f', '#f4f1ea'],
  ['floatplane', 'Seabird Float', 'Fjord Pontoon Floatplane', 'alcohol', 'Alcohol Weeping Wing (5)', 5, 26, 1040, 1880, 280, 420, 52, 112, 140, 800, 7700, 1.28, ['water'], '#1f6f8b', '#f2b749'],
  ['amphibian', 'Narwhal Amphib', 'Hull Amphibian · All-Surface', 'boots', 'Heavy Wing Boots (6 cyc)', 6, 28, 1360, 2340, 360, 480, 55, 116, 145, 770, 9100, 1.62, ['water', 'paved', 'gravel'], '#c93c20', '#dce6ee'],
].map(([id, name, role, deiceType, deiceLabel, maxCycles, maxFluidL, emptyKg, maxGrossKg, maxFuelKg, maxCargoKg, stallKt, cruiseKt, maxSpeedKt, climbFpm, thrustN, fuelBurnKgMin, surfaces, liveryMain, liveryTrim]) =>
  ({ id, name, role, deiceType, deiceLabel, maxCycles, maxFluidL, emptyKg, maxGrossKg, maxFuelKg, maxCargoKg, stallKt, cruiseKt, maxSpeedKt, climbFpm, thrustN, fuelBurnKgMin, surfaces, liveryMain, liveryTrim }));

export const START_STATES = [
  { id: 'clean', name: 'Clean Hangar', short: 'CLEAN 0%', initialIce: 0 },
  { id: 'frosted', name: 'Frosted Dawn', short: 'FROSTED 15%', initialIce: 0.15 },
];

const totalSorties = FJORD_STRIPS.length * JOB_KINDS.length * AIRFRAMES.length * WEATHER_FRONTS.length * START_STATES.length;
export const SORTIE_CATALOG_STATS = { strips: 12, jobs: 12, airframes: 5, fronts: 4, startStates: 2, totalSorties, medalsPerSortie: 3, totalMedals: totalSorties * 3 };

function seededHash(n) {
  let x = (n ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  return ((Math.imul(x ^ (x >>> 13), 0xc2b2ae35) ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function encodeSortieId(s, j, a, f, st) {
  const m = (v, n) => ((v % n) + n) % n;
  return (((m(s, 12) * 12 + m(j, 12)) * 5 + m(a, 5)) * 4 + m(f, 4)) * 2 + m(st, 2) + 1;
}

export function decodeSortie(sortieId) {
  const id = Math.max(1, Math.min(totalSorties, Math.round(sortieId))), idx = id - 1;
  const startStateIdx = idx % 2, frontIdx = Math.floor(idx / 2) % 4, airframeIdx = Math.floor(idx / 8) % 5, jobIdx = Math.floor(idx / 40) % 12, stripIdx = Math.floor(idx / 480) % 12;
  const destStrip = FJORD_STRIPS[stripIdx], job = JOB_KINDS[jobIdx], airframe = AIRFRAMES[airframeIdx], front = WEATHER_FRONTS[frontIdx], startState = START_STATES[startStateIdx];
  let oIdx = (stripIdx + 5 + (jobIdx % 3)) % 12; if (oIdx === stripIdx) oIdx = (stripIdx + 1) % 12;
  for (let off = 0; off < 12; off++) { const c = (oIdx + off) % 12; if (c !== stripIdx && airframe.surfaces.includes(FJORD_STRIPS[c].surface)) { oIdx = c; break; } }
  const originStrip = FJORD_STRIPS[oIdx], distM = Math.hypot(destStrip.x - originStrip.x, destStrip.z - originStrip.z), distNm = distM / 1852;
  const bearingDeg = ((Math.atan2(destStrip.x - originStrip.x, -(destStrip.z - originStrip.z)) * 180) / Math.PI + 360) % 360;
  const notes = [
    `${destStrip.name} needs ${job.name.toLowerCase()} before dusk. Icing deck ${front.icingBaseFt}–${front.icingTopFt} ft.`,
    `Dispatch #${id}: ${originStrip.code}→${destStrip.code} (${distNm.toFixed(1)} NM). ${front.summary}`,
    `Fjord radio reports rime on ${destStrip.name} ridge. ${job.discipline}.`,
  ];
  return {
    id, stripIdx, jobIdx, airframeIdx, frontIdx, startStateIdx, originStrip, destStrip, job, airframe, front, startState,
    distM, distNm, bearingDeg, waypoints: buildSortieWaypoints(id, originStrip, destStrip, job, front), briefing: notes[id % 3],
    surfaceMismatch: !airframe.surfaces.includes(destStrip.surface),
    payEstimate: Math.round(job.payBase * (1 + distNm * 0.04) * (startStateIdx ? 1.12 : 1)),
  };
}

function buildSortieWaypoints(seed, o, d, job, front) {
  const mx = (o.x + d.x) * 0.5, mz = (o.z + d.z) * 0.5, dx = d.x - o.x, dz = d.z - o.z, len = Math.max(1, Math.hypot(dx, dz)), px = -dz / len, pz = dx / len;
  if (job.id === 'survey_photo') return [0.28, 0.52, 0.76].map((t, i) => ({ id: `wp_${i}`, kind: 'survey', label: `SURVEY ${i + 1}/3`, x: o.x + dx * t + px * (i - 1) * 420, z: o.z + dz * t + pz * (i - 1) * 420, altFt: job.limitVal, radiusM: 280, done: false }));
  if (job.id === 'mail_drop') return [0.35, 0.58, 0.78].map((t, i) => ({ id: `drop_${i}`, kind: 'drop', label: `MAIL ${i + 1}/3`, x: o.x + dx * t + px * (seededHash(seed + i * 7) - 0.5) * 900, z: o.z + dz * t + pz * (seededHash(seed + i * 13) - 0.5) * 900, altFt: 420, radiusM: 220, done: false }));
  if (job.id === 'search_pattern') return [{ id: 's0', kind: 'search', label: 'GRID A', x: mx + px * 950, z: mz + pz * 950, altFt: 950, radiusM: 340, done: false }, { id: 's1', kind: 'search', label: 'GRID B', x: mx - px * 850, z: mz - pz * 850, altFt: 950, radiusM: 340, done: false }, { id: 's2', kind: 'flare', label: 'FLARE', x: mx + dx * 0.15 + px * 420, z: mz + dz * 0.15 + pz * 420, altFt: 650, radiusM: 320, done: false }];
  const rR = (d.headingDeg * Math.PI) / 180;
  return [{ id: 'mid', kind: 'gate', label: 'FJORD GATE', x: mx + px * 280, z: mz + pz * 280, altFt: Math.round((front.icingBaseFt + front.icingTopFt) * 0.5), radiusM: 320, done: false }, { id: 'app', kind: 'approach', label: `${d.code} FINAL`, x: d.x - Math.sin(rR) * 1150, z: d.z + Math.cos(rR) * 1150, altFt: d.elevFt + 460, radiusM: 340, done: false }];
}
