// Deterministic flight scenario presets for reproducible verification & live camera views.
import { encodeSortieId } from './sortie-generator.js';
import { triggerDeiceCycle } from './icing-and-layers.js';
import { spawnShedIceChunks } from './aircraft-and-ice.js';

export function loadFlightScenario(game, scenario) {
  if (!scenario) return false;
  const s=scenario.toLowerCase(), c=game.campaign, baseId=encodeSortieId(5,0,0,0,1);
  c.day=9; c.purseKr=1420; c.flyPatched=true; c.fleet.twin.bootHealthPct=68; c.loadout={fuelKg:175,cargoKg:215,deiceFluidL:16};

  if (s === 'cover') {
    c.selectedSortieId=baseId; game.launchSortie(false);
    const d=game.sortie.destStrip, r=(d.headingDeg*Math.PI)/180, st=game.flightState, spd=77*.51444;
    Object.assign(st,{phase:'FLIGHT',onGround:false,x:d.x-Math.sin(r)*1040-Math.cos(r)*245,z:d.z+Math.cos(r)*1040-Math.sin(r)*245,y:1260*.3048,altFt:1260,yawRad:r-.02,headingDeg:((r-.02)*180)/Math.PI,pitchRad:-.05,rollRad:.27,gLoad:1.32,throttle:.86,flaps:1,landingLights:true,vx:Math.sin(r-.02)*spd,vz:-Math.cos(r-.02)*spd,vy:-1.45,airspeedKt:77,groundSpeedKt:74,vsiFpm:-285,iceLoad:.62,peakIceLoad:.68,fuelKg:56,asymIceBias:.3,asymRollTrimDeg:4,dilemmaPinned:true,dilemmaChoice:1});
    st.waypoints.forEach((w)=>{w.done=true;}); game.syncWaypoints(); triggerDeiceCycle(st,game.sortie.airframe);
    Object.assign(st,{iceLoad:.54,stallSpeedKt:69,stallMarginKt:8,bootHealthPct:68});
    game.cameraMode='chase'; game.showCoverBanner=game.coverCameraAngle=true; game.toastTimer=0; game.toastText='';
    spawnShedIceChunks(game.aircraft,st,44,true,true); game.stepVisualsOnly(.03); game.refreshGuidance3d(); return true;
  }

  if (s === 'cockpit') {
    c.selectedSortieId=encodeSortieId(2,0,0,0,1); game.launchSortie(false);
    const d=game.sortie.destStrip, r=(d.headingDeg*Math.PI)/180, st=game.flightState, spd=72*.51444;
    Object.assign(st,{phase:'FLIGHT',onGround:false,x:d.x-Math.sin(r)*520+Math.cos(r)*10,z:d.z+Math.cos(r)*520+Math.sin(r)*10,y:560*.3048,altFt:560,yawRad:r-.02,headingDeg:(((r-.02)*180)/Math.PI+360)%360,pitchRad:-.185,rollRad:-.04,controlAileron:.22,throttle:.62,flaps:2,landingLights:true,vx:Math.sin(r-.02)*spd,vz:-Math.cos(r-.02)*spd,vy:-1.75,airspeedKt:72,vsiFpm:-344,iceLoad:.58,windshieldFrost:.86,deiceCyclesLeft:3,bootActiveTimer:3.8,bootHealthPct:68,asymIceBias:.28,asymRollTrimDeg:4,stallSpeedKt:66,stallMarginKt:6,buffet:.45,fuelKg:44});
    st.waypoints.forEach((w)=>{w.done=true;}); game.syncWaypoints();
    game.cameraMode='cockpit'; game.showCoverBanner=false; game.toastTimer=0; game.toastText='';
    game.stepVisualsOnly(.016); game.refreshGuidance3d(); return true;
  }

  if (s === 'book') {
    c.selectedSortieId=baseId;
    c.completedMedals=Object.fromEntries([[5,0,0,0,1,3],[5,1,0,0,1,2],[5,2,0,0,1,3],[5,4,0,0,1,1],[5,6,0,0,1,2],[5,9,0,0,1,3],[0,0,0,0,0,3],[0,3,0,1,1,3],[2,11,0,3,1,3],[4,1,2,2,1,3],[8,8,3,1,0,2],[10,4,1,0,0,3]].map(([a,b,c0,d,e,m])=>[encodeSortieId(a,b,c0,d,e),m]));
    game.enterMode('book'); return true;
  }

  if (s === 'hangar') { c.selectedSortieId=baseId; game.enterMode('hangar'); return true; }
  return false;
}
