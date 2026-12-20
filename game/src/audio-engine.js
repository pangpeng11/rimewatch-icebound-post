// Procedural Web Audio: twin/single prop rumble, wind rush, stall reed horn, boot hiss + ice crack.
export class AudioEngine {
  constructor() { this.ctx = null; this.muted = this.started = false; }
  unlock() {
    if (this.started) { if (this.ctx?.state==='suspended') this.ctx.resume().catch(()=>{}); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    try {
      const ctx=this.ctx=new AC(), mkG=(v,to)=>{const g=ctx.createGain();g.gain.value=v;g.connect(to);return g;}, mkF=(t,f,to,q)=>{const b=ctx.createBiquadFilter();b.type=t;b.frequency.value=f;if(q)b.Q.value=q;b.connect(to);return b;}, mkO=(t,f,to)=>{const o=ctx.createOscillator();o.type=t;if(f)o.frequency.value=f;o.connect(to);o.start();return o;};
      this.master=mkG(this.muted?0:.34,ctx.destination); this.noiseBuf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      for (let i=0,d=this.noiseBuf.getChannelData(0);i<d.length;i++) d[i]=Math.random()*2-1;
      this.engGain=mkG(0,this.master); const ef=mkF('lowpass',260,this.engGain); this.eng1=mkO('sawtooth',0,ef); this.eng2=mkO('triangle',0,ef);
      this.windG=mkG(0,this.master); this.windF=mkF('bandpass',400,this.windG,.8);
      const ws=ctx.createBufferSource(); ws.buffer=this.noiseBuf; ws.loop=true; ws.connect(this.windF); ws.start();
      this.stallG=mkG(0,this.master); this.stallO=mkO('square',780,this.stallG); this.started=true;
    } catch {}
  }
  toggleMute() { this.muted=!this.muted; if(this.master&&this.ctx)this.master.gain.setTargetAtTime(this.muted?0:.34,this.ctx.currentTime,.04); return this.muted; }
  updateFlight(st, active, isTwin = false) {
    if (!this.started||!this.ctx) return;
    const t=this.ctx.currentTime, set=(p,v,k)=>p.setTargetAtTime(v,t,k);
    if (!active||['CRASHED','LANDED','DIVERTED'].includes(st.phase)) { set(this.engGain.gain,0,.12); set(this.windG.gain,0,.12); set(this.stallG.gain,0,.05); return; }
    const hz=44+st.throttle*68+st.airspeedKt*.14;
    set(this.eng1.frequency,hz,.06); set(this.eng2.frequency,hz*(isTwin?1.03:1.5),.06);
    set(this.engGain.gain,st.fuelKg>.05?.14+st.throttle*.22:0,.08);
    set(this.windF.frequency,300+st.airspeedKt*5.2,.08); set(this.windG.gain,Math.min(.28,(st.airspeedKt/145)*.22+st.buffet*.08),.08);
    set(this.stallG.gain,!st.onGround&&(st.stalling||st.stallMarginKt<5.5)&&Math.sin(t*28)>0?.12:0,.02);
  }
  playBootCycleAndIceCrack() {
    if (!this.started||!this.ctx||this.muted) return;
    const c=this.ctx, t=c.currentTime, h=c.createBufferSource(), bp=c.createBiquadFilter(), g=c.createGain();
    h.buffer=this.noiseBuf; bp.type='bandpass'; bp.frequency.setValueAtTime(1600,t); bp.frequency.exponentialRampToValueAtTime(750,t+1.4);
    g.gain.setValueAtTime(1e-3,t); g.gain.linearRampToValueAtTime(.26,t+.15); g.gain.exponentialRampToValueAtTime(1e-3,t+1.6);
    h.connect(bp); bp.connect(g); g.connect(this.master); h.start(t); h.stop(t+1.65);
    for (let i=0;i<6;i++) {
      const ct=t+.22+i*.18, s=c.createBufferSource(), hp=c.createBiquadFilter(), cg=c.createGain();
      s.buffer=this.noiseBuf; hp.type='highpass'; hp.frequency.value=2600+i*280; cg.gain.setValueAtTime(.32,ct); cg.gain.exponentialRampToValueAtTime(1e-3,ct+.075);
      s.connect(hp); hp.connect(cg); cg.connect(this.master); s.start(ct); s.stop(ct+.09);
    }
  }
  playTone(freq = 640, dur = .09, type = 'triangle', vol = .14) {
    if (!this.started||!this.ctx||this.muted) return;
    const t=this.ctx.currentTime, o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,t); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(1e-3,t+dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t+dur+.02);
  }
}
