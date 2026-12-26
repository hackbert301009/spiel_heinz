// Kapitel 4: Der Koffer im Theater. Ein musikalisches Schloss mit vier Lampen, dann kommt das Licht.
import { W, H, IMG, INK, PAL, blit, shadow, makeCanvas } from '../art.js';
import { Actor, Chapter, clamp, lerp, rnd, pick } from '../engine.js';
import { scale2x } from './3-ransbach.js';

const CASE = { x: 128, y: 102 };
const DIRS = ['up', 'right', 'down', 'left'];  // Reihenfolge = tone0..tone3
const LAMPS = [
  { x: 128, y: 51, on: '#ffd91f', off: '#5c4a1c' },
  { x: 181, y: 86, on: '#5cb8ff', off: '#1f3a66' },
  { x: 128, y: 116, on: '#78dc52', off: '#28522c' },
  { x: 75, y: 86, on: '#ff93c4', off: '#662c4c' },
];
const ROUNDS = [3, 4, 5];
const LIMIT = 30;                             // Sekunden für den dritten Stern
const IDLE = 6;                               // ohne Eingabe: Folge noch einmal
const MOCK = ['Das war Jazz.', 'Knapp daneben ist auch zu.', 'Der Koffer hat Ohren.', 'Ich leide. In Gold.', 'Noch mal. Mit Gefühl.', 'Mutig. Aber falsch.'];

let art = null;
/** Koffer (zu, Deckel, Unterteil) und Lichtmasken, einmal gebaut. */
function loadArt() {
  if (art) return art;
  const box = scale2x(IMG.case), lidH = 18;
  const [lid, l] = makeCanvas(box.width, lidH), [body, b] = makeCanvas(box.width, box.height - lidH + 2);
  l.drawImage(box, 0, 0);
  b.drawImage(box, 0, 2 - lidH);
  b.fillStyle = INK; b.fillRect(2, 0, box.width - 4, 2);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const STEPS = 6;
  const dither = (w, h, f) => {
    const [c, g] = makeCanvas(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = clamp(f(x, y), 0, 1) * STEPS, k = Math.floor(v) + (v % 1 > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? 1 : 0);
      if (k) { g.fillStyle = `rgba(255,255,255,${k / STEPS})`; g.fillRect(x, y, 1, 1); }
    }
    return c;
  };
  // Lichtfleck auf dem Boden und Kegel (nach oben schmal)
  const pool = dither(104, 62, (x, y) => 2.1 * (1 - Math.hypot((x - 51.5) / 52, (y - 30.5) / 31)));
  const cone = dither(104, 156, (x, y) => {
    const half = 7 + (y / 156) * 40, d = Math.abs(x - 51.5) / half;
    return d > 1 ? 0 : (0.62 - 0.12 * (y / 156)) * Math.min(1, (1 - d) * 3);
  });
  const glow = dither(64, 64, (x, y) => 0.9 * (1 - Math.hypot(x - 31.5, y - 31.5) / 32));
  return (art = { box, lid, body, pool, cone, glow });
}

const tinted = new Map();
/** Lichtmaske in einer Farbe. */
function tint(img, color) {
  let m = tinted.get(img);
  if (!m) tinted.set(img, (m = {}));
  if (!m[color]) {
    const [c, g] = makeCanvas(img.width, img.height);
    g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    m[color] = c;
  }
  return m[color];
}

/** Der Koffer: geschlossen, wackelnd oder offen. */
class Koffer extends Actor {
  constructor(x, y) { super(loadArt().box, x, y, { bob: false, open: 0, jolt: 0 }); }
  draw(g) {
    const { box, lid, body } = loadArt(), x = this.x + (this.jolt > 0 ? Math.round(Math.sin(this.jolt * 70) * 2) : 0), y = Math.round(this.y);
    shadow(g, x, y, 62);
    if (!this.open) { blit(g, box, x, y - this.z, { sx: this.sx, sy: this.sy }); return; }
    // Deckel klappt nach hinten: erst schmaler, dann von innen zu sehen.
    const k = Math.cos(this.open * 2.5), top = y - body.height;
    if (k < 0) { g.fillStyle = INK; g.fillRect(x - 28, top + Math.round(k * 20) - 1, 56, Math.round(-k * 20) + 2); g.fillStyle = '#c98a12'; g.fillRect(x - 26, top + Math.round(k * 20) + 1, 52, Math.round(-k * 20)); g.fillStyle = '#ffd91f'; g.fillRect(x - 24, top + Math.round(k * 20) + 3, 48, Math.max(0, Math.round(-k * 20) - 3)); }
    else blit(g, lid, x, top + 2, { sy: Math.max(0.1, k) });
    blit(g, body, x, y);
    g.fillStyle = '#fff6c9'; g.fillRect(x - 27, top - 1, 54, 3);
    g.fillStyle = '#ffd91f'; g.fillRect(x - 27, top + 2, 54, 1);
  }
}

