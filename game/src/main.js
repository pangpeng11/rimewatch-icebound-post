// RIMEWATCH — Entry point, campaign/flight state machine, Three.js loop & camera rig.
// Static import order places signature gameplay modules first for the dossier outline.
import { sampleAtmosphereLayer, triggerDeiceCycle, computeIcingDilemma } from './icing-and-layers.js';
import { FJORD_STRIPS, decodeSortie, encodeSortieId, SORTIE_CATALOG_STATS } from './sortie-generator.js';
import { createFlightState, stepFlightPhysics, dropMailSack } from './flight-model.js';
import { loadCampaign, saveCampaign, computeLoadoutPerformance, applyBootRepair, settleSortieDebrief, clampLoadoutForSortie } from './campaign-and-loadout.js';
import { buildAirframeMesh, setAircraftCockpitMode, updateAircraftVisuals, buildHangarDiorama } from './aircraft-and-ice.js';
import { drawFlightHudAndCockpit } from './cockpit-and-hud.js';
import { renderScreenOverlay } from './book-and-hangar-screens.js';
import { createFjordWorld, sampleTerrainHeight, applyWeatherFrontVisuals, syncMissionMarkers, updateWorldAnimation } from './fjord-world.js';
import { AudioEngine } from './audio-engine.js';
import { InputController } from './input-controls.js';
import { applyDeterministicShot } from './screenshot-staging.js';

const THREE = globalThis.THREE;

class RimewatchGame {
  constructor() {
    this.canvas3d = document.getElementById('viewport');
    this.hudCanvas = document.getElementById('hud-canvas');
    this.hudCtx = this.hudCanvas.getContext('2d');
    this.screenRoot = document.getElementById('screen-root');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas3d, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 22000);
    this.world = createFjordWorld(this.scene);
    this.hangar = buildHangarDiorama(); this.scene.add(this.hangar);
    this.audio = new AudioEngine();
    this.campaign = loadCampaign();
    this.sortie = decodeSortie(this.campaign.selectedSortieId);
    this.aircraft = this.aircraftTypeId = this.flightState = this.loadoutPerf = this.lastAtmo = this.lastDilemma = this.debrief = null;
    this.mode = this.prevModeBeforeHelp = 'title'; this.cameraMode = 'chase';
    this.showCoverBanner = this.coverCameraAngle = this.paused = false;
    this.timeSec = this.toastTimer = 0; this.toastText = '';

    this.input = new InputController(this.canvas3d, {
      isFlying: () => this.mode === 'flight' && !this.paused,
      isOrbitCamera: () => this.mode === 'flight' && this.cameraMode === 'orbit',
      onUnlockAudio: () => this.audio.unlock(),
      onDeice: () => this.handleDeice(), onDilemma: (k) => this.handleDilemmaChoice(k),
      onCycleCamera: () => this.cycleCamera(), onCycleFlaps: () => this.cycleFlaps(),
      onToggleGear: () => this.toggleGear(), onToggleLights: () => this.toggleLights(), onDropMail: () => this.handleDropMail(),
      onToggleMute: () => this.toast(this.audio.toggleMute() ? 'AUDIO MUTED' : 'AUDIO UNMUTED'),
      onTogglePause: () => this.togglePause(), onToggleHelp: () => this.toggleHelp(),
      onRestart: () => { if (['flight', 'pause', 'debrief'].includes(this.mode)) this.launchSortie(false); },
      onWheelThrottle: (d) => { if (this.flightState) this.flightState.throttle = Math.max(0, Math.min(1, this.flightState.throttle + d)); },
      onToast: (t) => this.toast(t),
    });

    this.actions = {
      'go-book': () => this.enterMode('book'), 'go-hangar': () => this.enterMode('hangar'),
      'go-help': () => this.toggleHelp(), 'close-help': () => this.enterMode(this.prevModeBeforeHelp),
      'launch-now': () => this.launchSortie(false), 'refly': () => this.launchSortie(false), 'resume': () => this.togglePause(),
      'random-sortie': () => { this.campaign.selectedSortieId = 1 + Math.floor(Math.random() * SORTIE_CATALOG_STATS.totalSorties); this.refreshSortie(); this.renderUi(); },
      'repair-boots': () => { const r = applyBootRepair(this.campaign, this.sortie.airframe.id); this.audio.playTone(r.ok ? 720 : 280, 0.12); this.toast(r.msg); this.renderUi(); },
      selectParam: (k, v) => {
        const s = this.sortie, n = { stripIdx: s.stripIdx, jobIdx: s.jobIdx, airframeIdx: s.airframeIdx, frontIdx: s.frontIdx, startStateIdx: s.startStateIdx, [k]: v };
        this.campaign.selectedSortieId = encodeSortieId(n.stripIdx, n.jobIdx, n.airframeIdx, n.frontIdx, n.startStateIdx);
        saveCampaign(this.campaign); this.audio.playTone(540, 0.05); this.refreshSortie(); this.renderUi();
      },
      updateLoadout: (k, v) => { this.campaign.loadout[k] = v; saveCampaign(this.campaign); this.renderUi(); },
    };

