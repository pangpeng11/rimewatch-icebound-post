// RIMEWATCH — Entry point, state machine, Three.js render loop, and camera rig.
// Import order puts signature systems first so the dossier outline reads like the game's design.

import { sampleAtmosphereLayer, triggerDeiceCycle, computeIcingDilemma } from './icing-and-layers.js';
import { FJORD_STRIPS, decodeSortie, encodeSortieId, SORTIE_CATALOG_STATS } from './sortie-generator.js';
import { createFlightState, stepFlightPhysics, dropMailSack } from './flight-model.js';
import { loadCampaign, saveCampaign, computeLoadoutPerformance, applyBootRepair, settleSortieDebrief, clampLoadoutForSortie } from './campaign-and-loadout.js';
import { buildAirframeMesh, updateAircraftVisuals, buildHangarDiorama } from './aircraft-and-ice.js';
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
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.35, 22000);

    this.world = createFjordWorld(this.scene);
    this.hangar = buildHangarDiorama();
    this.scene.add(this.hangar);

    this.audio = new AudioEngine();
    this.campaign = loadCampaign();
    this.sortie = decodeSortie(this.campaign.selectedSortieId);
    this.aircraft = null;
    this.aircraftTypeId = null;
    this.flightState = null;
    this.loadoutPerf = null;
    this.lastAtmo = null;
    this.lastDilemma = null;
    this.debrief = null;

    this.mode = 'title'; // title | book | hangar | flight | debrief | pause | help
    this.prevModeBeforeHelp = 'title';
    this.cameraMode = 'chase'; // chase | cockpit | orbit
    this.showCoverBanner = false;
    this.coverCameraAngle = false;
    this.paused = false;
    this.frozenShot = false;
    this.timeSec = 0;
    this.toastText = '';
    this.toastTimer = 0;

    this.input = new InputController(this.canvas3d, {
      isFlying: () => this.mode === 'flight' && !this.paused,
      isOrbitCamera: () => this.mode === 'flight' && this.cameraMode === 'orbit',
      onUnlockAudio: () => this.audio.unlock(),
      onDeice: () => this.handleDeice(),
      onDilemma: (k) => this.handleDilemmaChoice(k),
      onCycleCamera: () => this.cycleCamera(),
      onCycleFlaps: () => this.cycleFlaps(),
      onToggleGear: () => this.toggleGear(),
      onToggleLights: () => this.toggleLights(),
      onDropMail: () => this.handleDropMail(),
      onToggleMute: () => this.toast(this.audio.toggleMute() ? 'AUDIO MUTED' : 'AUDIO UNMUTED'),
      onTogglePause: () => this.togglePause(),
      onRestart: () => { if (this.mode === 'flight' || this.mode === 'pause' || this.mode === 'debrief') this.launchSortie(false); },
      onToggleHelp: () => this.toggleHelp(),
      onWheelThrottle: (d) => { if (this.flightState) this.flightState.throttle = Math.max(0, Math.min(1, this.flightState.throttle + d)); },
      onToast: (t) => this.toast(t),
    });

    this.actions = {
      'go-book': () => this.enterMode('book'),
      'go-hangar': () => this.enterMode('hangar'),
      'go-help': () => this.toggleHelp(),
      'close-help': () => this.enterMode(this.prevModeBeforeHelp),
      'launch-now': () => this.launchSortie(false),
      'refly': () => this.launchSortie(false),
      'resume': () => this.togglePause(),
      'random-sortie': () => {
        this.campaign.selectedSortieId = 1 + Math.floor(Math.random() * SORTIE_CATALOG_STATS.totalSorties);
        this.refreshSortie();
        this.renderUi();
      },
      'repair-boots': () => {
        const res = applyBootRepair(this.campaign, this.sortie.airframe.id);
        this.audio.playTone(res.ok ? 720 : 280, 0.12);
        this.toast(res.msg);
        this.renderUi();
      },
      selectParam: (key, val) => {
        const s = this.sortie;
        const next = { stripIdx: s.stripIdx, jobIdx: s.jobIdx, airframeIdx: s.airframeIdx, frontIdx: s.frontIdx, startStateIdx: s.startStateIdx, [key]: val };
        this.campaign.selectedSortieId = encodeSortieId(next.stripIdx, next.jobIdx, next.airframeIdx, next.frontIdx, next.startStateIdx);
        saveCampaign(this.campaign);
        this.audio.playTone(540, 0.05);
        this.refreshSortie();
        this.renderUi();
      },
      updateLoadout: (key, val) => {
        this.campaign.loadout[key] = val;
        saveCampaign(this.campaign);
        this.renderUi();
      },
    };

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.refreshSortie();

    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot && applyDeterministicShot(this, shot)) {
      this.frozenShot = true;
      this.renderFrame(0.016);
      requestAnimationFrame(() => {
        this.renderFrame(0.016);
        window.__shotReady = true;
      });
    } else {
      this.enterMode('title');
      this.lastTick = performance.now();
      this.renderer.setAnimationLoop((now) => this.tick(now));
    }

    window.__rimewatch = this;
  }

  resize() {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.hudCanvas.width = Math.round(w * dpr);
    this.hudCanvas.height = Math.round(h * dpr);
    this.hudCanvas.style.width = `${w}px`;
    this.hudCanvas.style.height = `${h}px`;
    this.hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  refreshSortie() {
    this.sortie = decodeSortie(this.campaign.selectedSortieId);
    this.campaign.loadout = clampLoadoutForSortie(this.campaign.loadout, this.sortie);
    applyWeatherFrontVisuals(this.world, this.scene, this.sortie.front);
    this.ensureAirframeMesh(this.sortie.airframe);
  }

  ensureAirframeMesh(airframe) {
    if (this.aircraft && this.aircraftTypeId === airframe.id) return;
    if (this.aircraft) {
      this.scene.remove(this.aircraft.root);
      this.scene.remove(this.aircraft.chunkMesh);
    }
    this.aircraft = buildAirframeMesh(airframe);
    this.aircraftTypeId = airframe.id;
    this.scene.add(this.aircraft.root);
    this.scene.add(this.aircraft.chunkMesh);
  }

  enterMode(mode) {
    if (mode === 'help' && this.mode !== 'help') this.prevModeBeforeHelp = this.mode;
    this.mode = mode;
    this.paused = mode === 'pause';
    this.showCoverBanner = false;
    this.coverCameraAngle = false;
    this.hangar.visible = mode === 'hangar';
    this.refreshSortie();

    if (mode === 'hangar') {
      // Park aircraft inside 3D timber hangar facing open fjord doors!
      const hx = -3600;
      const hz = 4100;
      const hy = sampleTerrainHeight(hx, hz) + 1.8;
      this.hangar.position.set(hx, hy, hz);
      this.hangar.rotation.y = 0.52;
      this.flightState = createFlightState(this.sortie, this.campaign.loadout, this.campaign.fleet[this.sortie.airframe.id]);
      this.flightState.x = hx;
      this.flightState.y = hy + 0.1;
      this.flightState.z = hz + 0.8;
      this.flightState.yawRad = -0.52;
      this.flightState.pitchRad = 0.02;
      this.flightState.rollRad = 0;
      this.flightState.throttle = 0;
      this.flightState.iceLoad = this.sortie.startState.initialIce;
      this.flightState.landingLights = true;
      updateAircraftVisuals(this.aircraft, this.flightState, 0.016, 0);
    } else if (mode === 'title' || mode === 'book') {
      this.setupFlybyShowcaseState();
    }
    this.renderUi();
  }

  setupFlybyShowcaseState() {
    const dest = this.sortie.destStrip;
    this.flightState = createFlightState(this.sortie, this.campaign.loadout, this.campaign.fleet[this.sortie.airframe.id]);
    const st = this.flightState;
    st.phase = 'FLIGHT';
    st.onGround = false;
    st.x = dest.x - 1500;
    st.z = dest.z + 1100;
    st.y = 460;
    st.altFt = 1510;
    st.yawRad = 0.85;
    st.headingDeg = 49;
    st.rollRad = 0.12;
    st.airspeedKt = 94;
    st.iceLoad = 0.34;
    st.landingLights = true;
    syncMissionMarkers(this.world, st);
    updateAircraftVisuals(this.aircraft, st, 0.016, this.timeSec);
  }

  launchSortie(airStart = false) {
    this.refreshSortie();
    this.loadoutPerf = computeLoadoutPerformance(this.sortie, this.campaign.loadout, this.campaign);
    if (this.loadoutPerf.overweight) {
      this.toast('OVERWEIGHT — TRIM FUEL OR CARGO IN HANGAR');
      this.enterMode('hangar');
      return;
    }
    this.hangar.visible = false;
    this.mode = 'flight';
    this.paused = false;
    this.showCoverBanner = false;
    this.coverCameraAngle = false;
    this.cameraMode = 'chase';
    this.debrief = null;
    this.input.clearKeys();

    this.flightState = createFlightState(this.sortie, this.loadoutPerf.loadout, this.campaign.fleet[this.sortie.airframe.id]);
    if (airStart) {
      this.flightState.onGround = false;
      this.flightState.phase = 'FLIGHT';
      this.flightState.y += 450;
      this.flightState.airspeedKt = 90;
    }
    syncMissionMarkers(this.world, this.flightState);
    this.lastAtmo = sampleAtmosphereLayer(this.flightState.altFt, this.sortie.front, this.flightState.x, this.flightState.z, 0);
    this.lastDilemma = computeIcingDilemma(this.flightState, this.sortie, FJORD_STRIPS, sampleTerrainHeight, this.lastAtmo);
    this.renderUi();
    this.toast(`SORTIE #${this.sortie.id}: ${this.sortie.job.name.toUpperCase()} → ${this.sortie.destStrip.name}`);
  }

  handleDeice() {
    if (this.mode !== 'flight' || this.paused || !this.flightState) return;
    const res = triggerDeiceCycle(this.flightState, this.sortie.airframe);
    if (res.activated) {
      this.audio.playBootCycleAndIceCrack();
      this.toast(`DE-ICE FIRED · ${res.reason}`);
    } else {
      this.audio.playTone(240, 0.14);
      this.toast(res.reason);
    }
  }

  handleDilemmaChoice(key) {
    if (this.mode !== 'flight' || !this.flightState) return;
    this.flightState.dilemmaChoice = key;
    this.flightState.dilemmaPinned = true;
    const opt = this.lastDilemma?.options?.[key - 1];
    this.audio.playTone(620 + key * 80, 0.08);
    if (opt) this.toast(`GUIDANCE LOCKED [${key}]: ${opt.title}`);
  }

  cycleCamera() {
    if (this.mode !== 'flight') return;
    const order = ['chase', 'cockpit', 'orbit'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.toast(`CAMERA: ${this.cameraMode.toUpperCase()}`);
  }

  cycleFlaps() {
    if (this.mode !== 'flight' || !this.flightState) return;
    this.flightState.flaps = (this.flightState.flaps + 1) % 3;
    this.audio.playTone(420 + this.flightState.flaps * 60, 0.06);
    this.toast(`FLAPS ${this.flightState.flaps === 0 ? 'UP (0°)' : this.flightState.flaps === 1 ? 'TAKEOFF (15°)' : 'LANDING (35°)'}`);
  }

  toggleGear() {
    if (this.mode !== 'flight' || !this.flightState) return;
    if (this.sortie.airframe.id !== 'amphibian') {
      this.toast('FIXED LANDING GEAR ON THIS AIRFRAME');
      return;
    }
    this.flightState.gearDown = !this.flightState.gearDown;
    this.audio.playTone(340, 0.1);
    this.toast(this.flightState.gearDown ? 'AMPHIBIAN WHEELS DOWN' : 'WHEELS RETRACTED FOR WATER');
  }

  toggleLights() {
    if (this.mode !== 'flight' || !this.flightState) return;
    this.flightState.landingLights = !this.flightState.landingLights;
    this.audio.playTone(680, 0.05);
    this.toast(this.flightState.landingLights ? 'LANDING LIGHTS ON' : 'LANDING LIGHTS OFF');
  }

  handleDropMail() {
    if (this.mode !== 'flight' || !this.flightState || !this.lastAtmo) return;
    if (dropMailSack(this.flightState, this.lastAtmo)) {
      this.audio.playTone(520, 0.12);
      this.toast(`MAIL SACK DROPPED (${this.flightState.dropsCompleted}/3) — DRIFTING IN WIND`);
    }
  }

  togglePause() {
    if (this.mode === 'flight') {
      this.mode = 'pause';
      this.paused = true;
      this.renderUi();
    } else if (this.mode === 'pause') {
      this.mode = 'flight';
      this.paused = false;
      this.renderUi();
    }
  }

  toggleHelp() {
    if (this.mode === 'help') this.enterMode(this.prevModeBeforeHelp);
    else this.enterMode('help');
  }

  toast(msg) {
    this.toastText = msg;
    this.toastTimer = 3.2;
  }

  renderUi() {
    renderScreenOverlay(this.screenRoot, this.mode, {
      campaign: this.campaign,
      sortie: this.sortie,
      debrief: this.debrief,
    }, this.actions);
  }

  stepVisualsOnly(dt) {
    this.timeSec += dt;
    updateAircraftVisuals(this.aircraft, this.flightState, dt, this.timeSec);
    this.lastAtmo = sampleAtmosphereLayer(this.flightState.altFt, this.sortie.front, this.flightState.x, this.flightState.z, this.timeSec);
    this.lastDilemma = computeIcingDilemma(this.flightState, this.sortie, FJORD_STRIPS, sampleTerrainHeight, this.lastAtmo);
  }

  tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - (this.lastTick || now)) / 1000));
    this.lastTick = now;
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);

    if (this.mode === 'flight' && !this.paused && this.flightState) {
      this.timeSec += dt;
      const inp = this.input.sampleFlightInput();
      this.lastAtmo = stepFlightPhysics(this.flightState, inp, this.sortie, FJORD_STRIPS, sampleTerrainHeight, dt);
      this.lastDilemma = computeIcingDilemma(this.flightState, this.sortie, FJORD_STRIPS, sampleTerrainHeight, this.lastAtmo);
      updateAircraftVisuals(this.aircraft, this.flightState, dt, this.timeSec);

      if (this.flightState.phase === 'LANDED' || this.flightState.phase === 'DIVERTED' || this.flightState.phase === 'CRASHED') {
        this.debrief = settleSortieDebrief(this.campaign, this.sortie, this.flightState, this.loadoutPerf);
        this.audio.playTone(this.flightState.phase === 'CRASHED' ? 140 : 760, 0.25);
        this.mode = 'debrief';
        this.renderUi();
      }
    } else if (this.mode === 'title' || this.mode === 'book') {
      this.timeSec += dt;
      if (this.flightState) {
        this.flightState.x += Math.sin(this.flightState.yawRad) * 26 * dt;
        this.flightState.z -= Math.cos(this.flightState.yawRad) * 26 * dt;
        updateAircraftVisuals(this.aircraft, this.flightState, dt, this.timeSec);
      }
    }

    this.audio.updateFlight(this.flightState || {}, this.mode === 'flight' && !this.paused, this.sortie.airframe.id === 'twin');
    this.renderFrame(dt);
  }

  updateCamera() {
    const st = this.flightState;
    if (!st) return;

    if (this.mode === 'hangar') {
      // Dramatic 3/4 view inside timber hangar looking past iced wing out open doors to snow peaks!
      const hx = this.hangar.position.x;
      const hy = this.hangar.position.y;
      const hz = this.hangar.position.z;
      this.camera.position.set(hx + 7.2, hy + 2.9, hz - 12.2);
      this.camera.lookAt(hx + 3.4, hy + 0.5, hz + 1.0);
      return;
    }

    const sinY = Math.sin(st.yawRad);
    const cosY = Math.cos(st.yawRad);
    const rightX = cosY;
    const rightZ = sinY;

    if (this.cameraMode === 'cockpit') {
      // Pilot eye seat looking forward over nose & down approach runway, keeping left iced wingtip visible in periphery
      this.aircraft.root.visible = true;
      const eyeX = st.x - rightX * 0.42 + sinY * 1.15;
      const eyeY = st.y + 0.88;
      const eyeZ = st.z - rightZ * 0.42 - cosY * 1.15;
      this.camera.position.set(eyeX, eyeY, eyeZ);
      const lookDist = 180;
      this.camera.lookAt(
        eyeX + sinY * Math.cos(st.pitchRad) * lookDist,
        eyeY + Math.sin(st.pitchRad - 0.04) * lookDist,
        eyeZ - cosY * Math.cos(st.pitchRad) * lookDist
      );
      this.camera.rotateZ(-st.rollRad * 0.55);
      return;
    }

    if (this.cameraMode === 'orbit') {
      const dist = 21;
      const oy = this.input.orbitYaw + st.yawRad;
      const op = this.input.orbitPitch;
      this.camera.position.set(
        st.x - Math.sin(oy) * Math.cos(op) * dist,
        st.y + Math.sin(op) * dist + 2.5,
        st.z + Math.cos(oy) * Math.cos(op) * dist
      );
      this.camera.lookAt(st.x, st.y + 0.8, st.z);
      return;
    }

    // Heroic Chase Camera (slightly offset 3/4 quarter in cover showcase so iced wing + shedding chunks + runway ahead ALL frame cleanly!)
    const backDist = this.coverCameraAngle ? 14.5 : 17.5;
    const sideOff = this.coverCameraAngle ? -5.8 : 0.0;
    const upOff = this.coverCameraAngle ? 3.8 : 4.6;
    this.camera.position.set(
      st.x - sinY * backDist + rightX * sideOff,
      st.y + upOff,
      st.z + cosY * backDist + rightZ * sideOff
    );
    const lookAhead = this.coverCameraAngle ? 44 : 26;
    this.camera.lookAt(
      st.x + sinY * lookAhead + rightX * (this.coverCameraAngle ? 1.8 : 0),
      st.y + (this.coverCameraAngle ? -3.4 : 0.6),
      st.z - cosY * lookAhead + rightZ * (this.coverCameraAngle ? 1.8 : 0)
    );
  }

  renderFrame(dt) {
    this.updateCamera();
    if (this.flightState) {
      updateWorldAnimation(this.world, this.flightState, this.camera, dt, this.timeSec);
    }
    this.renderer.render(this.scene, this.camera);

    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    if (this.mode === 'flight' || this.mode === 'pause') {
      drawFlightHudAndCockpit(this.hudCtx, w, h, {
        state: this.flightState,
        sortie: this.sortie,
        atmo: this.lastAtmo || sampleAtmosphereLayer(this.flightState.altFt, this.sortie.front, 0, 0, 0),
        dilemma: this.lastDilemma,
        cameraMode: this.cameraMode,
        showCoverBanner: this.showCoverBanner,
        toast: this.toastTimer > 0 ? this.toastText : '',
        mouseSteer: this.input.mouseSteer,
        paused: this.paused,
      });
    } else {
      this.hudCtx.clearRect(0, 0, w, h);
    }
  }
}

new RimewatchGame();
