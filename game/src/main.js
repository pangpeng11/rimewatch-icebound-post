// RIMEWATCH — Entry point, campaign/flight state machine, Three.js loop & camera rig.
// Static import order places signature gameplay modules first for the dossier outline.
import { sampleAtmosphereLayer, triggerDeiceCycle, computeIcingDilemma } from './icing-and-layers.js';
import { FJORD_STRIPS, decodeSortie, encodeSortieId, SORTIE_CATALOG_STATS } from './sortie-generator.js';
import { createFlightState, stepFlightPhysics, projectStallSinkTrajectory, computeCrosswindCrab, dropMailSack } from './flight-model.js';
import { loadCampaign, saveCampaign, computeLoadoutPerformance, applyBootRepair, settleSortieDebrief, clampLoadoutForSortie } from './campaign-and-loadout.js';
import { buildAirframeMesh, setAircraftCockpitMode, updateAircraftVisuals, buildHangarDiorama, syncHangarLoadoutProps } from './aircraft-and-ice.js';
import { drawFlightHudAndCockpit } from './cockpit-and-hud.js';
import { renderScreenOverlay } from './book-and-hangar-screens.js';
import { createFjordWorld, sampleTerrainHeight, applyWeatherFrontVisuals, syncMissionMarkers, updateGuidanceAndStallCurve, updateWorldAnimation } from './fjord-world.js';
import { AudioEngine } from './audio-engine.js';
import { InputController } from './input-controls.js';
import { loadFlightScenario } from './scenario-presets.js';

const TH = globalThis.THREE, { sin, cos, min, max, round } = Math;