    window.addEventListener('resize', () => this.resize());
    this.resize(); this.refreshSortie();
    const shot = new URLSearchParams(window.location.search).get('shot');
    if (shot && applyDeterministicShot(this, shot)) {
      this.renderFrame(0.016);
      requestAnimationFrame(() => { this.renderFrame(0.016); window.__shotReady = true; });
    } else {
      this.enterMode('title'); this.lastTick = performance.now();
      this.renderer.setAnimationLoop((now) => this.tick(now));
    }
    window.__rimewatch = this;
  }

  resize() {
    const w = window.innerWidth || 1280, h = window.innerHeight || 720, dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.hudCanvas.width = Math.round(w * dpr); this.hudCanvas.height = Math.round(h * dpr);
    this.hudCanvas.style.width = `${w}px`; this.hudCanvas.style.height = `${h}px`; this.hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  refreshSortie() {
    this.sortie = decodeSortie(this.campaign.selectedSortieId);
    this.campaign.loadout = clampLoadoutForSortie(this.campaign.loadout, this.sortie);
    applyWeatherFrontVisuals(this.world, this.scene, this.sortie.front);
    if (!this.aircraft || this.aircraftTypeId !== this.sortie.airframe.id) {
      if (this.aircraft) this.scene.remove(this.aircraft.root, this.aircraft.chunkMesh);
      this.aircraft = buildAirframeMesh(this.sortie.airframe); this.aircraftTypeId = this.sortie.airframe.id;
      this.scene.add(this.aircraft.root, this.aircraft.chunkMesh);
    }
  }

  syncWaypoints() { if (this.flightState) syncMissionMarkers(this.world, this.flightState, this.sortie.destStrip.headingDeg); }

  enterMode(mode) {
    if (mode === 'help' && this.mode !== 'help') this.prevModeBeforeHelp = this.mode;
    this.mode = mode; this.paused = mode === 'pause'; this.showCoverBanner = this.coverCameraAngle = false;
    this.hangar.visible = mode === 'hangar'; this.refreshSortie(); setAircraftCockpitMode(this.aircraft, false);
    const st = createFlightState(this.sortie, this.campaign.loadout, this.campaign.fleet[this.sortie.airframe.id]);
    if (mode === 'hangar') {
      const hx = -4110, hz = 4600, hy = 48 * 0.3048 + 2.05;
      this.hangar.position.set(hx, hy, hz); this.hangar.rotation.y = 0;
      Object.assign(st, { x: hx + 4.4, y: hy + 0.14, z: hz + 0.8, yawRad: -0.62, pitchRad: 0.02, rollRad: 0, throttle: 0, iceLoad: Math.max(0.32, this.sortie.startState.initialIce), landingLights: true });
      this.flightState = st; updateAircraftVisuals(this.aircraft, st, 0.016, 0);
    } else if (mode === 'title' || mode === 'book') {
      const d = this.sortie.destStrip;
      Object.assign(st, { phase: 'FLIGHT', onGround: false, x: d.x - 1500, z: d.z + 1100, y: 460, altFt: 1510, yawRad: 0.85, headingDeg: 49, rollRad: 0.12, airspeedKt: 94, iceLoad: 0.34, landingLights: true });
      this.flightState = st; this.syncWaypoints(); updateAircraftVisuals(this.aircraft, st, 0.016, this.timeSec);
    }
    this.renderUi();
  }

  launchSortie(airStart = false) {
    this.refreshSortie();
    this.loadoutPerf = computeLoadoutPerformance(this.sortie, this.campaign.loadout, this.campaign);
    if (this.loadoutPerf.overweight) { this.toast('OVERWEIGHT — TRIM LOAD IN HANGAR'); return this.enterMode('hangar'); }
    this.hangar.visible = false; this.mode = 'flight'; this.paused = this.showCoverBanner = this.coverCameraAngle = false;
    this.cameraMode = 'chase'; this.debrief = null; this.input.clearKeys(); setAircraftCockpitMode(this.aircraft, false);
    this.flightState = createFlightState(this.sortie, this.loadoutPerf.loadout, this.campaign.fleet[this.sortie.airframe.id]);
    if (airStart) Object.assign(this.flightState, { onGround: false, phase: 'FLIGHT', y: this.flightState.y + 450, airspeedKt: 90 });
    this.syncWaypoints();
    this.lastAtmo = sampleAtmosphereLayer(this.flightState.altFt, this.sortie.front, this.flightState.x, this.flightState.z, 0);
    this.lastDilemma = computeIcingDilemma(this.flightState, this.sortie, FJORD_STRIPS, sampleTerrainHeight, this.lastAtmo);
    this.renderUi();
    this.toast(`SORTIE #${this.sortie.id}: ${this.sortie.job.name.toUpperCase()} → ${this.sortie.destStrip.name}`);
  }

  handleDeice() {
    if (this.mode !== 'flight' || this.paused || !this.flightState) return;
    const r = triggerDeiceCycle(this.flightState, this.sortie.airframe);
    if (r.activated) { this.audio.playBootCycleAndIceCrack(); this.toast(`DE-ICE FIRED · ${r.reason}`); }
    else { this.audio.playTone(240, 0.14); this.toast(r.reason); }
  }
  handleDilemmaChoice(k) {
    if (this.mode !== 'flight' || !this.flightState) return;
    this.flightState.dilemmaChoice = k; this.flightState.dilemmaPinned = true;
    this.audio.playTone(620 + k * 80, 0.08);
    if (this.lastDilemma?.options?.[k - 1]) this.toast(`GUIDANCE [${k}]: ${this.lastDilemma.options[k - 1].title}`);
  }
  cycleCamera() { if (this.mode === 'flight') { const o = ['chase', 'cockpit', 'orbit']; this.cameraMode = o[(o.indexOf(this.cameraMode) + 1) % 3]; this.toast(`CAMERA: ${this.cameraMode.toUpperCase()}`); } }
  cycleFlaps() { if (this.mode === 'flight' && this.flightState) { this.flightState.flaps = (this.flightState.flaps + 1) % 3; this.audio.playTone(420 + this.flightState.flaps * 60, 0.06); this.toast(`FLAPS ${this.flightState.flaps * 15}°`); } }
  toggleGear() {
    if (this.mode !== 'flight' || !this.flightState) return;
    if (this.sortie.airframe.id !== 'amphibian') return this.toast('FIXED LANDING GEAR');
    this.flightState.gearDown = !this.flightState.gearDown; this.audio.playTone(340, 0.1);
    this.toast(this.flightState.gearDown ? 'WHEELS DOWN' : 'WHEELS RETRACTED');
  }
  toggleLights() { if (this.mode === 'flight' && this.flightState) { this.flightState.landingLights = !this.flightState.landingLights; this.audio.playTone(680, 0.05); this.toast(this.flightState.landingLights ? 'LANDING LIGHTS ON' : 'LANDING LIGHTS OFF'); } }
  handleDropMail() { if (this.mode === 'flight' && this.flightState && this.lastAtmo && dropMailSack(this.flightState, this.lastAtmo)) { this.audio.playTone(520, 0.12); this.toast(`MAIL SACK DROPPED (${this.flightState.dropsCompleted}/3)`); } }
  togglePause() { if (this.mode === 'flight' || this.mode === 'pause') { this.paused = this.mode === 'flight'; this.mode = this.paused ? 'pause' : 'flight'; this.renderUi(); } }
  toggleHelp() { this.enterMode(this.mode === 'help' ? this.prevModeBeforeHelp : 'help'); }
  toast(m) { this.toastText = m; this.toastTimer = 3.2; }
  renderUi() { renderScreenOverlay(this.screenRoot, this.mode, { campaign: this.campaign, sortie: this.sortie, debrief: this.debrief }, this.actions); }

  stepVisualsOnly(dt) {
    this.timeSec += dt; updateAircraftVisuals(this.aircraft, this.flightState, dt, this.timeSec);
    this.lastAtmo = sampleAtmosphereLayer(this.flightState.altFt, this.sortie.front, this.flightState.x, this.flightState.z, this.timeSec);
    this.lastDilemma = computeIcingDilemma(this.flightState, this.sortie, FJORD_STRIPS, sampleTerrainHeight, this.lastAtmo);
  }

  tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - (this.lastTick || now)) / 1000));
    this.lastTick = now; if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.mode === 'flight' && !this.paused && this.flightState) {
      this.timeSec += dt;
      this.lastAtmo = stepFlightPhysics(this.flightState, this.input.sampleFlightInput(), this.sortie, FJORD_STRIPS, sampleTerrainHeight, dt);
      this.lastDilemma = computeIcingDilemma(this.flightState, this.sortie, FJORD_STRIPS, sampleTerrainHeight, this.lastAtmo);
      updateAircraftVisuals(this.aircraft, this.flightState, dt, this.timeSec);
      if (['LANDED', 'DIVERTED', 'CRASHED'].includes(this.flightState.phase)) {
        this.debrief = settleSortieDebrief(this.campaign, this.sortie, this.flightState, this.loadoutPerf);
        this.audio.playTone(this.flightState.phase === 'CRASHED' ? 140 : 760, 0.25);
        this.mode = 'debrief'; this.renderUi();
      }
    } else if ((this.mode === 'title' || this.mode === 'book') && this.flightState) {
      this.timeSec += dt; this.flightState.x += Math.sin(this.flightState.yawRad) * 26 * dt; this.flightState.z -= Math.cos(this.flightState.yawRad) * 26 * dt;
      updateAircraftVisuals(this.aircraft, this.flightState, dt, this.timeSec);
    }
    this.audio.updateFlight(this.flightState || {}, this.mode === 'flight' && !this.paused, this.sortie.airframe.id === 'twin');
    this.renderFrame(dt);
  }

  updateCamera() {
    const st = this.flightState; if (!st) return;
    setAircraftCockpitMode(this.aircraft, this.mode === 'flight' && this.cameraMode === 'cockpit');
    if (this.mode === 'hangar') {
      const p = this.hangar.position;
      this.camera.position.set(p.x + 3.2, p.y + 2.65, p.z - 15.8); this.camera.lookAt(p.x + 0.4, p.y + 0.55, p.z + 1.2);
      return;
    }
    const sY = Math.sin(st.yawRad), cY = Math.cos(st.yawRad);
    if (this.cameraMode === 'cockpit') {
      const ex = st.x - cY * 0.25 - sY * 0.55, ey = st.y + 0.46, ez = st.z - sY * 0.25 + cY * 0.55;
      this.camera.position.set(ex, ey, ez);
      this.camera.lookAt(ex + sY * Math.cos(st.pitchRad) * 220, ey + Math.sin(st.pitchRad - 0.025) * 220, ez - cY * Math.cos(st.pitchRad) * 220);
      this.camera.rotateZ(-st.rollRad * 0.42);
      return;
    }
    if (this.cameraMode === 'orbit') {
      const oy = this.input.orbitYaw + st.yawRad, op = this.input.orbitPitch;
      this.camera.position.set(st.x - Math.sin(oy) * Math.cos(op) * 21, st.y + Math.sin(op) * 21 + 2.5, st.z + Math.cos(oy) * Math.cos(op) * 21);
      this.camera.lookAt(st.x, st.y + 0.8, st.z); return;
    }
    const cov = this.coverCameraAngle, bk = cov ? 14.8 : 17.5, sd = cov ? -3.4 : 0, up = cov ? 4.9 : 4.5;
    this.camera.position.set(st.x - sY * bk + cY * sd, st.y + up, st.z + cY * bk + sY * sd);
    this.camera.lookAt(st.x + sY * (cov ? 54 : 26) + cY * (cov ? 14 : 0), st.y + (cov ? -3.8 : 0.6), st.z - cY * (cov ? 54 : 26) + sY * (cov ? 14 : 0));
  }

  renderFrame(dt) {
    this.updateCamera();
    if (this.flightState) updateWorldAnimation(this.world, this.flightState, this.camera, dt, this.timeSec);
    this.renderer.render(this.scene, this.camera);
    const w = window.innerWidth || 1280, h = window.innerHeight || 720;
    if (this.mode === 'flight' || this.mode === 'pause') {
      drawFlightHudAndCockpit(this.hudCtx, w, h, {
        state: this.flightState, sortie: this.sortie,
        atmo: this.lastAtmo || sampleAtmosphereLayer(this.flightState.altFt, this.sortie.front, 0, 0, 0),
        dilemma: this.lastDilemma, cameraMode: this.cameraMode, showCoverBanner: this.showCoverBanner,
        toast: this.toastTimer > 0 ? this.toastText : '', mouseSteer: this.input.mouseSteer, paused: this.paused,
      });
    } else this.hudCtx.clearRect(0, 0, w, h);
  }
}

new RimewatchGame();
