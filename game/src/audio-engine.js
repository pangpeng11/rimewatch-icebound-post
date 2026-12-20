// Procedural Web Audio synthesizer: twin/single prop rumble, wind rush, stall reed horn,
// pneumatic de-ice boot hiss + ice fracture crackle, UI tones, mute toggle.

export class AudioEngine {
  constructor() { this.ctx = null; this.muted = false; this.started = false; }

  unlock() {
    if (this.started) { if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.34;
      this.master.connect(this.ctx.destination);

      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      const ef = this.ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 260;
      this.engGain = this.ctx.createGain(); this.engGain.gain.value = 0;
      ef.connect(this.engGain); this.engGain.connect(this.master);
      this.eng1 = this.ctx.createOscillator(); this.eng1.type = 'sawtooth'; this.eng1.connect(ef); this.eng1.start();
      this.eng2 = this.ctx.createOscillator(); this.eng2.type = 'triangle'; this.eng2.connect(ef); this.eng2.start();

      const ws = this.ctx.createBufferSource(); ws.buffer = this.noiseBuf; ws.loop = true;
      this.windF = this.ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.Q.value = 0.8;
      this.windG = this.ctx.createGain(); this.windG.gain.value = 0;
      ws.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.master); ws.start();

      this.stallO = this.ctx.createOscillator(); this.stallO.type = 'square'; this.stallO.frequency.value = 780;
      this.stallG = this.ctx.createGain(); this.stallG.gain.value = 0;
      this.stallO.connect(this.stallG); this.stallG.connect(this.master); this.stallO.start();
      this.started = true;
    } catch {}
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.04);
    return this.muted;
  }

  updateFlight(st, active, isTwin = false) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (!active || st.phase === 'CRASHED' || st.phase === 'LANDED' || st.phase === 'DIVERTED') {
      this.engGain.gain.setTargetAtTime(0, t, 0.12); this.windG.gain.setTargetAtTime(0, t, 0.12); this.stallG.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    const hz = 44 + st.throttle * 68 + st.airspeedKt * 0.14;
    this.eng1.frequency.setTargetAtTime(hz, t, 0.06);
    this.eng2.frequency.setTargetAtTime(hz * (isTwin ? 1.03 : 1.5), t, 0.06);
    this.engGain.gain.setTargetAtTime(st.fuelKg > 0.05 ? 0.14 + st.throttle * 0.22 : 0, t, 0.08);
    this.windF.frequency.setTargetAtTime(300 + st.airspeedKt * 5.2, t, 0.08);
    this.windG.gain.setTargetAtTime(Math.min(0.28, (st.airspeedKt / 145) * 0.22 + st.buffet * 0.08), t, 0.08);
    const beep = !st.onGround && (st.stalling || st.stallMarginKt < 5.5) && Math.sin(t * 28) > 0;
    this.stallG.gain.setTargetAtTime(beep ? 0.12 : 0, t, 0.02);
  }

  playBootCycleAndIceCrack() {
    if (!this.started || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const h = this.ctx.createBufferSource(); h.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(1600, t); bp.frequency.exponentialRampToValueAtTime(750, t + 1.4);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.26, t + 0.15); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    h.connect(bp); bp.connect(g); g.connect(this.master); h.start(t); h.stop(t + 1.65);
    for (let i = 0; i < 6; i++) {
      const ct = t + 0.22 + i * 0.18, s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600 + i * 280;
      const cg = this.ctx.createGain(); cg.gain.setValueAtTime(0.32, ct); cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.075);
      s.connect(hp); hp.connect(cg); cg.connect(this.master); s.start(ct); s.stop(ct + 0.09);
    }
  }

  playTone(freq = 640, dur = 0.09, type = 'triangle', vol = 0.14) {
    if (!this.started || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
}
