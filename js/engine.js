// Spielkern: Schleife, Skripte (Generatoren), Figuren, Dialog, Partikel, Geschosse, HUD.
import { W, H, IMG, INK, PAL, HORIZON, blit, shadow, stepFrame, drawWorld, makeCanvas } from './art.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const FONT = '"Jersey 15", monospace';
const FONT_SCALE = 1.25; // Jersey 15 läuft klein

/** Eine Figur in der Welt. (x, y) ist die Mitte der Füße. */
export class Actor {
  constructor(img, x, y, opts = {}) {
    Object.assign(this, {
      img, x, y, z: 0, flip: false, visible: true, phase: 0, moving: false, bob: true,
      sx: 1, sy: 1, rot: 0, alpha: 1, flash: 0, shadow: true, bubble: null, speed: 60, data: {},
    }, opts);
    this.px = x; this.py = y;
  }
  /** Bewegt sich ein Stück Richtung Ziel; true, sobald angekommen. */
  stepTo(tx, ty, dt, speed = this.speed) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy), s = speed * dt;
    if (Math.abs(dx) > 0.5) this.flip = dx < 0;
    if (d <= s) { this.x = tx; this.y = ty; return true; }
    this.x += (dx / d) * s; this.y += (dy / d) * s;
    return false;
  }
  /** Sprechblase über der Figur (ohne das Spiel anzuhalten). */
  shout(text, secs = 1.8) { this.bubble = { text, t: secs }; }
  update(dt) {
    const v = Math.hypot(this.x - this.px, this.y - this.py);
    this.moving = v > 6 * dt;
    this.px = this.x; this.py = this.y;
    this.phase += dt * (this.moving ? 9 : 2);
    this.flash = Math.max(0, this.flash - dt);
    this.sx = lerp(this.sx, 1, Math.min(1, dt * 12));
    this.sy = lerp(this.sy, 1, Math.min(1, dt * 12));
    if (this.bubble && (this.bubble.t -= dt) <= 0) this.bubble = null;
  }
  draw(g) {
    if (!this.visible) return;
    if (this.shadow) shadow(g, this.x, this.y, this.img.width * 0.7);
    const frame = this.bob && this.moving ? 1 + (Math.floor(this.phase) % 2) : 0;
    const breathe = this.bob && !this.moving ? 1 + Math.sin(this.phase * 1.6) * 0.03 : 1;
    const hop = this.bob && this.moving ? Math.floor(this.phase) % 2 : 0;
    blit(g, stepFrame(this.img, frame), this.x, this.y - this.z - hop, {
      flip: this.flip, rot: this.rot, sx: this.sx, sy: this.sy * breathe, alpha: this.alpha,
      tint: this.flash > 0 && Math.floor(this.flash * 30) % 2 === 0 ? '#ffffff' : null,
    });
  }
}

const SWING = 0.26; // so lange pariert ein Schlag (Sekunden)
const SWING_CD = 0.36;

