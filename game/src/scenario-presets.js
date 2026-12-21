// Deterministic flight scenario presets stepped through live physics for reproducible verification.
import { encodeSortieId, FJORD_STRIPS } from './sortie-generator.js';
import { sampleAtmosphereLayer, triggerDeiceCycle } from './icing-and-layers.js';
import { stepFlightPhysics, computeCrosswindCrab } from './flight-model.js';
import { sampleTerrainHeight } from './fjord-world.js';
import { spawnShedIceChunks } from './aircraft-and-ice.js';
import { settleSortieDebrief } from './campaign-and-loadout.js';

export function loadFlightScenario(game, scenario) {
  if (!scenario) return false;
  const s=scenario.toLowerCase(), c=game.campaign, baseId=encodeSortieId(5,0,0,0,1), {sin,cos,tan,PI}=Math;
  c.day=9; c.purseKr=1420; c.flyPatched=true; c.fleet.twin.bootHealthPct=68; c.loadout={fuelKg:70,cargoKg:460,deiceFluidL:16};
  const step=(st,inp,n=2)=>{for(let i=0;i<n;i++) stepFlightPhysics(st,inp,game.sortie,FJORD_STRIPS,sampleTerrainHeight,.016);};
  const clearWp=(st)=>{st.waypoints.forEach((w)=>{w.done=true;}); game.syncWaypoints(); game.toastTimer=0; game.toastText='';};

  if (s === 'cover') {
    c.selectedSortieId=baseId; game.launchSortie(false);
    const d=game.sortie.destStrip, r=d.headingDeg*PI/180, st=game.flightState, yaw=r-.08, pitch=-.065, spd=76*.514444;
    const x=d.x-sin(r)*800-cos(r)*200, z=d.z+cos(r)*800-sin(r)*200, y=1260*.3048, atmo=sampleAtmosphereLayer(1260,game.sortie.front,x,z,0);
    Object.assign(st,{phase:'FLIGHT',onGround:false,x,z,y,altFt:1260,yawRad:yaw,pitchRad:pitch,rollRad:.2,gLoad:1/cos(.2),throttle:.84,flaps:0,landingLights:true,vx:sin(yaw)*cos(pitch)*spd+atmo.windX,vz:-cos(yaw)*cos(pitch)*spd+atmo.windZ,vy:sin(pitch)*spd,iceLoad:.58,peakIceLoad:.64,fuelKg:59,dilemmaPinned:true,dilemmaChoice:1});
    clearWp(st); triggerDeiceCycle(st,game.sortie.airframe); step(st,{throttleDelta:0,pitch:0,roll:0,rudder:0,brakes:false});
    game.cameraMode='chase'; game.showCoverBanner=game.coverCameraAngle=true;
    spawnShedIceChunks(game.aircraft,st,10,true,true); game.stepVisualsOnly(.02); game.refreshGuidance3d(); return true;
  }

  if (s === 'cockpit') {
    c.selectedSortieId=encodeSortieId(2,0,0,0,1); game.launchSortie(false);
    const d=game.sortie.destStrip, r=d.headingDeg*PI/180, st=game.flightState, distC=520, aimDist=distC-d.lengthM*.28, gsRad=3.1*PI/180;
    const x=d.x-sin(r)*distC, z=d.z+cos(r)*distC, y=d.elevFt*.3048+aimDist*tan(gsRad), altFt=y*3.28084;
    const atmo=sampleAtmosphereLayer(altFt,game.sortie.front,x,z,0), xw=computeCrosswindCrab({airspeedKt:71},atmo,d.headingDeg);
    const yaw=r+(xw.crabDir==='R'?1:-1)*xw.crabDeg*PI/180, pitch=-.055, spd=71*.514444;
    st.bootHealthPct=77; st.iceLoad=.72; triggerDeiceCycle(st,game.sortie.airframe); st.bootActiveTimer=0; triggerDeiceCycle(st,game.sortie.airframe);
    Object.assign(st,{phase:'FLIGHT',onGround:false,x,z,y,altFt,yawRad:yaw,pitchRad:pitch,rollRad:0,throttle:.6,flaps:1,landingLights:true,vx:sin(yaw)*cos(pitch)*spd+atmo.windX,vz:-cos(yaw)*cos(pitch)*spd+atmo.windZ,vy:-(spd*cos(xw.crabDeg*PI/180)-xw.headwindKt*.514444)*tan(gsRad),iceLoad:.64,peakIceLoad:.68,windshieldFrost:.86,bootActiveTimer:3.8,pendingShedRemaining:0,shedBurstPending:0,fuelKg:44});
    clearWp(st); step(st,{throttleDelta:0,pitch:0,roll:.18,rudder:0,brakes:false});
    game.cameraMode='cockpit'; game.showCoverBanner=false; game.stepVisualsOnly(.016); game.refreshGuidance3d(); return true;
  }

  if (s === 'book') {
    c.selectedSortieId=baseId;
    c.completedMedals=Object.fromEntries([[5,0,0,0,1,3],[5,1,0,0,1,2],[5,2,0,0,1,3],[5,4,0,0,1,1],[5,6,0,0,1,2],[5,9,0,0,1,3],[0,0,0,0,0,3],[0,3,0,1,1,3],[2,11,0,3,1,3],[4,1,2,2,1,3],[8,8,3,1,0,2],[10,4,1,0,0,3]].map(([a,b,c0,d,e,m])=>[encodeSortieId(a,b,c0,d,e),m]));
    game.enterMode('book'); return true;
  }

  if (s === 'debrief') {
    // Fly a full icing descent + final through live physics (deterministic
    // profile inputs), land on the strip, then settle the real debrief.
    c.selectedSortieId=encodeSortieId(2,0,0,0,1); game.launchSortie(false);
    const d=game.sortie.destStrip, r=d.headingDeg*PI/180, st=game.flightState, cl=(v,a,b)=>Math.max(a,Math.min(b,v));
    const x=d.x-sin(r)*3800+cos(r)*16, z=d.z+cos(r)*3800+sin(r)*16, y=d.elevFt*.3048+460;
    const atmo=sampleAtmosphereLayer(y*3.28084,game.sortie.front,x,z,0), spd=86*.514444;
    Object.assign(st,{phase:'FLIGHT',onGround:false,x,z,y,altFt:y*3.28084,yawRad:r,pitchRad:-.04,rollRad:0,throttle:.55,flaps:1,landingLights:true,
      vx:sin(r)*spd+atmo.windX,vz:-cos(r)*spd+atmo.windZ,vy:-2,iceLoad:.52,peakIceLoad:.61,fuelKg:46,elapsedSec:100});
    clearWp(st); let booted=false;
    for(let i=0;i<4000&&!['LANDED','CRASHED','DIVERTED'].includes(st.phase);i++){
      if(st.onGround){stepFlightPhysics(st,{throttleSet:0,pitch:0,roll:0,rudder:0,brakes:true},game.sortie,FJORD_STRIPS,sampleTerrainHeight,.05);continue;}
      const dx=st.x-d.x,dz=st.z-d.z,along=dx*sin(r)-dz*cos(r),cross=dx*cos(r)+dz*sin(r),agl=st.y-d.elevFt*.3048;
      if(!booted&&along>-3700){triggerDeiceCycle(st,game.sortie.airframe);booted=true;}
      if(along>-900)st.flaps=2;
      const gs=Math.max(18,st.groundSpeedKt*.514444), flare=agl<25;
      st.pitchRad=Math.asin(cl(-cl(agl*gs/Math.max(140,-140-along)*1.12,flare?.7:.9,3.6)/Math.max(20,st.airspeedKt*.514444),-.12,.05))-(flare?.008:.03);
      let yawErr=((r-Math.atan2(cross*4,Math.max(150,-along))-st.yawRad+PI*3)%(PI*2))-PI;
      st.rollRad=cl(yawErr*2,-.25,.25);
      st.throttle=cl(.52+((along>-900?70:80)-st.airspeedKt)*.03,.12,.9);
      stepFlightPhysics(st,{throttleDelta:0,pitch:0,roll:0,rudder:cl(yawErr,-1,1)*.5,brakes:false},game.sortie,FJORD_STRIPS,sampleTerrainHeight,.05);
    }
    game.debrief=settleSortieDebrief(c,game.sortie,st,game.loadoutPerf);
    game.mode='debrief'; game.toastTimer=0; game.stepVisualsOnly(.016); game.renderUi(); return true;
  }

  if (s === 'hangar') { c.selectedSortieId=baseId; game.enterMode('hangar'); return true; }
  return false;
}