export default class KofferKapitel extends Chapter {
  constructor(...args) {
    super(...args);
    this.world = 'stage';
  }

  setup() {
    this.game.audio.music('koffer');
    this.area = { x0: 40, x1: 216, y0: 112, y1: 137 };
    this.locked = true;
    this.addHero(-14, 124);
    this.hero.canAttack = false;
    this.case = this.add(new Koffer(CASE.x, CASE.y));
    this.gold = null;
    this.dark = 0.78; this.glowIn = 0; this.out = 0; // glowIn: Licht über der Bühne am Schluss
    this.spots = [{ x: 60, y: 122, on: 0, want: 0, follow: this.hero }];
    this.state = 'idle';                       // idle | show | input | wait | done
    this.seq = []; this.round = 0; this.step = 0; this.idleT = 0; this.puzzleT = 0; this.busy = false;
    this.lit = [0, 0, 0, 0]; this.pop = [0, 0, 0, 0]; this.redT = 0; this.bolts = [0, 0, 0];
    this.held = null; this.diag = 0; this.coins = []; this.rays = 0;
    this.motes = Array.from({ length: 34 }, () => ({ x: rnd(0, W), y: rnd(20, 130), s: rnd(2, 7), p: rnd(0, 6) }));
  }

  spot(o) { this.game.audio.sfx('click'); const s = { x: 128, y: 104, on: 0, want: 1, ...o }; this.spots.push(s); return s; }

  *script() {
    const { hero, game } = this;
    yield 0.7;
    this.spots[0].want = 1; game.audio.sfx('click');
    yield 0.4;
    yield* this.walk(hero, 66, 122, 58);
    yield 0.4;
    this.spot({ y: 100 });
    yield 0.6;
    yield* this.say('hero', 'Was ist das für ein Koffer?');
    yield* this.say('duck', 'Quak.');
    yield* this.appear();
    yield* this.say('hero', 'Oh, ein Goldständer.');
    yield* this.say('gold', 'Ich liebe Gold, öffne den Koffer mit B.');
    yield* this.say('hero', 'Der ist abgeschlossen.');
    yield* this.say('gold', 'Das Schloss ist musikalisch. Vier Lampen. Merken und nachspielen.');
    this.locked = false; this.state = 'walk';
    yield () => this.state === 'start';
    this.locked = true; this.objective = '';
    yield* this.lock();
    yield* this.finale();
  }

  /** Auftritt: Trommelwirbel, dann fällt der Goldständer vom Himmel. */
  *appear() {
    const { game } = this;
    game.audio.sfx('drum');
    const s = this.spot({ x: 200, y: 116 });
    for (let i = 0; i < 12; i++) { game.shake(1); this.glitter(200, rnd(20, 112), 1); yield 0.09; }
    const gold = this.gold = this.add(new Actor(IMG.gold, 200, 118, { flip: true, z: 130, bob: false }));
    s.follow = gold;
    const t0 = this.t;
    yield () => { const k = Math.min(1, (this.t - t0) / 0.42); gold.z = 130 * (1 - k * k); return k >= 1; };
    gold.sx = 1.6; gold.sy = 0.5; gold.bob = true;
    game.audio.sfx('boom'); game.shake(5);
    game.burst(200, 114, 26, [PAL[5], '#fff6c9', PAL[4]], { speed: 95, life: 0.8 });
    this.case.jolt = 0.4;
    this.hero.flip = false;
    yield 0.9;
  }