/** Der Held: Laufen, Schlagen/Parieren, Leben. */
export class Hero extends Actor {
  constructor(x, y) {
    super(IMG.hero, x, y, { speed: 78 });
    this.max = 5; this.hp = 5; this.inv = 0; this.swing = -1; this.cd = 0; this.swingId = 0; this.canAttack = true;
    this.whiff = 0; this.landed = false; // whiff: Zusatzpause nach einem Schlag ins Leere, gegen Dauerdrücken
  }
  /** Schlag aktiv? Dann werden Geschosse pariert und Gegner getroffen. */
  get slashing() { return this.swing >= 0 && this.swing < SWING; }
  control(game, dt, area) {
    const i = game.input;
    let dx = i.x, dy = i.y;
    const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    this.x += dx * this.speed * dt;
    this.y += dy * this.speed * 0.8 * dt;
    if (Math.abs(dx) > 0.1) this.flip = dx < 0;
    if (area) { this.x = clamp(this.x, area.x0, area.x1); this.y = clamp(this.y, area.y0, area.y1); }
    if (this.canAttack && i.pressed('a')) this.attack(game);
  }
  attack(game) {
    if (this.cd > 0) return;
    this.swing = 0; this.landed = false; this.cd = SWING_CD; this.swingId++; this.sx = 1.18; this.sy = 0.88;
    game.audio.sfx('swing');
  }
  update(dt) {
    super.update(dt);
    this.inv = Math.max(0, this.inv - dt);
    this.cd = Math.max(0, this.cd - dt);
    if (this.swing >= 0 && (this.swing += dt) > SWING) {
      this.swing = -1;
      if (!this.landed) this.cd = Math.max(this.cd, this.whiff);
    }
  }
  draw(g) {
    if (!this.visible) return;
    if (this.inv > 0 && Math.floor(this.inv * 14) % 2) return;
    const dir = this.flip ? -1 : 1;
    const cx = Math.round(this.x), cy = Math.round(this.y - this.z - 7);
    const t = this.swing >= 0 ? this.swing / SWING : -1;
    const ang = t >= 0 ? lerp(-1.9, 1.5, 1 - (1 - t) ** 3) : -0.85 + Math.sin(this.phase * 1.6) * 0.05;
    const sword = () => {
      const hx = cx + dir * 5, hy = cy + 2;
      for (let k = 0; k < 13; k++) {
        const px = Math.round(hx + dir * Math.cos(ang) * k), py = Math.round(hy + Math.sin(ang) * k);
        g.fillStyle = INK; g.fillRect(px - 1, py - 1, 3, 3);
      }
      for (let k = 0; k < 13; k++) {
        const px = Math.round(hx + dir * Math.cos(ang) * k), py = Math.round(hy + Math.sin(ang) * k);
        g.fillStyle = k < 3 ? PAL.e : k === 3 ? PAL[5] : k % 2 ? '#ffffff' : '#cfe3f5'; g.fillRect(px, py, k === 3 ? 2 : 1, k === 3 ? 2 : 1);
      }
    };
    super.draw(g);
    if (t >= 0) { // Schweif
      for (let k = 0; k < 9; k++) {
        const a = ang - k * 0.16;
        if (a < -1.9) break;
        g.fillStyle = `rgba(255,255,255,${0.75 - k * 0.08})`;
        for (let r = 11; r < 17 - k * 0.4; r++) g.fillRect(Math.round(cx + dir * (5 + Math.cos(a) * r)), Math.round(cy + 2 + Math.sin(a) * r), 1, 1);
      }
    }
    sword();
  }
}

/**
 * Basisklasse eines Kapitels. Unterklassen überschreiben setup(), *script(), tick(dt), paint(g), paintOver(g), result().
 * Welt-Koordinaten: x beliebig (Kamera this.cam), y 0..144.
 */
export class Chapter {
  constructor(game, checkpoint = 0) {
    this.game = game;
    this.checkpoint = checkpoint;
    this.world = 'city';
    this.width = W;             // Levelbreite; > W scrollt automatisch
    this.cam = 0;
    this.t = 0;                 // Spielzeit in Sekunden
    this.actors = [];
    this.shots = [];
    this.pickups = [];
    this.tasks = [];
    this.locked = false;        // true: Held nicht steuerbar (Zwischensequenz)
    this.fighting = false;      // true: Herzen anzeigen
    this.objective = '';
    this.stats = { coins: 0, coinsMax: 0, perfect: 0, parries: 0, hits: 0, misses: 0, score: 0 };
    this.hero = null;
    this.duck = null;
    this.area = null;
  }
  get g() { return this.game; }
  setup() {}
  *script() {}
  tick() {}
  paint() {}      // nach der Welt, vor den Figuren (Weltkoordinaten)
  paintOver() {}  // nach den Figuren (Bildschirmkoordinaten, Low-Res)
  /** Drei Sterne-Ziele: [{ text, ok }]; das erste ist immer geschafft. */
  result() { return [{ text: 'Kapitel geschafft', ok: true }]; }

  start() {
    this.area = { x0: 10, x1: this.width - 10, y0: HORIZON[this.world] + 10, y1: H - 6 };
    this.setup();
    this.run(this.main());
  }
  *main() { yield* this.script(); this.game.finishChapter(); }

  add(actor) { this.actors.push(actor); return actor; }
  remove(actor) { this.actors = this.actors.filter((a) => a !== actor); }
  addHero(x, y, withDuck = true) {
    this.hero = this.add(new Hero(x, y));
    if (withDuck) this.duck = this.add(new Actor(IMG.duck, x - 18, y + 2, { speed: 74 }));
    return this.hero;
  }