export class RimewatchGame {
  constructor() {
    const g=this, $=(id)=>document.getElementById(id);
    g.canvas3d=$('viewport'); g.hudCanvas=$('hud-canvas'); g.hudCtx=g.hudCanvas.getContext('2d'); g.screenRoot=$('screen-root');
    g.renderer=new TH.WebGLRenderer({canvas:g.canvas3d,antialias:true,powerPreference:'high-performance'});
    g.renderer.setPixelRatio(min(window.devicePixelRatio||1,2)); g.renderer.toneMapping=TH.ACESFilmicToneMapping; g.renderer.toneMappingExposure=1.12;
    g.scene=new TH.Scene(); g.camera=new TH.PerspectiveCamera(58,1.6,.3,22e3);
    g.world=createFjordWorld(g.scene); g.hangar=buildHangarDiorama(); g.scene.add(g.hangar);
    g.audio=new AudioEngine(); g.campaign=loadCampaign(); g.sortie=decodeSortie(g.campaign.selectedSortieId);
    g.aircraft=g.aircraftTypeId=g.flightState=g.loadoutPerf=g.lastAtmo=g.lastDilemma=g.lastStallPts=g.debrief=null;
    g.mode=g.prevModeBeforeHelp='title'; g.cameraMode='chase';
    g.showCoverBanner=g.coverCameraAngle=g.paused=false; g.timeSec=g.toastTimer=g.trajAccum=0; g.toastText='';

    const fly=()=>g.mode==='flight'&&!g.paused&&g.flightState, sv=()=>saveCampaign(g.campaign);
    g.input=new InputController(g.canvas3d,{
      isFlying:()=>Boolean(fly()), isOrbitCamera:()=>g.mode==='flight'&&g.cameraMode==='orbit',
      onUnlockAudio:()=>g.audio.unlock(), onDeice:()=>g.handleDeice(), onDilemma:(k)=>g.handleDilemmaChoice(k),
      onCycleCamera:()=>{if(g.mode==='flight'){const o=['chase','cockpit','orbit'];g.cameraMode=o[(o.indexOf(g.cameraMode)+1)%3];g.refreshGuidance3d();g.toast(`CAMERA: ${g.cameraMode.toUpperCase()}`);}},
      onCycleFlaps:()=>{const st=fly();if(st){st.flaps=(st.flaps+1)%3;g.audio.playTone(420+st.flaps*60,.06);g.toast(`FLAPS ${st.flaps*15}°`);}},
      onToggleGear:()=>{const st=fly();if(!st)return;if(g.sortie.airframe.id!=='amphibian')return g.toast('FIXED LANDING GEAR');st.gearDown=!st.gearDown;g.audio.playTone(340,.1);g.toast(st.gearDown?'WHEELS DOWN':'WHEELS RETRACTED');},
      onToggleLights:()=>{const st=fly();if(st){st.landingLights=!st.landingLights;g.audio.playTone(680,.05);g.toast(st.landingLights?'LANDING LIGHTS ON':'LANDING LIGHTS OFF');}},
      onDropMail:()=>{const st=fly();if(st&&g.lastAtmo&&dropMailSack(st,g.lastAtmo)){g.audio.playTone(520,.12);g.toast(`MAIL SACK DROPPED (${st.dropsCompleted}/3)`);}},
      onToggleMute:()=>g.toast(g.audio.toggleMute()?'AUDIO MUTED':'AUDIO UNMUTED'),
      onTogglePause:()=>g.togglePause(), onToggleHelp:()=>g.enterMode(g.mode==='help'?g.prevModeBeforeHelp:'help'),
      onRestart:()=>{if(['flight','pause','debrief'].includes(g.mode))g.launchSortie(false);},
      onWheelThrottle:(d)=>{if(g.flightState)g.flightState.throttle=max(0,min(1,g.flightState.throttle+d));},
      onToast:(t)=>g.toast(t),
    });

    g.actions={
      'go-book':()=>g.enterMode('book'), 'go-hangar':()=>g.enterMode('hangar'),
      'go-help':()=>g.enterMode(g.mode==='help'?g.prevModeBeforeHelp:'help'), 'close-help':()=>g.enterMode(g.prevModeBeforeHelp),
      'launch-now':()=>g.launchSortie(false), refly:()=>g.launchSortie(false), resume:()=>g.togglePause(),
      'random-sortie':()=>{g.campaign.selectedSortieId=1+Math.floor(Math.random()*SORTIE_CATALOG_STATS.totalSorties);g.refreshSortie();g.renderUi();},
      'repair-boots':()=>{const r=applyBootRepair(g.campaign,g.sortie.airframe.id);g.audio.playTone(r.ok?720:280,.12);g.toast(r.msg);g.syncHangarVisuals();g.renderUi();},
      'fly-patched':()=>{g.campaign.flyPatched=true;sv();g.audio.playTone(460,.08);g.toast('FLYING PATCHED · KEEP PURSE, EXPECT ASYM SHED');g.renderUi();},
      selectParam:(k,v)=>{const n={...g.sortie,[k]:v};g.campaign.selectedSortieId=encodeSortieId(n.stripIdx,n.jobIdx,n.airframeIdx,n.frontIdx,n.startStateIdx);sv();g.audio.playTone(540,.05);g.refreshSortie();g.renderUi();},
      updateLoadout:(k,v)=>{g.campaign.loadout[k]=v;g.campaign.loadout=clampLoadoutForSortie(g.campaign.loadout,g.sortie);sv();g.syncHangarVisuals();g.renderUi();},
    };

    window.addEventListener('resize',()=>g.resize()); g.resize(); g.refreshSortie();
    const shot=new URLSearchParams(window.location.search).get('shot');
    if (shot && loadFlightScenario(g,shot)) { g.renderFrame(.016); requestAnimationFrame(()=>{g.renderFrame(.016);window.__shotReady=true;}); }
    else { g.enterMode('title'); g.lastTick=performance.now(); g.renderer.setAnimationLoop((now)=>g.tick(now)); }
    window.__rimewatch=g;
  }

  resize() {
    const w=window.innerWidth||1280, h=window.innerHeight||800, dpr=min(window.devicePixelRatio||1,2);
    this.renderer.setSize(w,h,false); this.camera.aspect=w/h; this.camera.updateProjectionMatrix();
    this.hudCanvas.width=round(w*dpr); this.hudCanvas.height=round(h*dpr);
    this.hudCanvas.style.width=`${w}px`; this.hudCanvas.style.height=`${h}px`; this.hudCtx.setTransform(dpr,0,0,dpr,0,0);
  }