  // ---- Das Schloss ----
  *lock() {
    const { hero, game, gold } = this;
    // Alle an den Rand, damit Lampen und Sprechblasen sich nicht verdecken.
    this.duck.data.free = true;
    this.run(this.walk(gold, 200, 134, 60)); this.run(this.walk(this.duck, 40, 132, 90));
    yield* this.walk(hero, 60, 131, 80);
    yield 0.3;
    hero.flip = this.duck.flip = false; gold.flip = true;
    this.shown = true;
    for (let i = 0; i < 4; i++) { this.pop[i] = 0.01; this.light(i, 0.28); yield 0.3; }
    yield 0.45;
    const next = () => pick([0, 1, 2, 3].filter((d) => !(this.seq.at(-1) === d && this.seq.at(-2) === d)));
    this.busy = true; // Zeit läuft
    for (this.round = 0; this.round < ROUNDS.length; this.round++) {
      while (this.seq.length < ROUNDS[this.round]) this.seq.push(next());
      this.state = 'show'; this.paid = 0;
      for (;;) {
        yield* this.playback();
        this.step = 0; this.idleT = 0; this.held = null; this.diag = 0; this.state = 'input';
        yield () => this.state !== 'input';
        if (this.state === 'ok') break;
        const wrong = this.state === 'wrong';
        this.state = 'show';
        gold.shout(wrong ? this.mock() : pick(['Eingeschlafen?', 'Ich spiele es noch mal.']), 1.7);
        yield wrong ? 1.1 : 0.5;
      }
      // Riegel auf
      yield 0.25;
      this.bolts[this.round] = 0.01; this.case.jolt = 0.3;
      this.score(150, CASE.x, 40);
      game.audio.sfx('perfect'); game.shake(2);
      game.burst(CASE.x - 16 + this.round * 16, 27, 12, [PAL[5], '#ffffff', PAL.b], { speed: 60 });
      for (const l of LAMPS) game.burst(l.x, l.y, 4, [l.on, '#ffffff'], { speed: 50 });
      gold.shout(['Eins. Weiter.', 'Zwei. Nicht schlecht.', 'Drei! Er ist offen!'][this.round], 1.5); gold.sy = 0.8;
      if (this.round < ROUNDS.length - 1) yield 0.9;
    }
    this.busy = false; this.state = 'open';
    this.score(Math.max(0, Math.round(LIMIT - this.puzzleT)) * 10 + (this.stats.misses ? 0 : 300)); // Bonus für Tempo und Fehlerfreiheit
    yield 0.4;
  }
  /** Spielt die Folge vor, mit jeder Runde etwas zügiger. */
  *playback() {
    this.state = 'show';
    yield 0.3;
    const on = [0.4, 0.36, 0.32][this.round];
    for (const d of this.seq) { this.light(d, on); yield on + 0.13; }
  }
  mock() { return MOCK[(this.stats.misses - 1) % MOCK.length]; }
  light(d, secs) { this.lit[d] = secs; this.game.audio.sfx('tone' + d); }

  /** Eine Richtung wurde gewählt. */
  play(d) {
    const { game } = this;
    this.idleT = 0;
    if (d === this.seq[this.step]) {
      this.light(d, 0.26); this.step++;
      if (this.step > this.paid) { this.paid = this.step; this.score(20); } // jeder Ton zählt je Runde nur einmal
      game.burst(LAMPS[d].x, LAMPS[d].y, 5, [LAMPS[d].on, '#ffffff'], { speed: 60 });
      if (this.step >= this.seq.length) this.state = 'ok';
    } else {
      this.stats.misses++; this.redT = 0.75; this.lit.fill(0); this.state = 'wrong';
      game.audio.sfx('error'); game.shake(3); this.case.jolt = 0.45;
    }
  }
  /** Eingabe lesen. Auf Steuerkreuz und Stick zählen Diagonalen erst, wenn klar ist, was gemeint war. */
  readInput(dt) {
    const { input } = this.game, want = DIRS[this.seq[this.step]];
    const choose = (list) => DIRS.indexOf(list.includes(want) ? want : list[0]);
    const hits = DIRS.filter((d) => input.pressed(d));
    if (input.mode === 'keys') { if (hits.length) this.play(choose(hits)); return; }
    const down = DIRS.filter((d) => input.down(d));
    if (!down.length) { // kurz angetippt und schon wieder los
      const quick = this.held === null ? (hits.length ? hits : this.tap) : null;
      this.held = null; this.diag = 0; this.tap = null;
      if (quick) this.play(choose(quick));
    } else if (down.length === 1) {
      if (down[0] !== this.held && (hits.length || this.tap || this.held)) { this.held = down[0]; this.tap = null; this.diag = 0; this.play(DIRS.indexOf(down[0])); }
    } else if (this.held === null && (hits.length || this.tap)) {
      this.tap = down; this.diag += dt;
      if (this.diag > 0.11) { const d = choose(down); this.held = DIRS[d]; this.tap = null; this.diag = 0; this.play(d); }
    }
  }

