// Unified keyboard, mouse yoke steering & orbit camera controller.
export class InputController {
  constructor(canvas, cb) {
    this.cb=cb; this.keys=new Set(); this.mouseSteer=this.dragging=false; this.mouseX=this.mouseY=this.lx=this.ly=0; this.orbitYaw=.35; this.orbitPitch=.22;
    const on=(t,e,fn,o)=>t.addEventListener(e,fn,o);
    on(window,'keydown',(e)=>this.onKeyDown(e)); on(window,'keyup',(e)=>this.keys.delete(e.code));
    on(window,'mousemove',(e)=>this.onMove(e)); on(window,'mouseup',()=>{this.dragging=false;});
    on(canvas,'mousedown',(e)=>{cb.onUnlockAudio?.();if(e.button===0&&cb.isOrbitCamera?.()){this.dragging=true;this.lx=e.clientX;this.ly=e.clientY;}});
    on(canvas,'wheel',(e)=>{if(cb.isFlying())cb.onWheelThrottle?.(e.deltaY<0?.06:-.06);},{passive:true});
  }
  onKeyDown(e) {
    const c=e.code, cb=this.cb; if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(c)&&cb.isFlying())e.preventDefault();
    this.keys.add(c); if(e.repeat)return; cb.onUnlockAudio?.();
    ({KeyB:cb.onDeice,Space:cb.onDeice,Digit1:()=>cb.onDilemma?.(1),Digit2:()=>cb.onDilemma?.(2),Digit3:()=>cb.onDilemma?.(3),KeyC:cb.onCycleCamera,KeyF:cb.onCycleFlaps,KeyG:cb.onToggleGear,KeyL:cb.onToggleLights,KeyJ:cb.onDropMail,Enter:cb.onDropMail,KeyM:cb.onToggleMute,KeyP:cb.onTogglePause,Escape:cb.onTogglePause,KeyR:cb.onRestart,KeyH:cb.onToggleHelp,KeyV:()=>{this.mouseSteer=!this.mouseSteer;this.mouseX=this.mouseY=0;cb.onToast?.(this.mouseSteer?'MOUSE YOKE ON [V]':'MOUSE YOKE OFF');}})[c]?.();
  }
  onMove(e) {
    if(this.dragging){this.orbitYaw-=(e.clientX-this.lx)*8e-3;this.orbitPitch=Math.max(-.25,Math.min(1.1,this.orbitPitch+(e.clientY-this.ly)*6e-3));this.lx=e.clientX;this.ly=e.clientY;}
    if(this.mouseSteer&&this.cb.isFlying()){const n=(v,m)=>{const u=(v/Math.max(1,m))*2-1;return Math.abs(u)<.06?0:Math.max(-1,Math.min(1,u*1.25));};this.mouseX=n(e.clientX,window.innerWidth);this.mouseY=n(e.clientY,window.innerHeight);}
  }
  sampleFlightInput() {
    const h=(c)=>this.keys.has(c)?1:0; let pitch=(h('ArrowDown')||h('KeyK'))-(h('ArrowUp')||h('KeyI')), roll=(h('ArrowRight')||h('KeyD'))-(h('ArrowLeft')||h('KeyA'));
    if(this.mouseSteer){if(!roll)roll=this.mouseX;if(!pitch)pitch=this.mouseY;}
    return {throttleDelta:(h('KeyW')||h('ShiftLeft')||h('ShiftRight'))-(h('KeyS')||h('ControlLeft')||h('ControlRight')),pitch,roll,rudder:h('KeyE')-h('KeyQ'),brakes:Boolean(h('KeyX'))};
  }
  clearKeys() { this.keys.clear(); }
}
