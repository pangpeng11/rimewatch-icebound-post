// Procedural Web Audio engine: twin/single prop rumble, slipstream wind rush,
// stall warning reed horn, pneumatic de-ice boot hiss + ice crackle, UI clicks, mute toggle.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.stallOsc = null;
    this.stallGain = null;
    this.masterGain = null;
    this.noiseBuf = null;
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.34;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer for wind, boots hiss, and ice fracture crackle
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      // Engine harmonic drone
      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 260;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      engFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 54;
      this.engineOsc1.connect(engFilter);
      this.engineOsc1.start();

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 81;
      this.engineOsc2.connect(engFilter);
      this.engineOsc2.start();

      // Slipstream wind noise
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 420;
      this.windFilter.Q.value = 0.8;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      // Stall horn reed oscillator
      this.stallOsc = this.ctx.createOscillator();
      this.stallOsc.type = 'square';
      this.stallOsc.frequency.value = 780;
      this.stallGain = this.ctx.createGain();
      this.stallGain.gain.value = 0;
      this.stallOsc.connect(this.stallGain);
      this.stallGain.connect(this.masterGain);
      this.stallOsc.start();

      this.started = true;
    } catch {
      // Headless browser without audio device
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  updateFlight(state, active, isTwin = false) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (!active || state.phase === 'CRASHED' || state.phase === 'LANDED' || state.phase === 'DIVERTED') {
      this.engineGain.gain.setTargetAtTime(0, t, 0.12);
      this.windGain.gain.setTargetAtTime(0, t, 0.12);
      this.stallGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    const fuelOn = state.fuelKg > 0.05 ? 1 : 0;
    const baseHz = 44 + state.throttle * 68 + state.airspeedKt * 0.14;
    this.engineOsc1.frequency.setTargetAtTime(baseHz, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseHz * (isTwin ? 1.03 : 1.5), t, 0.06);
    this.engineGain.gain.setTargetAtTime(fuelOn * (0.14 + state.throttle * 0.22), t, 0.08);

    const windAmt = Math.min(0.28, (state.airspeedKt / 145) * 0.22 + state.buffet * 0.08);
    this.windFilter.frequency.setTargetAtTime(300 + state.airspeedKt * 5.2, t, 0.08);
    this.windGain.gain.setTargetAtTime(windAmt, t, 0.08);

    const stallBeep = !state.onGround && (state.stalling || state.stallMarginKt < 5.5) && Math.sin(t * 28) > 0;
    this.stallGain.gain.setTargetAtTime(stallBeep ? 0.12 : 0, t, 0.02);
  }

  playBootCycleAndIceCrack() {
    if (!this.started || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Pneumatic hiss
    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, t);
    bp.frequency.exponentialRampToValueAtTime(750, t + 1.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.26, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    hiss.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    hiss.start(t);
    hiss.stop(t + 1.65);

    // Staccato ice-crack bursts
    for (let i = 0; i < 6; i++) {
      const ct = t + 0.22 + i * 0.18;
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2600 + i * 280;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.32, ct);
      cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.075);
      crack.connect(hp);
      hp.connect(cg);
      cg.connect(this.masterGain);
      crack.start(ct);
      crack.stop(ct + 0.09);
    }
  }

  playTone(freq = 640, dur = 0.09, type = 'triangle', vol = 0.14) {
    if (!this.started || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}
