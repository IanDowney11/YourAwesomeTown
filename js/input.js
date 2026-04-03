export class InputHandler {
  constructor() {
    this.keys = {};
    this._justPressed = {};
    this.mouse = { x: 0, y: 0 };
    this.mouseDelta = { x: 0, y: 0 };
    this.mouseButtons = [false, false, false];
    this._justClicked = [false, false, false];
    this.isDragging = false;

    // Touch / virtual joystick
    this.joystick = { x: 0, y: 0, active: false };
    this._joystickOrigin = { x: 0, y: 0 };
    this._joystickTouchId = null;

    this._setup();
  }

  _setup() {
    window.addEventListener('keydown', e => {
      if (!this.keys[e.code]) this._justPressed[e.code] = true;
      this.keys[e.code] = true;
      // Prevent arrow key scrolling
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', e => { this.keys[e.code] = false; });

    const canvas = document.getElementById('canvas');

    canvas.addEventListener('mousedown', e => {
      this.mouseButtons[e.button] = true;
      this._justClicked[e.button] = true;
      this.isDragging = true;
    });

    window.addEventListener('mouseup', e => {
      this.mouseButtons[e.button] = false;
      if (!this.mouseButtons.some(Boolean)) this.isDragging = false;
    });

    window.addEventListener('mousemove', e => {
      this.mouseDelta.x += e.movementX || 0;
      this.mouseDelta.y += e.movementY || 0;
      this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    // Touch: virtual joystick on left half, interact on right
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.clientX < window.innerWidth * 0.4 && this._joystickTouchId === null) {
          this._joystickTouchId = t.identifier;
          this._joystickOrigin = { x: t.clientX, y: t.clientY };
          this.joystick.active = true;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this._joystickTouchId) {
          const dx = t.clientX - this._joystickOrigin.x;
          const dy = t.clientY - this._joystickOrigin.y;
          const len = Math.sqrt(dx * dx + dy * dy);
          const maxR = 60;
          const scale = Math.min(len, maxR) / maxR;
          this.joystick.x = (dx / (len || 1)) * scale;
          this.joystick.y = (dy / (len || 1)) * scale;
        } else {
          // Right side swipe = camera rotation
          this.mouseDelta.x += t.clientX - (this._lastTouchX || t.clientX);
          this.mouseDelta.y += t.clientY - (this._lastTouchY || t.clientY);
          this._lastTouchX = t.clientX;
          this._lastTouchY = t.clientY;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this._joystickTouchId) {
          this._joystickTouchId = null;
          this.joystick = { x: 0, y: 0, active: false };
        } else {
          // Right side tap = interact
          if (t.clientX > window.innerWidth * 0.6) {
            this._justPressed['KeyE'] = true;
          }
          this._lastTouchX = null;
          this._lastTouchY = null;
        }
      }
    }, { passive: false });
  }

  justPressed(code) { return !!this._justPressed[code]; }
  justClicked(btn = 0) { return !!this._justClicked[btn]; }

  lateUpdate() {
    this._justPressed = {};
    this._justClicked = [false, false, false];
    this.mouseDelta.x = 0;
    this.mouseDelta.y = 0;
  }
}
