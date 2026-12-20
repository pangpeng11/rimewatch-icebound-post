// Honest deterministic sortie generator:
// 12 fjord strips x 12 job kinds x 5 airframes x 4 weather fronts x 2 start states
// = 5,760 sorties, 3 medals each = 17,280 medals.

import { WEATHER_FRONTS } from './icing-and-layers.js';

export const FJORD_STRIPS = [
  { id: 'skarvik',   code: 'SKV', name: 'Skarvik Base',   x: -4200, z:  4600, elevFt:   48, headingDeg:  52, lengthM: 940, surface: 'paved',  hazard: 'Main fjord mouth; busy harbour traffic' },
  { id: 'isfjord',   code: 'ISF', name: 'Isfjord Head',   x: -1800, z: -4800, elevFt:  125, headingDeg: 175, lengthM: 620, surface: 'gravel', hazard: 'Steep glacial walls; narrow go-around' },
  { id: 'vindnes',   code: 'VND', name: 'Vindnes Point',  x:  5200, z:  2800, elevFt:  185, headingDeg: 195, lengthM: 560, surface: 'paved',  hazard: 'Exposed headland; strong crosswind shear' },
  { id: 'brevik',    code: 'BRV', name: 'Brevik Ice Bay', x: -5800, z: -1200, elevFt:    0, headingDeg:  85, lengthM: 760, surface: 'water',  hazard: 'Glacial water lane; drift ice floes' },
  { id: 'solheim',   code: 'SLH', name: 'Solheim Bench',  x:  3400, z: -3600, elevFt: 1180, headingDeg: 250, lengthM: 510, surface: 'snow',   hazard: 'High mountain ski shelf near cloud base' },
  { id: 'kaldvaag',  code: 'KLD', name: 'Kaldvaag Cove',  x:  1650, z:  1100, elevFt:   72, headingDeg:  68, lengthM: 460, surface: 'gravel', hazard: 'Short clinic strip tucked under ridge' },
  { id: 'nordlys',   code: 'NDL', name: 'Nordlys Skerry', x:  6400, z: -1400, elevFt:   64, headingDeg: 330, lengthM: 640, surface: 'paved',  hazard: 'Outer dark beacon island; heavy sea mist' },
  { id: 'frostdal',  code: 'FRS', name: 'Frostdal Bowl',  x: -2900, z:  -600, elevFt:  780, headingDeg: 140, lengthM: 580, surface: 'snow',   hazard: 'Valley cold pool traps sub-zero air' },
  { id: 'lyngen',    code: 'LYN', name: 'Lyngen Quay',    x:  -400, z:  3400, elevFt:    0, headingDeg:  28, lengthM: 740, surface: 'water',  hazard: 'Timber harbour water channel & trawlers' },
  { id: 'steinoy',   code: 'STN', name: 'Steinoy Ridge',  x:  3800, z:  5100, elevFt:  145, headingDeg: 305, lengthM: 485, surface: 'gravel', hazard: 'Lighthouse bluff with mechanical rotor' },
  { id: 'gronvik',   code: 'GRN', name: 'Gronvik Fjord',  x: -5100, z:  1900, elevFt:   58, headingDeg:  15, lengthM: 610, surface: 'paved',  hazard: 'Tight bend on final around pine promontory' },
  { id: 'trollborg', code: 'TRL', name: 'Trollborg Post', x:   850, z: -5600, elevFt: 1460, headingDeg: 210, lengthM: 495, surface: 'snow',   hazard: 'High weather station inside icing tops' },
];