  // ---- Schluss ----
  *finale() {
    const { game, hero, duck, gold } = this, input = game.input;
    this.spots[1].want = 1;
    yield () => {
      if (input.pressed('a') && !gold.bubble) gold.shout('B. Wie Beute.', 1.4);
      return input.pressed('b');
    };
    this.state = 'done';
    this.case.sy = 0.8;
    game.audio.sfx('open'); this.case.jolt = 0.5;
    yield 0.5;
    game.audio.sfx('boom'); game.shake(7); this.flash = game.calm ? 0 : 0.35; this.rays = 0.01;
    game.burst(CASE.x, CASE.y - 24, 50, [PAL[5], '#ffffff', PAL[4], '#fff6c9'], { speed: 150, life: 1 });
    const t0 = this.t;
    this.run(this.fountain());
    yield () => { this.case.open = Math.min(1, Math.max(0.01, (this.t - t0) / 0.3)); return this.case.open >= 1; };
    hero.sy = 0.8; duck.shout('Quak?!', 1.2); game.audio.sfx('quack');
    yield 1.6;
    yield* this.say('gold', 'Gold. Endlich mal jemand, der mich versteht.');
    yield* this.say('hero', 'Das Licht zieht aber ganz schön.');
    yield* this.say('gold', 'Das ist kein Koffer. Das ist ein Eingang.');
    // Alle werden ins Licht gezogen.
    duck.data.free = true; duck.shout('Quak!!', 1);
    game.audio.sfx('charge');
    this.pull = true;
    this.run(this.suck(duck, 0.45)); this.run(this.suck(hero, 0.8)); this.run(this.suck(gold, 1.2));
    const t1 = this.t;
    yield () => { this.glowIn = clamp((this.t - t1 - 1.15) / 1.3, 0, 1); return this.glowIn >= 1; };
    const t2 = this.t; // Licht aus, sonst schimmert es matschig hinter dem Ergebnis durch
    yield () => { this.out = clamp((this.t - t2 - 0.25) / 0.6, 0, 1); return this.out >= 1; };
    yield 0.5;
  }
  *fountain() {
    for (let i = 0; i < 64; i++) {
      if (this.pull) return;
      this.coins.push({ x: CASE.x + rnd(-16, 16), y: CASE.y + rnd(2, 28), z: 26, vx: rnd(-62, 62), vz: rnd(120, 215), t: rnd(0, 3), n: 0 });
      if (i % 6 === 0) this.game.audio.sfx('coin');
      yield i < 24 ? 0.03 : 0.07;
    }
  }
  *suck(a, delay) {
    yield delay;
    a.update = () => {}; a.shadow = false; a.bubble = null;
    const x0 = a.x, y0 = a.y - 8, t0 = this.t, ang0 = Math.atan2(y0 - (CASE.y - 24), x0 - CASE.x), r0 = Math.hypot(x0 - CASE.x, y0 - (CASE.y - 24));
    this.game.audio.sfx('swing');
    yield () => {
      const k = Math.min(1, (this.t - t0) / 0.95), e = k * k, r = r0 * (1 - e), w = ang0 + e * 4;
      a.x = CASE.x + Math.cos(w) * r; a.y = CASE.y - 16 + Math.sin(w) * r * 0.7 + 8 * (1 - e);
      a.sx = a.sy = Math.max(0.12, 1 - e * 0.9); a.rot = e * 9;
      return k >= 1;
    };
    a.visible = false;
    this.game.audio.sfx('pop'); this.game.burst(CASE.x, CASE.y - 26, 14, [PAL[5], '#ffffff'], { speed: 90 });
  }

