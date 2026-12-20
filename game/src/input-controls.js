// Unified keyboard + optional mouse yoke steering + orbit camera controller.

export class InputController {
  constructor(canvas, cb) {
    this.cb = cb; this.keys = new Set(); this.mouseSteer = false; this.mouseX = 0; this.mouseY = 0;
    this.orbitYaw = 0.35; this.orbitPitch = 0.22; this.dragging = false; this.lx = 0; this.ly = 0;

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('mousemove', (e) => this.onMove(e));
    canvas.addEventListener('mousedown', (e) => {
      cb.onUnlockAudio?.();
      if (e.button === 0 && cb.isOrbitCamera?.()) { this.dragging = true; this.lx = e.clientX; this.ly = e.clientY; }
    });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    canvas.addEventListener('wheel', (e) => { if (cb.isFlying()) cb.onWheelThrottle?.(e.deltaY < 0 ? 0.06 : -0.06); }, { passive: true });
  }

  onKeyDown(e) {
    const c = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c) && this.cb.isFlying()) e.preventDefault();
    this.keys.add(c);
    if (e.repeat) return;
    this.cb.onUnlockAudio?.();
    const map = {
      KeyB: () => this.cb.onDeice?.(), Space: () => this.cb.onDeice?.(),
      Digit1: () => this.cb.onDilemma?.(1), Digit2: () => this.cb.onDilemma?.(2), Digit3: () => this.cb.onDilemma?.(3),
      KeyC: () => this.cb.onCycleCamera?.(), KeyF: () => this.cb.onCycleFlaps?.(), KeyG: () => this.cb.onToggleGear?.(),
      KeyL: () => this.cb.onToggleLights?.(), KeyJ: () => this.cb.onDropMail?.(), Enter: () => this.cb.onDropMail?.(),
      KeyM: () => this.cb.onToggleMute?.(), KeyP: () => this.cb.onTogglePause?.(), Escape: () => this.cb.onTogglePause?.(),
      KeyR: () => this.cb.onRestart?.(), KeyH: () => this.cb.onToggleHelp?.(),
      KeyV: () => { this.mouseSteer = !this.mouseSteer; this.mouseX = this.mouseY = 0; this.cb.onToast?.(this.mouseSteer ? 'MOUSE YOKE ON [V]' : 'MOUSE YOKE OFF'); },
    };
    if (map[c]) map[c]();
  }

  onMove(e) {
    if (this.dragging) {
      this.orbitYaw -= (e.clientX - this.lx) * 0.008;
      this.orbitPitch = Math.max(-0.25, Math.min(1.1, this.orbitPitch + (e.clientY - this.ly) * 0.006));
      this.lx = e.clientX; this.ly = e.clientY;
    }
    if (this.mouseSteer && this.cb.isFlying()) {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      this.mouseX = Math.abs(nx) < 0.06 ? 0 : Math.max(-1, Math.min(1, nx * 1.25));
      this.mouseY = Math.abs(ny) < 0.06 ? 0 : Math.max(-1, Math.min(1, ny * 1.25));
    }
  }

  sampleFlightInput() {
    const k = this.keys;
    const throttleDelta = (k.has('KeyW') || k.has('ShiftLeft') || k.has('ShiftRight') ? 1 : 0) - (k.has('KeyS') || k.has('ControlLeft') || k.has('ControlRight') ? 1 : 0);
    let pitch = (k.has('ArrowDown') || k.has('KeyK') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyI') ? 1 : 0);
    let roll = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const rudder = (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0);
    if (this.mouseSteer) { if (!roll) roll = this.mouseX; if (!pitch) pitch = this.mouseY; }
    return { throttleDelta, pitch, roll, rudder, brakes: k.has('KeyX') };
  }

  clearKeys() { this.keys.clear(); }
}