export const JOB_KINDS = [
  { id: 'medevac',       name: 'Medevac',       short: 'G-LIMIT ≤1.8G',  discipline: 'Keep peak load under 1.8 G & deliver fast',     cargoReqKg:  95, payBase: 360, rule: 'maxG',        limitVal: 1.8,  targetSec: 210 },
  { id: 'mail_drop',     name: 'Mail Drop',     short: 'PARACHUTE DRIFT', discipline: 'Drop 3 mail sacks into flare circle in wind',  cargoReqKg:  80, payBase: 310, rule: 'drops',       limitVal: 3,    targetSec: 230 },
  { id: 'survey_photo',  name: 'Survey Photo',  short: 'ALT BAND ±150',   discipline: 'Hold 1,800±150 ft & wings level across 3 runs', cargoReqKg:  60, payBase: 330, rule: 'surveyBand',  limitVal: 1800, targetSec: 240 },
  { id: 'heavy_cargo',   name: 'Heavy Cargo',   short: 'STALL MARGIN',    discipline: 'Fly near MTOW; guard rising stall speed in ice', cargoReqKg: 260, payBase: 410, rule: 'stallMargin', limitVal: 8,    targetSec: 250 },
  { id: 'passenger',     name: 'Passenger',     short: 'SOFT ≤240 FPM',   discipline: 'Smooth touchdown under 240 fpm & <30° bank',    cargoReqKg: 145, payBase: 340, rule: 'softLand',    limitVal: 240,  targetSec: 240 },
  { id: 'night_beacon',  name: 'Night Beacon',  short: 'LIGHTS ON',       discipline: 'Approach dark strip with landing lights lit',   cargoReqKg: 100, payBase: 370, rule: 'lights',      limitVal: 1,    targetSec: 230 },
  { id: 'clinic_supply', name: 'Clinic Supply', short: 'SHORT STOP',      discipline: 'Touch down early & halt inside 65% of strip',   cargoReqKg: 130, payBase: 350, rule: 'shortStop',   limitVal: 0.65, targetSec: 220 },
  { id: 'ferry',         name: 'Ferry Transfer', short: 'FUEL PLAN',      discipline: 'Cross the long fjord leg with ≥22 kg reserve',  cargoReqKg:  40, payBase: 320, rule: 'fuelReserve', limitVal: 22,   targetSec: 270 },
  { id: 'search_pattern',name: 'Search Pattern',short: 'GRID + SPOT',     discipline: 'Fly 3-leg search grid & spot stranded boat',    cargoReqKg:  70, payBase: 390, rule: 'searchGrid',  limitVal: 3,    targetSec: 260 },
  { id: 'ice_patrol',    name: 'Ice Patrol',    short: 'LOG 3 LAYERS',    discipline: 'Sample Warm, Icing & Clear layers + land safe', cargoReqKg:  65, payBase: 400, rule: 'iceLayers',   limitVal: 3,    targetSec: 250 },
  { id: 'school_run',    name: 'School Run',    short: 'TIMED & GENTLE',  discipline: 'Beat the bell (<190 s) with gentle <25° turns', cargoReqKg: 120, payBase: 335, rule: 'schoolRun',   limitVal: 190,  targetSec: 190 },
  { id: 'storm_relief',  name: 'Storm Relief',  short: 'CROSSWIND LAND',  discipline: 'Deliver emergency gear in gusting crosswind',   cargoReqKg: 185, payBase: 430, rule: 'crosswind',   limitVal: 15,   targetSec: 250 },
];

export const AIRFRAMES = [
  {
    id: 'twin',
    name: 'Fjord Twin-6',
    role: 'Boot-Equipped Utility Twin',
    deiceType: 'boots',
    deiceLabel: 'Pneumatic Boots (6 cyc)',
    maxCycles: 6,
    maxFluidL: 24,
    emptyKg: 1280,
    maxGrossKg: 2220,
    maxFuelKg: 340,
    maxCargoKg: 520,
    stallKt: 56,
    cruiseKt: 124,
    maxSpeedKt: 156,
    climbFpm: 880,
    thrustN: 9200,
    fuelBurnKgMin: 1.55,
    surfaces: ['paved', 'gravel'],
    liveryMain: '#d94826',
    liveryTrim: '#ece7dd',
    summary: 'Twin-prop workhorse with reliable leading-edge rubber boots and heavy cargo hold.',
  },
  {
    id: 'single',
    name: 'Kestrel 185',
    role: 'Light Single · Alcohol Prop',
    deiceType: 'alcohol',
    deiceLabel: 'Alcohol TKS Spray (4 bursts)',
    maxCycles: 4,
    maxFluidL: 22,
    emptyKg: 780,
    maxGrossKg: 1460,
    maxFuelKg: 230,
    maxCargoKg: 320,
    stallKt: 48,
    cruiseKt: 118,
    maxSpeedKt: 146,
    climbFpm: 960,
    thrustN: 6500,
    fuelBurnKgMin: 0.98,
    surfaces: ['paved', 'gravel'],
    liveryMain: '#c73a2b',
    liveryTrim: '#f2e8cf',
    summary: 'Nimble single-engine mail plane; fast climber with limited alcohol anti-ice reserve.',
  },
  {
    id: 'skiplane',
    name: 'Polar Ski-4',
    role: 'Alpine Bush Skiplane',
    deiceType: 'boots',
    deiceLabel: 'Wing Boots (5 cyc)',
    maxCycles: 5,
    maxFluidL: 18,
    emptyKg: 890,
    maxGrossKg: 1680,
    maxFuelKg: 250,
    maxCargoKg: 390,
    stallKt: 45,
    cruiseKt: 108,
    maxSpeedKt: 136,
    climbFpm: 920,
    thrustN: 7100,
    fuelBurnKgMin: 1.12,
    surfaces: ['snow', 'gravel', 'paved'],
    liveryMain: '#e06d1f',
    liveryTrim: '#f4f1ea',
    summary: 'Broad snow skis & high-lift wing; lowest stall speed for high snow benches.',
  },
  {
    id: 'floatplane',
    name: 'Seabird Float',
    role: 'Fjord Pontoon Floatplane',
    deiceType: 'alcohol',
    deiceLabel: 'Alcohol Weeping Wing (5)',
    maxCycles: 5,
    maxFluidL: 26,
    emptyKg: 1040,
    maxGrossKg: 1880,
    maxFuelKg: 280,
    maxCargoKg: 420,
    stallKt: 52,
    cruiseKt: 112,
    maxSpeedKt: 140,
    climbFpm: 800,
    thrustN: 7700,
    fuelBurnKgMin: 1.28,
    surfaces: ['water'],
    liveryMain: '#1f6f8b',
    liveryTrim: '#f2b749',
    summary: 'Twin floats let you land on fjord water strips or ditch safely onto open water.',
  },
  {
    id: 'amphibian',
    name: 'Narwhal Amphib',
    role: 'Hull Amphibian · All-Surface',
    deiceType: 'boots',
    deiceLabel: 'Heavy Wing Boots (6 cyc)',
    maxCycles: 6,
    maxFluidL: 28,
    emptyKg: 1360,
    maxGrossKg: 2340,
    maxFuelKg: 360,
    maxCargoKg: 480,
    stallKt: 55,
    cruiseKt: 116,
    maxSpeedKt: 145,
    climbFpm: 770,
    thrustN: 9100,
    fuelBurnKgMin: 1.62,
    surfaces: ['water', 'paved', 'gravel'],
    liveryMain: '#c93c20',
    liveryTrim: '#dce6ee',
    summary: 'Boat hull plus retractable gear; divert to water bays or runways at will.',
  },
];