  // ---- Skripte: yield Zahl = Sekunden warten, yield Funktion = warten bis true, yield* = Unterskript ----
  run(gen) { const task = { gen, wait: 0, until: null, dead: false }; this.tasks.push(task); return task; }
  stop(task) { if (task) task.dead = true; }
  stepTasks(dt) {
    for (const task of [...this.tasks]) {
      if (task.dead) continue;
      if (task.wait > 0) { task.wait -= dt; if (task.wait > 0) continue; }
      if (task.until) { if (!task.until()) continue; task.until = null; }
      const { value, done } = task.gen.next();
      if (done) task.dead = true;
      else if (typeof value === 'function') task.until = value;
      else task.wait = value ?? 0;
    }
    this.tasks = this.tasks.filter((k) => !k.dead);
  }
  /** Dialogfenster; wartet auf A. who: Schlüssel aus CAST. */
  *say(who, text) {
    const d = this.game.dialog;
    d.open(who, text);
    yield () => !d.active;
  }
  *walk(actor, x, y, speed) {
    let last = this.t;
    yield () => { const dt = this.t - last; last = this.t; return actor.stepTo(x, y, dt, speed); };
  }
  banner(text, sub = '', secs = 1.8) { this.game.banner = { text, sub, t: secs, max: secs }; }