  refreshSortie() {
    const g=this; g.sortie=decodeSortie(g.campaign.selectedSortieId); g.campaign.loadout=clampLoadoutForSortie(g.campaign.loadout,g.sortie);
    applyWeatherFrontVisuals(g.world,g.scene,g.sortie.front);
    if (!g.aircraft||g.aircraftTypeId!==g.sortie.airframe.id) {
      if (g.aircraft) g.scene.remove(g.aircraft.root,g.aircraft.chunkMesh);
      g.aircraft=buildAirframeMesh(g.sortie.airframe); g.aircraftTypeId=g.sortie.airframe.id; g.scene.add(g.aircraft.root,g.aircraft.chunkMesh);
    }
  }

  syncWaypoints() { if (this.flightState) syncMissionMarkers(this.world,this.flightState,this.sortie.destStrip.headingDeg); }
  syncHangarVisuals() {
    if (this.mode!=='hangar'||!this.flightState) return;
    const perf=computeLoadoutPerformance(this.sortie,this.campaign.loadout,this.campaign);
    this.flightState.bootHealthPct=perf.bootHealthPct; syncHangarLoadoutProps(this.hangar,perf); updateAircraftVisuals(this.aircraft,this.flightState,.016,0);
  }

  enterMode(mode) {
    const g=this; if (mode==='help'&&g.mode!=='help') g.prevModeBeforeHelp=g.mode;
    g.mode=mode; g.paused=mode==='pause'; g.showCoverBanner=g.coverCameraAngle=false;
    g.hangar.visible=mode==='hangar'; g.world.snowField.pts.visible=mode!=='hangar';
    g.refreshSortie(); setAircraftCockpitMode(g.aircraft,false); updateGuidanceAndStallCurve(g.world,null,null,null,null,false);
    const st=createFlightState(g.sortie,g.campaign.loadout,g.campaign.fleet[g.sortie.airframe.id]);
    if (mode==='hangar') {
      const hx=-4110, hz=4600, hy=48*.3048+2.05; g.hangar.position.set(hx,hy,hz); g.hangar.rotation.y=0;
      Object.assign(st,{x:hx+2.9,y:hy+.08,z:hz-2.9,yawRad:-.56,pitchRad:.01,rollRad:0,throttle:0,iceLoad:g.sortie.startState.initialIce,landingLights:false});
      g.flightState=st; g.syncHangarVisuals();
    } else if (mode==='title'||mode==='book') {
      const d=g.sortie.destStrip;
      Object.assign(st,{phase:'FLIGHT',onGround:false,x:d.x-1500,z:d.z+1100,y:460,altFt:1510,yawRad:.85,headingDeg:49,rollRad:.12,airspeedKt:94,iceLoad:.34,landingLights:true});
      g.flightState=st; g.syncWaypoints(); updateAircraftVisuals(g.aircraft,st,.016,g.timeSec);
    }
    g.renderUi();
  }

  launchSortie(airStart = false) {
    const g=this; g.refreshSortie(); g.loadoutPerf=computeLoadoutPerformance(g.sortie,g.campaign.loadout,g.campaign);
    if (g.loadoutPerf.overweight) { g.toast('OVERWEIGHT — TRIM LOAD IN HANGAR'); return g.enterMode('hangar'); }
    g.hangar.visible=false; g.world.snowField.pts.visible=true; g.mode='flight'; g.paused=g.showCoverBanner=g.coverCameraAngle=false;
    g.cameraMode='chase'; g.debrief=null; g.input.clearKeys(); setAircraftCockpitMode(g.aircraft,false);
    const st=g.flightState=createFlightState(g.sortie,g.loadoutPerf.loadout,g.campaign.fleet[g.sortie.airframe.id]);
    if (airStart) Object.assign(st,{onGround:false,phase:'FLIGHT',y:st.y+450,airspeedKt:90});
    g.syncWaypoints(); g.lastAtmo=sampleAtmosphereLayer(st.altFt,g.sortie.front,st.x,st.z,0);
    g.lastDilemma=computeIcingDilemma(st,g.sortie,FJORD_STRIPS,sampleTerrainHeight,g.lastAtmo);
    g.refreshGuidance3d(); g.renderUi(); g.toast(`SORTIE #${g.sortie.id}: ${g.sortie.job.name.toUpperCase()} → ${g.sortie.destStrip.name}`);
  }