export const START_STATES = [
  { id: 'clean',   name: 'Clean Hangar',  short: 'CLEAN 0%',    initialIce: 0.0,  desc: 'Pre-heated wings; full clean lift at takeoff.' },
  { id: 'frosted', name: 'Frosted Dawn',  short: 'FROSTED 15%', initialIce: 0.15, desc: 'Morning hoarfrost crusts wings at launch; elevated takeoff stall.' },
];

export const SORTIE_CATALOG_STATS = {
  strips: FJORD_STRIPS.length,
  jobs: JOB_KINDS.length,
  airframes: AIRFRAMES.length,
  fronts: WEATHER_FRONTS.length,
  startStates: START_STATES.length,
  totalSorties: FJORD_STRIPS.length * JOB_KINDS.length * AIRFRAMES.length * WEATHER_FRONTS.length * START_STATES.length,
  medalsPerSortie: 3,
  totalMedals: FJORD_STRIPS.length * JOB_KINDS.length * AIRFRAMES.length * WEATHER_FRONTS.length * START_STATES.length * 3,
};

function seededHash(n) {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function encodeSortieId(stripIdx, jobIdx, airframeIdx, frontIdx, startStateIdx) {
  const s = ((stripIdx % 12) + 12) % 12;
  const j = ((jobIdx % 12) + 12) % 12;
  const a = ((airframeIdx % 5) + 5) % 5;
  const f = ((frontIdx % 4) + 4) % 4;
  const st = ((startStateIdx % 2) + 2) % 2;
  return (((s * 12 + j) * 5 + a) * 4 + f) * 2 + st + 1;
}

export function decodeSortie(sortieId) {
  const clamped = Math.max(1, Math.min(SORTIE_CATALOG_STATS.totalSorties, Math.round(sortieId)));
  const idx = clamped - 1;
  const startStateIdx = idx % 2;
  const frontIdx = Math.floor(idx / 2) % 4;
  const airframeIdx = Math.floor(idx / 8) % 5;
  const jobIdx = Math.floor(idx / 40) % 12;
  const stripIdx = Math.floor(idx / 480) % 12;

  const destStrip = FJORD_STRIPS[stripIdx];
  const job = JOB_KINDS[jobIdx];
  const airframe = AIRFRAMES[airframeIdx];
  const front = WEATHER_FRONTS[frontIdx];
  const startState = START_STATES[startStateIdx];

  // Pick a compatible origin strip distinct from destination
  let originIdx = (stripIdx + 5 + (jobIdx % 3)) % FJORD_STRIPS.length;
  if (originIdx === stripIdx) originIdx = (stripIdx + 1) % FJORD_STRIPS.length;
  // Prefer surface-compatible origin so takeoff feels authentic
  for (let offset = 0; offset < FJORD_STRIPS.length; offset++) {
    const candIdx = (originIdx + offset) % FJORD_STRIPS.length;
    if (candIdx !== stripIdx && airframe.surfaces.includes(FJORD_STRIPS[candIdx].surface)) {
      originIdx = candIdx;
      break;
    }
  }
  const originStrip = FJORD_STRIPS[originIdx];
  const distM = Math.hypot(destStrip.x - originStrip.x, destStrip.z - originStrip.z);
  const distNm = distM / 1852;
  const bearingDeg = ((Math.atan2(destStrip.x - originStrip.x, -(destStrip.z - originStrip.z)) * 180) / Math.PI + 360) % 360;

  // Build mission-specific waypoints deterministically from sortieId
  const waypoints = buildSortieWaypoints(clamped, originStrip, destStrip, job, front);

  // Brief narrative note unique to combination
  const notePool = [
    `Clinic at ${destStrip.name} needs ${job.name.toLowerCase()} before dusk. Icing deck sits ${front.icingBaseFt}–${front.icingTopFt} ft.`,
    `Dispatch #${clamped}: ${originStrip.code}→${destStrip.code} (${distNm.toFixed(1)} NM). ${front.summary}`,
    `Fjord radio reports rime accretion on ${destStrip.name} ridge. ${job.discipline}.`,
  ];
  const briefing = notePool[clamped % notePool.length];

  return {
    id: clamped,
    stripIdx,
    jobIdx,
    airframeIdx,
    frontIdx,
    startStateIdx,
    originStrip,
    destStrip,
    job,
    airframe,
    front,
    startState,
    distM,
    distNm,
    bearingDeg,
    waypoints,
    briefing,
    surfaceMismatch: !airframe.surfaces.includes(destStrip.surface),
    payEstimate: Math.round(job.payBase * (1 + distNm * 0.04) * (startStateIdx === 1 ? 1.12 : 1.0)),
  };
}

function buildSortieWaypoints(seed, origin, dest, job, front) {
  const mx = (origin.x + dest.x) * 0.5;
  const mz = (origin.z + dest.z) * 0.5;
  const dx = dest.x - origin.x;
  const dz = dest.z - origin.z;
  const len = Math.max(1, Math.hypot(dx, dz));
  const px = -dz / len;
  const pz = dx / len;
  const midAlt = Math.round((front.icingBaseFt + front.icingTopFt) * 0.5);

  if (job.id === 'survey_photo') {
    const bandAlt = job.limitVal;
    return [0.28, 0.52, 0.76].map((t, i) => ({
      id: `wp_${i}`,
      kind: 'survey',
      label: `SURVEY RUN ${i + 1}/3`,
      x: origin.x + dx * t + px * (i - 1) * 420,
      z: origin.z + dz * t + pz * (i - 1) * 420,
      altFt: bandAlt,
      radiusM: 280,
      done: false,
    }));
  }
  if (job.id === 'mail_drop') {
    return [0.35, 0.58, 0.78].map((t, i) => ({
      id: `drop_${i}`,
      kind: 'drop',
      label: `MAIL ZONE ${i + 1}/3`,
      x: origin.x + dx * t + px * (seededHash(seed + i * 7) - 0.5) * 900,
      z: origin.z + dz * t + pz * (seededHash(seed + i * 13) - 0.5) * 900,
      altFt: 420,
      radiusM: 220,
      done: false,
    }));
  }
  if (job.id === 'search_pattern') {
    return [
      { id: 'srch_0', kind: 'search', label: 'GRID LEG A', x: mx + px * 950, z: mz + pz * 950, altFt: 950, radiusM: 340, done: false },
      { id: 'srch_1', kind: 'search', label: 'GRID LEG B', x: mx - px * 850, z: mz - pz * 850, altFt: 950, radiusM: 340, done: false },
      { id: 'srch_2', kind: 'flare',  label: 'VESSEL FLARE', x: mx + dx * 0.15 + px * 420, z: mz + dz * 0.15 + pz * 420, altFt: 650, radiusM: 320, done: false },
    ];
  }
  // Default route includes mid-fjord climb/cruise gate + approach gate aligned with destination runway
  const rwyRad = (dest.headingDeg * Math.PI) / 180;
  const appX = dest.x - Math.sin(rwyRad) * 1450;
  const appZ = dest.z + Math.cos(rwyRad) * 1450;
  return [
    { id: 'mid_0', kind: 'gate', label: 'FJORD CHECKPOINT', x: mx + px * 280, z: mz + pz * 280, altFt: midAlt, radiusM: 320, done: false },
    { id: 'app_1', kind: 'approach', label: `${dest.code} FINAL`, x: appX, z: appZ, altFt: dest.elevFt + 480, radiusM: 340, done: false },
  ];
}