  // ---- Treffer, Geschosse, Sammelkram ----
  score(n, x, y, text, color = '#ffd91f') {
    this.stats.score += n;
    if (x !== undefined) this.game.float(text ?? `+${n}`, x, y, color);
  }
  hurt(n = 1) {
    const h = this.hero;
    if (!h || h.inv > 0 || h.hp <= 0 || this.locked) return false;
    h.hp -= n; h.inv = 1.3; h.flash = 0.3; this.stats.hits++;
    this.game.audio.sfx('hurt'); this.game.shake(4); this.game.freeze(0.07);
    this.game.burst(h.x, h.y - 8, 10, [PAL[2], '#ffffff']);
    if (h.hp <= 0) this.game.gameOver();
    return true;
  }
  /**
   * Geschoss. o: { x, y, vx, vy, img, parry (true = parierbar, Goldrand), src (Actor, zu dem es zurückfliegt),
   *   onHit(shot) (nach Rückflug beim Absender), r (Radius), spin, life }
   */
  shoot(o) {
    const s = { vx: 0, vy: 0, img: IMG.clod, parry: true, src: null, r: 7, spin: 6, rot: 0, life: 6, back: false, dead: false, t: 0, ...o };
    this.shots.push(s);
    return s;
  }
  /** Schießt von (x,y) auf den Helden. */
  aim(x, y, speed, o = {}) {
    const a = Math.atan2(this.hero.y - 8 - y, this.hero.x - x) + (o.spread ?? 0);
    return this.shoot({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ...o });
  }
  stepShots(dt) {
    const h = this.hero;
    for (const s of this.shots) {
      s.t += dt; s.life -= dt; s.rot += s.spin * dt;
      if (s.back && s.src) {
        const ty = s.src.y - s.src.z - 8, a = Math.atan2(ty - s.y, s.src.x - s.x), v = 230;
        s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v;
        if (Math.hypot(s.src.x - s.x, ty - s.y) < 11) { s.dead = true; s.onHit?.(s); }
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0 || s.x < this.cam - 40 || s.x > this.cam + W + 40 || s.y < -40 || s.y > H + 40) s.dead = true;
      if (s.dead || s.back || !h || this.locked) continue;
      const d = Math.hypot(h.x - s.x, h.y - 8 - s.y);
      if (s.parry && h.slashing && d < 25) this.parried(s);
      else if (d < s.r + 5 && h.inv <= 0) { s.dead = true; this.hurt(); }
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }
  parried(s) {
    const perfect = this.hero.swing < 0.09;
    this.hero.landed = true;
    this.stats.parries++;
    if (perfect) this.stats.perfect++;
    s.back = true; s.life = 3;
    if (!s.src) { s.vx = -s.vx * 2; s.vy = -s.vy * 2; }
    this.score(perfect ? 100 : 40, s.x, s.y - 10, perfect ? 'PERFEKT!' : 'Pariert', perfect ? '#ffd91f' : '#ffffff');
    this.game.audio.sfx(perfect ? 'perfect' : 'parry');
    this.game.freeze(perfect ? 0.09 : 0.04); this.game.shake(perfect ? 3 : 1);
    this.game.burst(s.x, s.y, perfect ? 14 : 7, ['#ffffff', PAL[5], PAL[4]]);
    this.onParry?.(s, perfect);
  }
  /** Sammelobjekt: kind 'coin' | 'heart'. */
  drop(kind, x, y) {
    if (kind === 'coin') this.stats.coinsMax++;
    this.pickups.push({ kind, x, y, t: Math.random() * 6 });
  }
  stepPickups(dt) {
    const h = this.hero;
    this.pickups = this.pickups.filter((p) => {
      p.t += dt;
      if (!h || Math.hypot(h.x - p.x, (h.y - p.y) * 1.1) > 12) return true;
      this.collect(p);
      return false;
    });
  }
  collect(p) {
    if (p.kind === 'coin') { this.stats.coins++; this.score(50, p.x, p.y - 14); this.game.audio.sfx('coin'); }
    else {
      if (this.hero.hp < this.hero.max) { this.hero.hp++; this.game.float('+1 Herz', p.x, p.y - 14, '#ff93c4'); } else this.score(100, p.x, p.y - 14);
      this.game.audio.sfx('heart');
    }
    this.game.burst(p.x, p.y - 6, 6, p.kind === 'coin' ? [PAL[5], '#ffffff'] : [PAL[2], PAL[3]]);
  }

  // ---- Ablauf ----
  update(dt) {
    this.t += dt;
    if (this.hero && !this.locked && this.hero.hp > 0) this.hero.control(this.game, dt, this.area);
    this.stepTasks(dt);
    this.tick(dt);
    if (this.duck && this.hero && !this.duck.data.free) {
      const d = Math.hypot(this.hero.x - this.duck.x, this.hero.y - this.duck.y);
      if (d > 20) this.duck.stepTo(this.hero.x, this.hero.y + 1, dt, d > 60 ? 130 : 74);
    }
    this.stepShots(dt);
    this.stepPickups(dt);
    for (const a of this.actors) a.update(dt);
    if (this.hero && this.width > W) this.cam = lerp(this.cam, clamp(this.hero.x - W / 2, 0, this.width - W), Math.min(1, dt * 5));
  }
  draw(g) {
    const cam = Math.round(this.cam);
    drawWorld(g, this.world, cam, this.t);
    g.save();
    g.translate(-cam, 0);
    this.paint(g);
    for (const p of this.pickups) {
      const f = Math.abs(Math.cos(p.t * 3)), img = IMG[p.kind];
      shadow(g, p.x, p.y, 6);
      blit(g, img, p.x, p.y - 4 - Math.round(Math.sin(p.t * 3) * 1.5), { sx: p.kind === 'coin' ? Math.max(0.2, f) : 1 });
    }
    for (const a of [...this.actors].sort((p, q) => p.y - q.y)) a.draw(g);
    for (const s of this.shots) {
      shadow(g, s.x, Math.min(H - 2, s.y + 12), 6);
      if (s.parry && !s.back) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blit(g, s.img, s.x + dx, s.y + s.img.height / 2 + dy, { rot: s.rot, tint: '#ffe98a' });
      blit(g, s.img, s.x, s.y + s.img.height / 2, { rot: s.rot });
    }
    this.game.drawParticles(g);
    g.restore();
    this.paintOver(g);
  }
}

/** Sprecher: [Name, Bild, Farbe, Stimmhöhe] */
export const CAST = {
  hero: ['Held', IMG.hero, '#f0313a', 330],
  duck: ['Ente', IMG.duck, '#e0b400', 720],
  pc: ['PC', IMG.pcBroken, '#249ca3', 180],
  cig: ['Hilfskippchen', IMG.cig, '#ff8135', 420],
  box: ['Geldkassette', IMG.box, '#c8324a', 260],
  heinz: ['Heinz', IMG.heinzHand, '#2f7fd0', 220],
  boy: ['Der Junge', IMG.boy, '#3f9e53', 460],
  gaby: ['Gaby', IMG.gaby, '#d0446a', 520],
  gold: ['Goldständer', IMG.gold, '#c98a12', 300],
  zonie: ['Mauerwächter', IMG.zonie, '#91463d', 150],
};

class Dialog {
  constructor(root, audio) {
    this.root = root; this.audio = audio; this.active = false; this.full = ''; this.n = 0; this.acc = 0;
    this.nameEl = root.querySelector('[data-name]');
    this.textEl = root.querySelector('[data-text]');
    this.face = root.querySelector('canvas');
    this.face.width = 20; this.face.height = 20;
    root.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.advance(); });
  }
  open(who, text) {
    const [name, img, color, pitch] = CAST[who];
    this.active = true; this.full = text; this.n = 0; this.acc = 0; this.pitch = pitch; this.img = img;
    this.nameEl.textContent = name;
    this.root.style.setProperty('--who', color);
    this.root.hidden = false;
    this.root.classList.remove('done');
    this.textEl.textContent = '';
    this.drawFace(0);
  }
  drawFace(hop) {
    const g = this.face.getContext('2d');
    g.clearRect(0, 0, 20, 20);
    const y = this.img.height > 20 ? this.img.height + 1 : 19 - Math.max(0, (18 - this.img.height) >> 1);
    blit(g, this.img, 10, y - hop);
  }
  advance() {
    if (!this.active) return;
    if (this.n < this.full.length) { this.n = this.full.length; this.show(); } else this.close();
  }
  show() {
    this.textEl.textContent = this.full.slice(0, this.n);
    if (this.n >= this.full.length) { this.root.classList.add('done'); this.drawFace(0); }
  }
  close() { this.active = false; this.root.hidden = true; }
  update(dt) {
    if (!this.active || this.n >= this.full.length) return;
    this.acc += dt * 42;
    const k = Math.floor(this.acc);
    if (!k) return;
    this.acc -= k;
    const before = this.n;
    this.n = Math.min(this.full.length, this.n + k);
    if (Math.floor(before / 3) !== Math.floor(this.n / 3)) { this.audio.voice(this.pitch); this.drawFace(Math.floor(this.n / 3) % 2); }
    this.show();
  }
}

