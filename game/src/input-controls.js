// Unified keyboard + optional mouse yoke steering + orbit camera controller.

export class InputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.keys = new Set();
    this.mouseSteer = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.orbitYaw = 0.35;
    this.orbitPitch = 0.22;
    this.draggingOrbit = false;
    this.lastPtrX = 0;
    this.lastPtrY = 0;

    this._onKeyDown = (e) => this.handleKeyDown(e);
    this._onKeyUp = (e) => this.handleKeyUp(e);
    this._onMouseMove = (e) => this.handleMouseMove(e);
    this._onMouseDown = (e) => this.handleMouseDown(e);
    this._onMouseUp = () => { this.draggingOrbit = false; };
    this._onWheel = (e) => this.handleWheel(e);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    canvas.addEventListener('wheel', this._onWheel, { passive: true });
  }

  handleKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.cb.isFlying()) e.preventDefault();
    }
    this.keys.add(code);
    if (e.repeat) return;

    this.cb.onUnlockAudio?.();
    if (code === 'KeyB' || code === 'Space') this.cb.onDeice?.();
    else if (code === 'Digit1') this.cb.onDilemma?.(1);
    else if (code === 'Digit2') this.cb.onDilemma?.(2);
    else if (code === 'Digit3') this.cb.onDilemma?.(3);
    else if (code === 'KeyC') this.cb.onCycleCamera?.();
    else if (code === 'KeyF') this.cb.onCycleFlaps?.();
    else if (code === 'KeyG') this.cb.onToggleGear?.();
    else if (code === 'KeyL') this.cb.onToggleLights?.();
    else if (code === 'KeyJ' || code === 'Enter') this.cb.onDropMail?.();
    else if (code === 'KeyV') {
      this.mouseSteer = !this.mouseSteer;
      this.mouseX = 0;
      this.mouseY = 0;
      this.cb.onToast?.(this.mouseSteer ? 'MOUSE YOKE ON (V to toggle)' : 'MOUSE YOKE OFF');
    }
    else if (code === 'KeyM') this.cb.onToggleMute?.();
    else if (code === 'KeyP' || code === 'Escape') this.cb.onTogglePause?.();
    else if (code === 'KeyR') this.cb.onRestart?.();
    else if (code === 'KeyH') this.cb.onToggleHelp?.();
  }

  handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  handleMouseDown(e) {
    this.cb.onUnlockAudio?.();
    if (e.button === 0 && this.cb.isOrbitCamera?.()) {
      this.draggingOrbit = true;
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
    }
  }

  handleMouseMove(e) {
    if (this.draggingOrbit) {
      this.orbitYaw -= (e.clientX - this.lastPtrX) * 0.008;
      this.orbitPitch = Math.max(-0.25, Math.min(1.1, this.orbitPitch + (e.clientY - this.lastPtrY) * 0.006));
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
    }
    if (this.mouseSteer && this.cb.isFlying()) {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = (e.clientX / w) * 2 - 1;
      const ny = (e.clientY / h) * 2 - 1;
      this.mouseX = Math.abs(nx) < 0.06 ? 0 : Math.max(-1, Math.min(1, nx * 1.25));
      this.mouseY = Math.abs(ny) < 0.06 ? 0 : Math.max(-1, Math.min(1, ny * 1.25));
    }
  }

  handleWheel(e) {
    if (!this.cb.isFlying()) return;
    this.cb.onWheelThrottle?.(e.deltaY < 0 ? 0.06 : -0.06);
  }

  sampleFlightInput() {
    const k = this.keys;
    let throttleDelta = 0;
    if (k.has('KeyW') || k.has('ShiftLeft') || k.has('ShiftRight')) throttleDelta += 1;
    if (k.has('KeyS') || k.has('ControlLeft') || k.has('ControlRight')) throttleDelta -= 1;

    // Classic flight yoke: ArrowDown / K pulls nose UP; ArrowUp / I pushes nose DOWN
    let pitch = 0;
    if (k.has('ArrowDown') || k.has('KeyK')) pitch += 1;
    if (k.has('ArrowUp') || k.has('KeyI')) pitch -= 1;

    let roll = 0;
    if (k.has('ArrowRight') || k.has('KeyD')) roll += 1;
    if (k.has('ArrowLeft') || k.has('KeyA')) roll -= 1;

    let rudder = 0;
    if (k.has('KeyE')) rudder += 1;
    if (k.has('KeyQ')) rudder -= 1;

    if (this.mouseSteer) {
      if (roll === 0) roll = this.mouseX;
      if (pitch === 0) pitch = this.mouseY;
    }

    return {
      throttleDelta,
      pitch,
      roll,
      rudder,
      brakes: k.has('KeyX'),
    };
  }

  clearKeys() {
    this.keys.clear();
  }
}