  glitter(x, y, n = 1) {
    for (let i = 0; i < n; i++) this.game.particles.push({ x: x + rnd(-9, 9), y: y + rnd(-9, 9), vx: rnd(-4, 4), vy: rnd(4, 16), g: 0, life: rnd(0.3, 0.7), c: pick(['#fff6c9', PAL[5], '#ffffff']), size: pick([1, 1, 2]) });
  }

  tick(dt) {
    const { game, hero, gold } = this, input = game.input;
    for (const s of this.spots) {
      s.on = lerp(s.on, s.want, 1 - Math.exp(-dt * 10));
      if (s.follow?.visible) { const k = 1 - Math.exp(-dt * 6); s.x = lerp(s.x, clamp(s.follow.x, 30, W - 30), k); s.y = lerp(s.y, s.follow.y - 4, k); }
    }
    for (let i = 0; i < 4; i++) {
      this.lit[i] = Math.max(0, this.lit[i] - dt);
      if (this.pop[i]) this.pop[i] = clamp(this.pop[i] + dt * (this.state === 'open' ? -5 : 4), 0, 1);
    }
    for (let i = 0; i < 3; i++) if (this.bolts[i]) this.bolts[i] = Math.min(1, this.bolts[i] + dt * 5);
    this.redT = Math.max(0, this.redT - dt);
    this.flash = Math.max(0, (this.flash ?? 0) - dt);
    this.case.jolt = Math.max(0, this.case.jolt - dt);
    if (this.rays) this.rays = Math.min(1, this.rays + dt * 1.6);
    if (gold?.visible && Math.random() < dt * 7) this.glitter(gold.x, gold.y - 9 - gold.z);
    if (this.rays && Math.random() < dt * 30) this.glitter(CASE.x + rnd(-22, 22), CASE.y - 30);
    if (this.busy) this.puzzleT += dt;

    // Zum Koffer gehen
    if (this.state === 'walk') {
      const near = Math.abs(hero.x - CASE.x) < 44 && hero.y < CASE.y + 22;
      this.objective = near ? `${game.key('a')} oder ${game.key('b')}: Schloss anfassen` : `Geh zum Koffer (${game.key('move')})`;
      this.near = near;
      if (input.pressed('a') || input.pressed('b')) {
        if (near) { this.state = 'start'; game.audio.sfx('select'); this.case.sy = 0.92; } else if (!gold.bubble) gold.shout('Näher ran.', 1.2);
      }
    } else if (this.state === 'show') this.objective = 'Gut aufpassen …';
    else if (this.state === 'input') this.objective = `Nachspielen: ${game.key('move')}`;
    else if (this.state !== 'walk') this.objective = '';

    if (this.state === 'input') {
      this.readInput(dt);
      if (this.state === 'input' && (this.idleT += dt) > IDLE) this.state = 'late';
    }

    for (const c of this.coins) {
      c.t += dt;
      if (this.pull) { // ins Licht zurück
        const k = 1 - Math.exp(-dt * 5);
        c.x = lerp(c.x, CASE.x, k); c.y = lerp(c.y, CASE.y, k); c.z = lerp(c.z, 26, k); continue;
      }
      c.x += c.vx * dt; c.z += c.vz * dt; c.vz -= 380 * dt;
      if (c.z <= 0) { c.z = 0; if (c.n++ < 2) { c.vz = Math.abs(c.vz) * 0.4; c.vx *= 0.6; } else { c.vz = 0; c.vx = 0; } }
      c.x = clamp(c.x, 34, W - 34);
    }
    if (this.pull) this.coins = this.coins.filter((c) => Math.abs(c.x - CASE.x) > 3 || Math.abs(c.y - CASE.y) > 3);
  }