/**
 * Das Spiel. ui: { canvas, dialog (Element), onFinish(result), onGameOver(), onPause() }.
 * audio: { sfx(name), voice(pitch), music(name|null) }, input: { x, y, pressed(name), endFrame(), poll() }.
 */
export class Game {
  constructor({ canvas, dialog, input, audio, chapters, onFinish, onGameOver, onPause }) {
    this.canvas = canvas; this.d = canvas.getContext('2d');
    [this.lo, this.gl] = makeCanvas(W, H);
    this.input = input; this.audio = audio; this.chapters = chapters;
    this.dialog = new Dialog(dialog, audio);
    this.hooks = { onFinish, onGameOver, onPause };
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.running = false; this.paused = false; this.scene = null; this.index = 0;
    this.particles = []; this.floats = []; this.banner = null; this.fade = 0; this.over = 0; this.done = false;
    this._shake = 0; this._freeze = 0;
    this.k = 4;
    new ResizeObserver(() => this.resize()).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.running && !this.paused && !this.over && !this.done) this.hooks.onPause(); });
  }
  resize() {
    const k = clamp(Math.ceil((this.canvas.clientWidth * (devicePixelRatio || 1)) / W), 1, 10);
    if (this.canvas.width !== W * k || this.canvas.height !== H * k) { this.canvas.width = W * k; this.canvas.height = H * k; }
    this.k = k;
    if (this.scene) this.draw();
  }
  startChapter(index, checkpoint = 0) {
    this.index = index;
    this.particles = []; this.floats = []; this.banner = null; this.fade = 1; this.over = 0; this.done = false; this._shake = 0; this._freeze = 0;
    this.dialog.close();
    this.scene = new this.chapters[index](this, checkpoint);
    this.scene.start();
    this.paused = false;
    this.input.endFrame();
    if (!this.running) { this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.loop(t)); }
    this.resize();
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); this.dialog.close(); this.scene = null; this.audio.music(null); }
  loop(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.loop(t));
    const dt = clamp((now - this.last) / 1000, 0, 1 / 20);
    this.last = now;
    this.input.poll();
    const frozen = this._freeze > 0;
    if (!this.paused) this.step(dt);
    if (this.running && this.scene) this.draw();
    if (!frozen || this.paused) this.input.endFrame(); // Eingaben während der Trefferpause bleiben erhalten
  }
  step(dt) {
    if (this.input.pressed('pause') && !this.over && !this.done) { this.hooks.onPause(); return; }
    this.fade = Math.max(0, this.fade - dt * 1.8);
    this._shake = Math.max(0, this._shake - dt * 18);
    if (this._freeze > 0) { this._freeze -= dt; return; }
    for (const p of this.particles) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) { f.y -= 16 * dt; f.life -= dt; }
    this.floats = this.floats.filter((f) => f.life > 0);
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    if (this.done) return;
    if (this.over) { this.over += dt; if (this.over > 1.2) { this.done = true; this.hooks.onGameOver(); } return; }
    // Ein A-Druck, der den Dialog weiterschaltet, darf nicht zugleich zuschlagen.
    if (this.dialog.active) {
      if (this.input.pressed('a')) { this.input.eat('a'); this.dialog.advance(); }
      this.dialog.update(dt);
    }
    this.scene.update(dt);
  }
  finishChapter() {
    if (this.done) return;
    this.done = true;
    const { stats, t } = this.scene;
    const goals = this.scene.result();
    this.audio.sfx('win');
    this.hooks.onFinish({ index: this.index, stats, time: t, goals, stars: goals.filter((g) => g.ok).length });
  }
  gameOver() {
    if (this.over || this.done) return;
    this.over = 0.001;
    this.dialog.close();
    this.audio.sfx('lose');
  }
  shake(n) { if (!this.calm) this._shake = Math.max(this._shake, n); }
  freeze(s) { this._freeze = Math.max(this._freeze, s); }
  burst(x, y, n, colors, { speed = 70, g = 160, life = 0.5, size = 2 } = {}) {
    for (let i = 0; i < n && this.particles.length < 500; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, g, life: life * (0.5 + Math.random()), c: pick(colors), size: Math.random() < 0.5 ? size : 1 });
    }
  }
  puff(x, y, color = '#ffffff') { this.particles.push({ x, y, vx: rnd(-6, 6), vy: rnd(-18, -8), g: 0, life: rnd(0.4, 0.9), c: color, size: 2 }); }
  float(text, x, y, color = '#ffffff') {
    while (this.floats.some((f) => Math.abs(f.x - x) < 36 && Math.abs(f.y - y) < 8)) y -= 8; // nicht übereinander
    this.floats.push({ text, x, y, color, life: 0.9 });
  }
  drawParticles(g) { for (const p of this.particles) { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); } }

  /** Scharfer Text in voller Auflösung; Koordinaten in logischen Pixeln. */
  text(str, x, y, { size = 9, color = '#ffffff', align = 'center', outline = INK, alpha = 1 } = {}) {
    const d = this.d, k = this.k;
    d.save();
    d.globalAlpha = alpha;
    d.font = `${size * k * FONT_SCALE}px ${FONT}`;
    d.textAlign = align; d.textBaseline = 'middle'; d.lineJoin = 'round';
    if (outline) { d.strokeStyle = outline; d.lineWidth = size * k * 0.28; d.strokeText(str, x * k, y * k); }
    d.fillStyle = color; d.fillText(str, x * k, y * k);
    d.restore();
  }
  textWidth(str, size) { this.d.font = `${size * this.k * FONT_SCALE}px ${FONT}`; return this.d.measureText(str).width / this.k; }

  draw() {
    const { d, k, scene, gl } = this;
    gl.clearRect(0, 0, W, H);
    scene.draw(gl);
    this.drawHud(gl);
    d.imageSmoothingEnabled = false;
    const s = this.paused ? 0 : this._shake;
    const ox = s ? Math.round(rnd(-s, s)) * k : 0, oy = s ? Math.round(rnd(-s, s)) * k * 0.6 : 0;
    d.fillStyle = INK; d.fillRect(0, 0, W * k, H * k);
    d.drawImage(this.lo, ox, oy, W * k, H * k);
    this.drawText();
    const dark = Math.max(this.fade, this.over ? Math.min(0.75, this.over) : 0);
    if (dark) { d.fillStyle = INK; d.globalAlpha = Math.min(1, dark); d.fillRect(0, 0, W * k, H * k); d.globalAlpha = 1; }
    if (this.over) this.text('Aua.', W / 2, H / 2, { size: 26, color: '#ff93c4' });
  }
  drawHud(g) {
    const s = this.scene;
    if (this.dialog.active) return;
    if (s.fighting && s.hero) for (let i = 0; i < s.hero.max; i++) blit(g, i < s.hero.hp ? IMG.heart : IMG.heartEmpty, 11 + i * 11, 13);
    if (s.stats.coinsMax) blit(g, IMG.coin, W - 12, 13);
  }
  drawText() {
    const s = this.scene, cam = s.cam;
    s.labels?.(); // Schrift in der Welt, liegt unter den Sprechblasen
    const b = this.banner, half = b ? Math.max(this.textWidth(b.text, 18), this.textWidth(b.sub, 8.5)) / 2 + 3 : 0;
    // Hinter einer großen Einblendung wäre anderer Text nur Buchstabensalat.
    const hidden = (x0, x1, y0, y1) => b && y1 > 40 && y0 < 76 && x1 > W / 2 - half && x0 < W / 2 + half;
    for (const a of s.actors) if (a.bubble && a.visible) this.drawBubble(hidden, a.bubble.text, a.x - cam, a.y - a.z - a.img.height - 5);
    for (const f of this.floats) {
      const x = clamp(f.x - cam, 22, W - 22), y = s.fighting ? Math.max(24, f.y) : f.y, w = this.textWidth(f.text, 8) / 2; // nicht über die Herzen
      if (!hidden(x - w, x + w, y - 4, y + 4)) this.text(f.text, x, y, { size: 8, color: f.color, alpha: Math.min(1, f.life * 3) });
    }
    s.overlay?.();
    const big = this.canvas.clientWidth < 520 ? 1.3 : 1; // auf kleinen Bildschirmen größer
    if (!this.dialog.active) {
      if (s.stats.coinsMax) this.text(`${s.stats.coins}/${s.stats.coinsMax}`, W - 19, 9.5, { size: 8 * big, align: 'right', color: '#ffd91f' });
      if (s.objective) this.text(s.objective, W / 2, H - 7 - 1.5 * big, { size: 7.5 * big, color: '#fff6ea' });
    }
    if (b) {
      const a = Math.min(1, b.t * 4, (b.max - b.t) * 6 + 0.1);
      this.text(b.text, W / 2, 52, { size: 18, color: '#ffd91f', alpha: a });
      if (b.sub) this.text(b.sub, W / 2, 68, { size: 8.5, alpha: a });
    }
  }
  drawBubble(hidden, text, x, y) {
    const d = this.d, k = this.k, size = 7.5;
    const w = this.textWidth(text, size) + 9, h = 13;
    const bx = clamp(x - w / 2, 3, Math.max(3, W - w - 3)), by = clamp(y - h, 3, H - h - 5);
    if (hidden(bx, bx + w, by, by + h)) return;
    d.fillStyle = INK; d.fillRect((bx - 1) * k, by * k, (w + 2) * k, h * k); d.fillRect(bx * k, (by - 1) * k, w * k, (h + 2) * k);
    d.fillStyle = '#fff6ea'; d.fillRect(bx * k, by * k, w * k, h * k);
    const tx = clamp(x, bx + 4, bx + w - 4);
    d.fillStyle = INK; d.fillRect((tx - 3) * k, (by + h) * k, 6 * k, 2 * k); d.fillRect((tx - 2) * k, (by + h + 2) * k, 4 * k, k);
    d.fillStyle = '#fff6ea'; d.fillRect((tx - 2) * k, (by + h - 1) * k, 4 * k, 2 * k); d.fillRect((tx - 1) * k, (by + h + 1) * k, 2 * k, k);
    this.text(text, bx + w / 2, by + h / 2 + 0.3, { size, color: INK, outline: null });
  }
  /** Name der Taste je nach Eingabegerät, für Hinweise im Spiel. */
  key(name) { return this.input.label(name); }
}
