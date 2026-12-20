// Deterministic ?shot= staging for real in-game renders:
// 1-cover (?shot=cover): chase view, iced wings shedding chunks, icing cloud + warm valley + lit runway ahead, dilemma card, tagline & stats strip
// 2-cockpit (?shot=cockpit): windshield frost creep, 3D iced wing + lit runway ahead, analog gauges, stall tape, layer strip, lit de-ice switch
// 3-sortie-book (?shot=book): fjord map, 12 strips, 12 job matrix, forecast layers, 5-airframe fleet, medals
// 4-hangar (?shot=hangar): 3D Nordic timber hangar diorama + live MTOW fuel/cargo/de-ice weight trade & boot repair

import { encodeSortieId } from './sortie-generator.js';
import { triggerDeiceCycle } from './icing-and-layers.js';
import { spawnShedIceChunks } from './aircraft-and-ice.js';

const FT_TO_M = 0.3048;

export function applyDeterministicShot(game, shotName) {
  if (!shotName) return false;
  const s = shotName.toLowerCase();

  if (s === 'cover') {
    // Kaldvaag Cove (5), Medevac (0), Fjord Twin-6 (0), Warm-Front Inversion (0), Frosted Dawn (1)
    game.campaign.selectedSortieId = encodeSortieId(5, 0, 0, 0, 1);
    game.campaign.loadout = { fuelKg: 175, cargoKg: 160, deiceFluidL: 16 };
    game.launchSortie(false);

    const dest = game.sortie.destStrip;
    const rwyRad = (dest.headingDeg * Math.PI) / 180;
    const st = game.flightState;
    // Place aircraft 1.65 km on dramatic approach toward lit Kaldvaag runway right at lower edge of icing cloud band!
    st.phase = 'FLIGHT';
    st.onGround = false;
    st.x = dest.x - Math.sin(rwyRad) * 1680 - Math.cos(rwyRad) * 95;
    st.z = dest.z + Math.cos(rwyRad) * 1680 - Math.sin(rwyRad) * 95;
    st.y = 1480 * FT_TO_M;
    st.altFt = 1480;
    st.yawRad = rwyRad + 0.04;
    st.headingDeg = (st.yawRad * 180) / Math.PI;
    st.pitchRad = -0.055;
    st.rollRad = 0.16;
    st.throttle = 0.86;
    st.flaps = 1;
    st.landingLights = true;
    const spdMs = 78 * 0.51444;
    st.vx = Math.sin(st.yawRad) * spdMs;
    st.vz = -Math.cos(st.yawRad) * spdMs;
    st.vy = -1.6;
    st.airspeedKt = 78;
    st.groundSpeedKt = 75;
    st.iceLoad = 0.62;
    st.peakIceLoad = 0.68;
    st.fuelKg = 112;
    st.dilemmaPinned = true;
    st.dilemmaChoice = 1;

    // Fire de-ice boots right now so boots inflate & bright white ice chunks burst off the wing!
    triggerDeiceCycle(st, game.sortie.airframe);
    st.iceLoad = 0.54; // heavy visible rime crust remaining while shedding chunks!
    st.stallSpeedKt = 70;
    st.stallMarginKt = 8;
    game.cameraMode = 'chase';
    game.showCoverBanner = true;
    game.coverCameraAngle = true;
    spawnShedIceChunks(game.aircraft, st, 44);
    // Advance chunks ~0.22s so they stream visibly behind both wings in the frozen shot
    for (let i = 0; i < 6; i++) game.stepVisualsOnly(0.04);
    return true;
  }

  if (s === 'cockpit') {
    // Vindnes Point (2), Storm Relief (11), Fjord Twin-6 (0), Storm Front (3), Frosted Dawn (1)
    game.campaign.selectedSortieId = encodeSortieId(2, 11, 0, 3, 1);
    game.campaign.loadout = { fuelKg: 165, cargoKg: 210, deiceFluidL: 16 };
    game.launchSortie(false);

    const dest = game.sortie.destStrip;
    const rwyRad = (dest.headingDeg * Math.PI) / 180;
    const st = game.flightState;
    st.phase = 'FLIGHT';
    st.onGround = false;
    // Aligned on dramatic short final looking right down the glowing Vindnes runway & rabbit lights!
    st.x = dest.x - Math.sin(rwyRad) * 1120;
    st.z = dest.z + Math.cos(rwyRad) * 1120;
    st.y = (dest.elevFt + 440) * FT_TO_M;
    st.altFt = dest.elevFt + 440;
    st.yawRad = rwyRad;
    st.headingDeg = dest.headingDeg;
    st.pitchRad = -0.065;
    st.rollRad = -0.09;
    st.controlAileron = -0.35;
    st.throttle = 0.62;
    st.flaps = 2;
    st.landingLights = true;
    const spdMs = 74 * 0.51444;
    st.vx = Math.sin(st.yawRad) * spdMs;
    st.vz = -Math.cos(st.yawRad) * spdMs;
    st.vy = -2.4;
    st.airspeedKt = 74;
    st.iceLoad = 0.58;
    st.windshieldFrost = 0.84;
    st.deiceCyclesLeft = 3;
    st.bootActiveTimer = 3.8; // Lit cyan de-ice switch actively shedding!
    st.stallSpeedKt = 68;
    st.stallMarginKt = 6;
    st.buffet = 0.45;
    st.fuelKg = 84;
    game.cameraMode = 'cockpit';
    game.showCoverBanner = false;
    spawnShedIceChunks(game.aircraft, st, 22);
    for (let i = 0; i < 4; i++) game.stepVisualsOnly(0.035);
    return true;
  }

  if (s === 'book') {
    // Rich campaign progress state for Sortie Book showcase (honest unlocked/completed example)
    game.campaign.selectedSortieId = encodeSortieId(5, 0, 0, 0, 0);
    game.campaign.day = 9;
    game.campaign.purseKr = 1860;
    game.campaign.completedMedals = {
      [encodeSortieId(5, 0, 0, 0, 0)]: 3,
      [encodeSortieId(5, 1, 0, 0, 0)]: 2,
      [encodeSortieId(5, 2, 0, 0, 0)]: 3,
      [encodeSortieId(5, 4, 0, 0, 0)]: 1,
      [encodeSortieId(5, 6, 0, 0, 0)]: 2,
      [encodeSortieId(5, 9, 0, 0, 0)]: 3,
    };
    game.enterMode('book');
    return true;
  }

  if (s === 'hangar') {
    game.campaign.selectedSortieId = encodeSortieId(5, 3, 0, 0, 1); // Heavy Cargo, Fjord Twin-6, Inversion, Frosted
    game.campaign.day = 9;
    game.campaign.purseKr = 1420;
    game.campaign.fleet.twin.bootHealthPct = 68;
    game.campaign.loadout = { fuelKg: 215, cargoKg: 345, deiceFluidL: 16 };
    game.enterMode('hangar');
    return true;
  }

  return false;
}