  // ---- Zeichnen ----
  paint(g) {
    // Goldener Saum im Licht des Koffers
    if (this.rays) { g.globalAlpha = 0.5 * this.rays; g.drawImage(tint(loadArt().pool, '#ffd91f'), CASE.x - 104, CASE.y - 40, 208, 88); g.globalAlpha = 1; }
  }
  drawRays(g) {
    const n = 14, cy = CASE.y - 25, k = this.rays;
    for (let i = 0; i < n; i++) {
      const a = this.t * 0.35 + (i / n) * Math.PI * 2, w = 0.1 + 0.05 * Math.sin(this.t * 2 + i * 2), r = 250 * k;
      g.fillStyle = i % 2 ? `rgba(255,217,31,${0.2 * k})` : `rgba(255,246,201,${0.24 * k})`;
      g.beginPath(); g.moveTo(CASE.x, cy); g.lineTo(CASE.x + Math.cos(a - w) * r, cy + Math.sin(a - w) * r); g.lineTo(CASE.x + Math.cos(a + w) * r, cy + Math.sin(a + w) * r); g.fill();
    }
  }
  /** Dunkelheit mit Lichtkegeln. */
  drawDark(g) {
    const { pool, cone, glow } = loadArt();
    if (!this.mask) this.mask = makeCanvas(W, H);
    const [c, m] = this.mask;
    m.globalCompositeOperation = 'source-over'; m.globalAlpha = 1; m.clearRect(0, 0, W, H);
    m.fillStyle = `rgba(12,6,28,${this.dark * (1 - this.rays * 0.75)})`; m.fillRect(0, 0, W, H);
    m.globalCompositeOperation = 'destination-out';
    for (const s of this.spots) {
      if (s.on < 0.02) continue;
      const x = Math.round(s.x) - 52, y = Math.round(s.y);
      m.globalAlpha = s.on * 0.6; m.drawImage(cone, x, y - 150);
      m.globalAlpha = s.on; m.drawImage(pool, x, y - 34);
    }
    if (this.pop[0]) LAMPS.forEach((l, i) => { m.globalAlpha = this.pop[i] * (this.lit[i] > 0 ? 1 : 0.45); m.drawImage(glow, l.x - 32, l.y - 32); });
    g.drawImage(c, 0, 0);
    // warmer Schimmer im Kegel
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const s of this.spots) {
      if (s.on < 0.02) continue;
      g.globalAlpha = s.on * 0.13; g.drawImage(tint(cone, s.follow === this.gold && this.gold ? '#ffd060' : '#ffe9c0'), Math.round(s.x) - 52, Math.round(s.y) - 150);
    }
    for (const p of this.motes) {
      const x = (p.x + this.t * p.s + Math.sin(this.t * 0.6 + p.p) * 6) % W, y = 20 + ((p.y + this.t * p.s * 0.7) % 112);
      const inLight = this.spots.some((s) => s.on > 0.5 && y < s.y + 8 && Math.abs(x - s.x) < 6 + ((y - s.y + 150) / 156) * 38);
      g.globalAlpha = inLight ? 0.45 + 0.35 * Math.sin(this.t * 2 + p.p) : 0.06;
      g.fillStyle = '#fff0cf'; g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    g.restore();
  }
  drawLamp(g, i) {
    const l = LAMPS[i], p = this.pop[i], red = this.redT > 0 && Math.floor(this.redT * 12) % 2 === 1, on = this.lit[i] > 0;
    if (!p) return;
    const r = Math.max(2, Math.round(12 * (p < 1 ? Math.sin(p * 1.9) * 1.06 : 1) + (on ? 1 : 0))), { x, y } = l;
    const disc = (rad, color, oy = 0) => {
      g.fillStyle = color;
      for (let k = -rad; k <= rad; k++) { const s = Math.round(Math.sqrt((rad + 0.4) ** 2 - k * k)); g.fillRect(x - s, y + k + oy, s * 2, 1); }
    };
    if (on || red) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55;
      g.drawImage(tint(loadArt().glow, red ? '#f0313a' : l.on), x - 32, y - 32); g.restore();
    }
    disc(r + 2, INK); disc(r + 1, on || red ? '#fff6c9' : '#a87a2c'); disc(r - 1, INK);
    disc(r - 2, red ? '#f0313a' : on ? l.on : l.off);
    g.fillStyle = on || red ? '#ffffff' : 'rgba(255,255,255,.35)'; g.fillRect(x - 6, y - 8, 4, 1); g.fillRect(x - 8, y - 6, 1, 2);
    if (p >= 1) blit(g, IMG.arrow, x, y + 6, { rot: (i * Math.PI) / 2, alpha: on || red ? 1 : 0.7 });
  }
  drawBolts(g) {
    for (let i = 0; i < 3; i++) {
      const x = CASE.x - 16 + i * 16, k = this.bolts[i], up = Math.round(4 * k);
      g.fillStyle = INK; g.fillRect(x - 4, 21 - up, 8, 7); g.fillRect(x - 6, 26, 12, 9);
      g.fillStyle = k ? '#e5cdc4' : '#a4839f'; g.fillRect(x - 3, 22 - up, 6, 5);
      g.fillStyle = INK; g.fillRect(x - 1, 24 - up, 2, 3); g.fillRect(x - 6, 26, 12, 1);
      g.fillStyle = k ? PAL[7] : '#c98a12'; g.fillRect(x - 5, 27, 10, 7);
      g.fillStyle = k ? '#c9f7a8' : '#ffd060'; g.fillRect(x - 5, 27, 10, 1);
      g.fillStyle = INK; g.fillRect(x - 1, 29, 2, 3);
    }
  }
  paintOver(g) {
    this.drawDark(g);
    if (this.rays) this.drawRays(g);
    for (const c of [...this.coins].sort((a, b) => a.y - b.y)) blit(g, IMG.coin, c.x, c.y - c.z, { sx: Math.max(0.25, Math.abs(Math.cos(c.t * 5))) });
    if (this.state === 'walk') { // Hinweispfeil
      const y = 58 + Math.round(Math.sin(this.t * 6) * 2);
      blit(g, IMG.arrow, CASE.x, y, { rot: Math.PI, tint: this.near ? '#ffd91f' : null });
    }
    if (this.shown && !this.rays) {
      // Kabel von den Lampen zum Koffer
      g.fillStyle = '#c98a12';
      if (this.pop[0] >= 1) g.fillRect(127, 64, 2, 5);
      if (this.pop[1] >= 1) g.fillRect(158, 85, 10, 2);
      if (this.pop[3] >= 1) g.fillRect(88, 85, 10, 2);
      for (let i = 0; i < 4; i++) this.drawLamp(g, i);
      this.drawBolts(g);
      // Fortschritt der eigenen Eingabe
      if (this.state === 'input' || this.state === 'ok') {
        const n = this.seq.length, x0 = CASE.x - n * 4 + 1;
        for (let i = 0; i < n; i++) { g.fillStyle = INK; g.fillRect(x0 + i * 8 - 1, CASE.y - 9, 8, 6); g.fillStyle = i < this.step ? LAMPS[this.seq[i]].on : '#4b3a5c'; g.fillRect(x0 + i * 8, CASE.y - 8, 6, 4); }
      }
    }
    if (this.flash > 0) { g.fillStyle = `rgba(255,250,220,${Math.min(1, this.flash * 2.6)})`; g.fillRect(0, 0, W, H); }
    if (this.glowIn) { g.fillStyle = `rgba(255,244,196,${this.glowIn})`; g.fillRect(0, 0, W, H); }
    if (this.out) { g.fillStyle = `rgba(29,20,40,${this.out})`; g.fillRect(0, 0, W, H); }
  }

  overlay() {
    const { game } = this;
    if (this.state === 'open' && !this.pop[0]) {
      const s = 1 + Math.sin(this.t * 8) * 0.06;
      game.text(`Jetzt ${game.key('b')}!`, CASE.x, 53, { size: 18 * s, color: '#ffd91f' });
    }
    if (this.shown && !this.rays) game.text(`${Math.floor(this.puzzleT)} s`, W - 14, 10, { size: 8, align: 'right', color: this.puzzleT < LIMIT ? '#ffe98a' : '#cfc8dc' });
  }

  result() {
    return [
      { text: 'Koffer geöffnet', ok: true },
      { text: 'Schloss ohne Fehler geknackt', ok: this.stats.misses === 0 },
      { text: `Schloss in unter ${LIMIT} Sekunden geknackt`, ok: this.puzzleT < LIMIT },
    ];
  }
}