  refreshGuidance3d() {
    const g=this, st=g.flightState;
    if (!st||st.onGround||g.cameraMode==='cockpit') return updateGuidanceAndStallCurve(g.world,null,null,null,null,false);
    const show=Boolean(g.lastDilemma?.active);
    g.lastStallPts=show?projectStallSinkTrajectory(st,g.sortie,FJORD_STRIPS,sampleTerrainHeight,6):null;
    updateGuidanceAndStallCurve(g.world,st,g.lastStallPts,g.lastDilemma,g.sortie,show);
  }

  handleDeice() { if(this.mode!=='flight'||this.paused||!this.flightState)return; const r=triggerDeiceCycle(this.flightState,this.sortie.airframe); if(r.activated){this.audio.playBootCycleAndIceCrack();this.toast(`DE-ICE FIRED · ${r.reason}`);}else{this.audio.playTone(240,.14);this.toast(r.reason);} }
  handleDilemmaChoice(k) { if(this.mode!=='flight'||!this.flightState)return; this.flightState.dilemmaChoice=k; this.flightState.dilemmaPinned=true; this.audio.playTone(620+k*80,.08); if(this.lastDilemma?.options?.[k-1])this.toast(`GUIDANCE [${k}]: ${this.lastDilemma.options[k-1].title}`); this.refreshGuidance3d(); }
  togglePause() { if(this.mode==='flight'||this.mode==='pause'){this.paused=this.mode==='flight';this.mode=this.paused?'pause':'flight';this.renderUi();} }
  toast(m) { this.toastText=m; this.toastTimer=3.2; }
  renderUi() { renderScreenOverlay(this.screenRoot,this.mode,{campaign:this.campaign,sortie:this.sortie,debrief:this.debrief},this.actions); }

  stepVisualsOnly(dt) {
    const g=this, st=g.flightState; g.timeSec+=dt; updateAircraftVisuals(g.aircraft,st,dt,g.timeSec);
    g.lastAtmo=sampleAtmosphereLayer(st.altFt,g.sortie.front,st.x,st.z,g.timeSec);
    g.lastDilemma=computeIcingDilemma(st,g.sortie,FJORD_STRIPS,sampleTerrainHeight,g.lastAtmo);
  }

  tick(now) {
    const g=this, st=g.flightState, dt=min(.05,max(1e-3,(now-(g.lastTick||now))/1e3));
    g.lastTick=now; if(g.toastTimer>0)g.toastTimer=max(0,g.toastTimer-dt);
    if (g.mode==='flight'&&!g.paused&&st) {
      g.timeSec+=dt; g.lastAtmo=stepFlightPhysics(st,g.input.sampleFlightInput(),g.sortie,FJORD_STRIPS,sampleTerrainHeight,dt);
      g.lastDilemma=computeIcingDilemma(st,g.sortie,FJORD_STRIPS,sampleTerrainHeight,g.lastAtmo);
      if ((g.trajAccum+=dt)>=.2) { g.trajAccum=0; g.refreshGuidance3d(); }
      updateAircraftVisuals(g.aircraft,st,dt,g.timeSec);
      if (['LANDED','DIVERTED','CRASHED'].includes(st.phase)) { g.debrief=settleSortieDebrief(g.campaign,g.sortie,st,g.loadoutPerf); g.audio.playTone(st.phase==='CRASHED'?140:760,.25); g.mode='debrief'; g.renderUi(); }
    } else if ((g.mode==='title'||g.mode==='book')&&st) { g.timeSec+=dt; st.x+=sin(st.yawRad)*26*dt; st.z-=cos(st.yawRad)*26*dt; updateAircraftVisuals(g.aircraft,st,dt,g.timeSec); }
    g.audio.updateFlight(st||{},g.mode==='flight'&&!g.paused,g.sortie.airframe.id==='twin'); g.renderFrame(dt);
  }

