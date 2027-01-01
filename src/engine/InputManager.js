export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouseDown = false;
    this.mouseRightDown = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.wheelDelta = 0;
    this.pointerLocked = false;
    this.isDraggingLook = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    // True mobile/tablet detection (never falsely flag Windows touch-screen laptops!)
    this.isTouchDevice = this._detectMobileTouch();
    this.gameplayActive = false;

    // Mobile virtual inputs
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.touchFire = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onContextMenu = (e) => { if (this.gameplayActive) e.preventDefault(); };
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    canvas.addEventListener('wheel', this._onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    canvas.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('blur', this._onBlur);
  }

  _detectMobileTouch() {
    try {
      const coarseOnly = window.matchMedia?.('(pointer: coarse) and (hover: none)')?.matches;
      const smallScreen = Math.min(window.screen?.width || 1920, window.screen?.height || 1080) <= 900;
      const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
      return Boolean(mobileUA || (coarseOnly && smallScreen));
    } catch {
      return false;
    }
  }

  _normalizeKeyCode(e) {
    if (e.code && e.code !== 'Unidentified') return e.code;
    const k = (e.key || '').toLowerCase();
    const map = {
      c: 'KeyC', w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD',
      e: 'KeyE', f: 'KeyF', r: 'KeyR',
      '1': 'Digit1', '2': 'Digit2', '3': 'Digit3', '4': 'Digit4', '5': 'Digit5',
      ' ': 'Space', shift: 'ShiftLeft', tab: 'Tab', escape: 'Escape',
      arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight'
    };
    return map[k] || e.key || '';
  }

  setGameplayActive(active) {
    this.gameplayActive = active;
    if (active) {
      window.focus?.();
    } else {
      this.mouseDown = false;
      this.mouseRightDown = false;
      this.isDraggingLook = false;
      this.keys.clear();
      this.justPressed.clear();
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.touchFire = false;
      this.lookDeltaX = 0;
      this.lookDeltaY = 0;
      this.exitPointerLock();
    }
  }

  requestPointerLock() {
    if (this.isTouchDevice || !this.gameplayActive) return;
    if (document.pointerLockElement === this.canvas) return;
    try {
      const res = this.canvas.requestPointerLock?.();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Fallback drag look remains active
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  }

  _onPointerLockChange() {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  }

  _onBlur() {
    this.keys.clear();
    this.mouseDown = false;
    this.isDraggingLook = false;
  }

  _onKeyDown(e) {
    const code = this._normalizeKeyCode(e);
    if (!code) return;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      if (this.gameplayActive || code === 'Tab' || code === 'Space') {
        e.preventDefault();
      }
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  }

  _onKeyUp(e) {
    const code = this._normalizeKeyCode(e);
    if (code) this.keys.delete(code);
  }

  _onMouseDown(e) {
    if (!this.gameplayActive) return;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (e.button === 0) {
      this.mouseDown = true;
      this.justPressed.add('Mouse0');
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
    } else if (e.button === 2) {
      this.mouseRightDown = true;
      this.isDraggingLook = true;
    }
  }

  _onMouseUp(e) {
    if (e.button === 0) {
      this.mouseDown = false;
    } else if (e.button === 2) {
      this.mouseRightDown = false;
      this.isDraggingLook = false;
    }
  }

  _onMouseMove(e) {
    if (!this.gameplayActive) return;
    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (this.isDraggingLook || this.mouseDown) {
      dx = e.movementX || (e.clientX - this.lastPointerX) || 0;
      dy = e.movementY || (e.clientY - this.lastPointerY) || 0;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else {
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }
    this.lookDeltaX += Math.max(-120, Math.min(120, dx));
    this.lookDeltaY += Math.max(-120, Math.min(120, dy));
  }

  _onWheel(e) {
    if (!this.gameplayActive) return;
    this.wheelDelta += Math.sign(e.deltaY);
  }

  consumeJustPressed(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  getMoveVector() {
    let x = this.touchMoveX;
    let y = this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  isSprinting() {
    return this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  isAttackHeld() {
    return this.mouseDown || this.touchFire;
  }

  consumeLook() {
    const dx = this.lookDeltaX;
    const dy = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return { dx, dy };
  }

  consumeWheel() {
    const w = this.wheelDelta;
    this.wheelDelta = 0;
    return w;
  }

  endFrame() {
    this.justPressed.clear();
  }

  triggerVirtualKey(code) {
    this.justPressed.add(code);
  }

  addTouchLook(dx, dy) {
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('blur', this._onBlur);
  }
}
