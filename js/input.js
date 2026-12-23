// Eingabe: Tastatur, Touch-Knöpfe und Gamepad, zusammengefasst zu x/y, 'a', 'b', 'pause' und Richtungen.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'a', Enter: 'a', KeyJ: 'a', KeyB: 'b', KeyK: 'b', Escape: 'pause', KeyP: 'pause',
};
const LABEL = {
  keys: { a: 'Leertaste', b: 'B', move: 'Pfeiltasten' },
  touch: { a: 'A', b: 'B', move: 'Steuerkreuz' },
  pad: { a: 'A', b: 'B', move: 'Stick' },
};

export class Input {
  constructor() {
    this.enabled = false;   // nur dann werden Tasten abgefangen
    this.mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
    this.keys = new Set(); this.touch = new Set(); this.pad = new Set();
    this.hit = new Set(); this.stick = { x: 0, y: 0 };
    addEventListener('keydown', (e) => {
      const n = KEYS[e.code];
      if (!this.enabled || !n || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.setMode('keys');
      if (!e.repeat) this.hit.add(n);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.key === 'Meta') this.keys.clear(); // macOS meldet das Loslassen bei gehaltener Cmd-Taste nicht
    });
    addEventListener('blur', () => this.clear());
  }
  setMode(m) { if (this.mode !== m) { this.mode = m; this.onMode?.(m); } }
  clear() { this.keys.clear(); this.touch.clear(); this.pad.clear(); this.hit.clear(); this.stick = { x: 0, y: 0 }; }
  down(n) { return [...this.keys].some((c) => KEYS[c] === n) || this.touch.has(n) || this.pad.has(n); }
  get x() { return this.stick.x || (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0); }
  get y() { return this.stick.y || (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0); }
  /** true genau in dem Bild, in dem gedrückt wurde: 'a','b','pause','left','right','up','down' */
  pressed(n) { return this.hit.has(n); }
  eat(n) { this.hit.delete(n); }
  endFrame() { this.hit.clear(); }
  label(n) { return LABEL[this.mode][n]; }

  /** Touch-Taste: el löst `name` aus. */
  bindButton(el, name) {
    const off = () => { this.touch.delete(name); el.classList.remove('on'); };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      this.setMode('touch'); this.touch.add(name); this.hit.add(name); el.classList.add('on');
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /** Steuerkreuz: acht Richtungen aus der Fingerposition. */
  bindPad(el) {
    let id = null;
    const dirs = ['left', 'right', 'up', 'down'];
    const set = (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      const far = Math.hypot(x, y) > 0.1, ax = Math.abs(x), ay = Math.abs(y);
      const now = { left: far && x < 0 && ax > ay * 0.45, right: far && x > 0 && ax > ay * 0.45, up: far && y < 0 && ay > ax * 0.45, down: far && y > 0 && ay > ax * 0.45 };
      for (const n of dirs) {
        if (now[n] && !this.touch.has(n)) this.hit.add(n);
        if (now[n]) this.touch.add(n); else this.touch.delete(n);
        el.classList.toggle(n, now[n]);
      }
    };
    const off = (e) => { if (e.pointerId !== id) return; id = null; for (const n of dirs) { this.touch.delete(n); el.classList.remove(n); } };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); this.setMode('touch'); set(e); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /** Gamepad abfragen (einmal pro Bild). */
  poll() {
    const p = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected);
    if (!p) { if (this.pad.size) this.pad.clear(); this.stick = { x: 0, y: 0 }; return; }
    const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0, b = (i) => !!p.buttons[i]?.pressed;
    const now = { left: b(14) || ax < -0.5, right: b(15) || ax > 0.5, up: b(12) || ay < -0.5, down: b(13) || ay > 0.5, a: b(0) || b(2), b: b(1) || b(3), pause: b(9) };
    for (const n in now) {
      if (now[n] && !this.pad.has(n)) { this.hit.add(n); this.setMode('pad'); }
      if (now[n]) this.pad.add(n); else this.pad.delete(n);
    }
    this.stick = Math.hypot(ax, ay) > 0.25 && !b(12) && !b(13) && !b(14) && !b(15) ? { x: ax, y: ay } : { x: 0, y: 0 };
  }
}