  updateCamera() {
    const g=this, st=g.flightState, cam=g.camera; if (!st) return;
    setAircraftCockpitMode(g.aircraft,g.mode==='flight'&&g.cameraMode==='cockpit');
    if (g.mode==='hangar') { const p=g.hangar.position; cam.position.set(p.x+2.6,p.y+5.2,p.z-18.4); cam.lookAt(p.x+.8,p.y+.5,p.z+2.2); return; }
    const sY=sin(st.yawRad), cY=cos(st.yawRad);
    if (g.cameraMode==='cockpit') { const ex=st.x-cY*.25-sY*.55, ey=st.y+.48, ez=st.z-sY*.25+cY*.55; cam.position.set(ex,ey,ez); cam.lookAt(ex+sY*cos(st.pitchRad)*240,ey+sin(st.pitchRad-.04)*240,ez-cY*cos(st.pitchRad)*240); cam.rotateZ(-st.rollRad*.32); return; }
    if (g.cameraMode==='orbit') { const oy=g.input.orbitYaw+st.yawRad, op=g.input.orbitPitch; cam.position.set(st.x-sin(oy)*cos(op)*21,st.y+sin(op)*21+2.5,st.z+cos(oy)*cos(op)*21); cam.lookAt(st.x,st.y+.8,st.z); return; }
    const cov=g.coverCameraAngle, bk=cov?16.6:17.5, sd=cov?3.4:0, up=cov?5.9:4.5;
    cam.position.set(st.x-sY*bk+cY*sd,st.y+up,st.z+cY*bk+sY*sd); cam.lookAt(st.x+sY*(cov?95:26)+cY*(cov?10:0),st.y+(cov?-10.8:.6),st.z-cY*(cov?95:26)+sY*(cov?10:0));
  }

  projectWorldAnchors(w, h) {
    const g=this; if (!g.showCoverBanner||!g.flightState) return [];
    const list=[...(g.world.guidanceAnchors||[])], d=g.sortie.destStrip, r=(d.headingDeg*Math.PI)/180;
    list.push({x:d.x+sin(r)*210+cos(r)*65,y:d.elevFt*.3048+44,z:d.z-cos(r)*210+sin(r)*65,label:`RWY ${String(round(d.headingDeg/10)).padStart(2,'0')} · ${d.name.toUpperCase()}`,color:'#ffd166',kind:'rwy'});
    g.camera.updateMatrixWorld(); const v=new TH.Vector3();
    return list.map((a)=>{v.set(a.x,a.y,a.z).project(g.camera);return {...a,visible:v.z>-1&&v.z<1,sx:(v.x*.5+.5)*w,sy:(-v.y*.5+.5)*h};});
  }

  renderFrame(dt) {
    const g=this, st=g.flightState, w=window.innerWidth||1280, h=window.innerHeight||800;
    g.updateCamera(); if(st)updateWorldAnimation(g.world,st,g.camera,dt,g.timeSec); g.renderer.render(g.scene,g.camera);
    if (g.mode==='flight'||g.mode==='pause') {
      const atmo=g.lastAtmo||sampleAtmosphereLayer(st.altFt,g.sortie.front,0,0,0);
      drawFlightHudAndCockpit(g.hudCtx,w,h,{state:st,sortie:g.sortie,atmo,dilemma:g.lastDilemma,cameraMode:g.cameraMode,showCoverBanner:g.showCoverBanner,projectedAnchors:g.projectWorldAnchors(w,h),xwind:computeCrosswindCrab(st,atmo,g.sortie.destStrip.headingDeg),toast:g.toastTimer>0?g.toastText:'',mouseSteer:g.input.mouseSteer,paused:g.paused});
    } else g.hudCtx.clearRect(0,0,w,h);
  }
}

new RimewatchGame();
