// Deterministic ?shot= staging for real in-game renders (cover, cockpit, book, hangar).
import { encodeSortieId } from './sortie-generator.js';
import { triggerDeiceCycle } from './icing-and-layers.js';
import { spawnShedIceChunks } from './aircraft-and-ice.js';

const FT_TO_M = 0.3048;

export function applyDeterministicShot(game, shotName) {
  if (!shotName) return false;
  const s = shotName.toLowerCase();

  if (s === 'cover') {
    game.campaign.selectedSortieId = encodeSortieId(5, 0, 0, 0, 1);
    game.campaign.loadout = { fuelKg: 175, cargoKg: 160, deiceFluidL: 16 };
    game.launchSortie(false);

    const d = game.sortie.destStrip, r = (d.headingDeg * Math.PI) / 180, st = game.flightState;
    st.phase = 'FLIGHT'; st.onGround = false;
    st.x = d.x - Math.sin(r) * 1580 - Math.cos(r) * 35;
    st.z = d.z + Math.cos(r) * 1580 - Math.sin(r) * 35;
    st.y = 1480 * FT_TO_M; st.altFt = 1480;
    st.yawRad = r + 0.02; st.headingDeg = (st.yawRad * 180) / Math.PI;
    st.pitchRad = -0.06; st.rollRad = 0.14; st.throttle = 0.86; st.flaps = 1; st.landingLights = true;
    const spd = 78 * 0.51444;
    st.vx = Math.sin(st.yawRad) * spd; st.vz = -Math.cos(st.yawRad) * spd; st.vy = -1.65;
    st.airspeedKt = 78; st.groundSpeedKt = 75; st.vsiFpm = Math.round(st.vy * 196.85);
    st.iceLoad = 0.62; st.peakIceLoad = 0.68; st.fuelKg = 112;
    st.dilemmaPinned = true; st.dilemmaChoice = 1;

    if (st.waypoints[1]) {
      st.waypoints[1].x = d.x - Math.sin(r) * 760;
      st.waypoints[1].z = d.z + Math.cos(r) * 760;
      st.waypoints[1].altFt = 620;
      game.syncWaypoints();
    }
    triggerDeiceCycle(st, game.sortie.airframe);
    st.iceLoad = 0.56; st.stallSpeedKt = 70; st.stallMarginKt = 8;
    game.cameraMode = 'chase'; game.showCoverBanner = true; game.coverCameraAngle = true;
    game.toastTimer = 0; game.toastText = '';
    spawnShedIceChunks(game.aircraft, st, 34);
    for (let i = 0; i < 4; i++) game.stepVisualsOnly(0.03);
    spawnShedIceChunks(game.aircraft, st, 24);
    for (let i = 0; i < 2; i++) game.stepVisualsOnly(0.024);
    return true;
  }

  if (s === 'cockpit') {
    // Vindnes Point (dark PAVED lit runway, elev 185ft) in Freezing Drizzle (icing 550-2350ft).
    // At 680 ft (500ft above strip, 1120m out), aircraft is squarely INSIDE ICING BAND looking right down the lit paved runway!
    game.campaign.selectedSortieId = encodeSortieId(2, 11, 0, 1, 1);
    game.campaign.loadout = { fuelKg: 165, cargoKg: 210, deiceFluidL: 16 };
    game.launchSortie(false);

    const d = game.sortie.destStrip, r = (d.headingDeg * Math.PI) / 180, st = game.flightState;
    st.phase = 'FLIGHT'; st.onGround = false;
    st.x = d.x - Math.sin(r) * 1080 + Math.cos(r) * 28;
    st.z = d.z + Math.cos(r) * 1080 + Math.sin(r) * 28;
    st.y = 685 * FT_TO_M; st.altFt = 685;
    st.yawRad = r - 0.025; st.headingDeg = ((st.yawRad * 180) / Math.PI + 360) % 360;
    st.pitchRad = -0.105; st.rollRad = -0.08; st.controlAileron = -0.4;
    st.throttle = 0.62; st.flaps = 2; st.landingLights = true;
    const spd = 74 * 0.51444;
    st.vx = Math.sin(st.yawRad) * spd; st.vz = -Math.cos(st.yawRad) * spd; st.vy = -2.6;
    st.airspeedKt = 74; st.vsiFpm = Math.round(st.vy * 196.85);
    st.iceLoad = 0.62; st.windshieldFrost = 0.85; st.deiceCyclesLeft = 3; st.bootActiveTimer = 3.8;
    st.stallSpeedKt = 68; st.stallMarginKt = 6; st.buffet = 0.48; st.fuelKg = 84;
    if (st.waypoints[1]) {
      st.waypoints[1].x = d.x - Math.sin(r) * 480;
      st.waypoints[1].z = d.z + Math.cos(r) * 480;
      st.waypoints[1].altFt = d.elevFt + 210;
      game.syncWaypoints();
    }
    game.cameraMode = 'cockpit'; game.showCoverBanner = false;
    game.toastTimer = 0; game.toastText = '';
    game.stepVisualsOnly(0.016);
    return true;
  }

  if (s === 'book') {
    game.campaign.selectedSortieId = encodeSortieId(5, 0, 0, 0, 0);
    game.campaign.day = 9; game.campaign.purseKr = 1860;
    game.campaign.completedMedals = {
      [encodeSortieId(5, 0, 0, 0, 0)]: 3, [encodeSortieId(5, 1, 0, 0, 0)]: 2, [encodeSortieId(5, 2, 0, 0, 0)]: 3,
      [encodeSortieId(5, 4, 0, 0, 0)]: 1, [encodeSortieId(5, 6, 0, 0, 0)]: 2, [encodeSortieId(5, 9, 0, 0, 0)]: 3,
    };
    game.enterMode('book');
    return true;
  }

  if (s === 'hangar') {
    game.campaign.selectedSortieId = encodeSortieId(5, 3, 0, 0, 1);
    game.campaign.day = 9; game.campaign.purseKr = 1420;
    game.campaign.fleet.twin.bootHealthPct = 68;
    game.campaign.loadout = { fuelKg: 215, cargoKg: 345, deiceFluidL: 16 };
    game.enterMode('hangar');
    return true;
  }
  return false;
}
