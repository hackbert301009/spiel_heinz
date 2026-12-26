// Kapitel 1: Der PC. Ruhiger Einstieg mit Laufen, Reden, Münzen und einem Reparatur-Minispiel.
import { Actor, CAST, Chapter, clamp, dist, pick, rnd } from '../engine.js';
import { H, IMG, INK, PAL, W, blit, makeCanvas, paint } from '../art.js';

const WIDTH = 640;
const TOP = 84; // Oberkante der Wiese
const CONFETTI = [PAL[2], PAL[5], PAL[7], PAL[9], PAL[3], '#ffffff'];
const COINS = [[70, 130], [128, 101], [196, 132], [246, 100], [356, 131], [398, 101], [466, 131], [538, 100]];

const DESK = paint([
  'ffffffffffffffffffffffff',
  'f4444444444444444444444f',
  'feeeeeeeeeeeeeeeeeeeeeef',
  'ffffffffffffffffffffffff',
  '.fef..fcccccccccccf.fef.',
  '.fef..fcddccccccccf.fef.',
  '.fef..fffffffffffff.fef.',
  '.fef................fef.',
  '.fef................fef.',
  '.fff................fff.',
]);
const BUSH = paint([
  '.......fffff..........',
  '.....ffhhhhhff.fff....',
  '....fhhhgghhhhfhhhf...',
  '...fhhggggghhhhhhhhf..',
  '..fhhggggggggghhggggf.',
  '.fhhggggrggggggggggggf',
  'fhggggggggggsggggrgggf',
  'fgggsgggggggggggggggsf',
  'fgggggggsgggggggsggggf',
  'fssggggggggssggggggssf',
  '.fssssggssssssssgsssf.',
  '..ffffffffffffffffff..',
], { g: '#3fa34a', h: '#78dc52', s: '#2b7a3c', r: '#f0313a' });
const LAMP = paint([
  '...fffffff...',
  '..fcccccccf..',
  '.fffffffffff.',
  '.f555111555f.',
  '.f551111155f.',
  '.f555111555f.',
  '..f5555555f..',
  '...fffffff...',
  ...Array(28).fill('.....fcf.....'),
  '....fcccf....',
  '...fcccccf...',
  '...fffffff...',
]);

// Wiese mit Trampelpfad, Kabel und Blumen; einmal gemalt, dann nur noch kopiert.
let meadow = null;
const pathY = (x) => 119 + Math.sin(x / 62) * 5 - clamp((x - 520) / 90, 0, 1) * 6;
function buildMeadow() {
  const [c, g] = makeCanvas(WIDTH, H - TOP);
  const dot = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y - TOP), w, h); };
  let seed = 41;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < WIDTH; x++) {
    const y = pathY(x), h = 7 + Math.sin(x / 17) * 1.2 + Math.sin(x / 5) * 0.6;
    dot(x, y - h - 1, '#58b542', 1, h * 2 + 2);
    dot(x, y - h, '#c9a062', 1, h * 2);
    dot(x, y - h + 1, '#dcb978', 1, h * 2 - 3);
  }
  for (let i = 0; i < 420; i++) { const x = r() * WIDTH; dot(x, pathY(x) + (r() - 0.5) * 11, r() < 0.5 ? '#c9a062' : '#ecd29a', 1 + Math.floor(r() * 3), 1); }
  for (let i = 0; i < 26; i++) { // Blumeninseln
    const cx = r() * WIDTH, cy = r() < 0.5 ? 93 + r() * 10 : 131 + r() * 8, col = ['#ffffff', '#ffd91f', '#ff93c4', '#f0313a'][Math.floor(r() * 4)];
    for (let k = 0; k < 5; k++) {
      const x = cx + (r() - 0.5) * 18, y = cy + (r() - 0.5) * 6;
      if (Math.abs(y - pathY(x)) < 11) continue;
      dot(x, y, '#2b8a3c', 1, 4); dot(x - 1, y - 1, col, 3, 1); dot(x, y - 2, col, 1, 3); dot(x, y - 1, col === '#ffd91f' ? '#ffffff' : '#ffd91f');
    }
  }
  for (let x = 306; x < 352; x++) dot(x, 111 - Math.sin((x - 306) / 9) * 2, INK, 2, 1); // Kabel ins Nichts
  dot(352, 108, INK, 7, 6); dot(353, 109, '#e5cdc4', 5, 4); dot(354, 110, INK); dot(356, 110, INK);
  return c;
}

// Heckenbogen zum Garten.
let arch = null;
function buildArch() {
  const w = 44, h = 50, [c, g] = makeCanvas(w, h);
  const inside = (x, y) => {
    const dx = x - w / 2 + 0.5, wob = Math.sin(x * 1.7 + y * 0.9) * 0.8;
    const out = y < 22 ? Math.hypot(dx, y - 22) < 21 + wob : Math.abs(dx) < 21 + wob;
    return out && !(y < 24 ? Math.hypot(dx, y - 24) < 11.5 : Math.abs(dx) < 11.5);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || y === h - 1 || !inside(x, y + 1);
    const n = (x * 7 + y * 13 + x * y) % 17;
    g.fillStyle = edge ? INK : n === 0 ? '#ff93c4' : n < 5 ? '#78dc52' : n < 12 ? '#3fa34a' : '#2b7a3c';
    g.fillRect(x, y, 1, 1);
  }
  return c;
}

// Drehende Festplatte: `turn` 0..11, `tracks` = fertige Spuren (grün).
const discs = new Map();
function disc(turn, tracks) {
  const id = turn * 5 + tracks;
  if (discs.has(id)) return discs.get(id);
  const [c, g] = makeCanvas(41, 41);
  for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) {
    const d = Math.hypot(x, y);
    if (d > 20) continue;
    const shine = Math.cos(2 * (Math.atan2(y, x) - (turn / 12) * Math.PI));
    let col = shine > 0.85 ? '#ffffff' : shine > 0.45 ? '#e3e9f5' : '#bcc6dc';
    for (let k = 0; k < 4; k++) if (Math.abs(d - (17 - k * 3)) < 0.75) col = k < tracks ? (shine > 0.45 ? '#c8ff9a' : '#78dc52') : '#8f9cba';
    if (d > 19 || d < 4) col = INK;
    if (d < 2.6) col = PAL[5];
    g.fillStyle = col; g.fillRect(x + 20, y + 20, 1, 1);
  }
  discs.set(id, c);
  return c;
}

const LEVELS = [{ zone: 42, v: 82 }, { zone: 34, v: 102 }, { zone: 27, v: 122 }, { zone: 21, v: 142 }];
const BAR = { x: 56, y: 92, w: 144, h: 9 };

export default class Pc extends Chapter {
  constructor(...args) {
    super(...args);
    this.world = 'city';
    this.width = WIDTH;
    this.spots = [];      // alles, was man ansprechen kann
    this.target = null;   // aktuelles Ziel
    this.near = null;     // Ding in Reichweite
    this.walkHint = false;
    this.drive = null;    // Zustand des Minispiels
    this.broken = true;
    this.sparkT = 1; this.smokeT = 0; this.confettiT = 0;
    this.flies = [[90, 96, PAL[5]], [330, 100, '#ffffff'], [500, 97, PAL[3]]].map(([x, y, c]) => ({ x, y, c, a: rnd(0, 6) }));
  }

  setup() {
    this.game.audio.music('pc');
    meadow ??= buildMeadow();
    arch ??= buildArch();
    CAST.pc[1] = IMG.pcBroken;
    const still = (img, x, y, o = {}) => this.add(new Actor(img, x, y, { bob: false, ...o }));
    for (const [x, y] of [[22, 97], [160, 95], [372, 96], [494, 95], [566, 138]]) still(BUSH, x, y);
    for (const x of [106, 270, 450]) still(LAMP, x, 94);
    this.gate = still(arch, 612, 104, { shadow: false });
    still(DESK, 300, 112);
    this.pc = still(IMG.pcBroken, 300, 112.1, { z: 8, shadow: false });
    this.cig = this.add(new Actor(IMG.cig, 430, 112));
    this.box = still(IMG.box, 502, 110);
    this.heinz = this.add(new Actor(IMG.heinzHand, 570, 116, { speed: 46 }));
    this.addHero(48, 118);
    for (const [x, y] of COINS) this.drop('coin', x, y);
    this.spot(this.pc, 'Untersuchen', ['Bzzt.', 'Laufwerk undefiniert!']);
    this.spot(this.cig, 'Ansprechen', ['Hust.', 'Ich zieh hier nur kurz durch.']);
    this.spot(this.box, 'Öffnen', ['Nicht schnöckern!', 'Finger weg!']);
    this.spot(this.heinz, 'Ansprechen', ['Keine Zeit, Hügel.', 'Erst mal gucken.']);
  }
  /** Ansprechbares Ding; `idle` sagt es, wenn es gerade nicht dran ist. */
  spot(actor, label, idle) { this.spots.push({ actor, label, idle, n: 0 }); }

  *script() {
    const { hero } = this;
    this.locked = true;
    yield 0.7;
    yield* this.say('hero', 'Hey, willkommen im Heinz Strunk Simulator.');
    this.duck.shout('Quak.', 1.6);
    this.game.audio.sfx('quack');
    this.walkHint = true;
    this.run(this.endHint(hero.x));

    yield* this.visit(this.pc, 'Schau dir den PC an');
    yield* this.say('hero', 'Oh, ein PC, lass uns diesen erkunden!');
    this.zap(18); this.game.shake(3); this.game.audio.sfx('error');
    yield 0.5;
    yield* this.say('hero', 'Oh nein, wir müssen den PC reparieren.');
    yield* this.say('pc', 'Mein Laufwerk muss neu definiert werden!');

    yield* this.visit(this.cig, 'Such jemanden, der sich auskennt');
    yield* this.say('hero', 'Oh, guck, da ist ein Hilfskippchen.');
    yield* this.say('cig', 'In der Geldkassette steht die Anleitung.');

    yield* this.visit(this.box, 'Hol die Anleitung aus der Geldkassette');
    this.box.sx = 1.3; this.box.sy = 0.7;
    this.game.audio.sfx('error');
    yield* this.say('box', 'Nicht schnöckern, frag Heinz, wie es geht.');

    yield* this.visit(this.heinz, 'Frag Heinz');
    yield* this.say('hero', 'Heinz, wie funktioniert das?');
    yield* this.say('heinz', 'Drück das Knöpsche A.');
    if (this.game.key('a') !== 'A') yield* this.say('heinz', `Bei dir heißt das Knöpsche: ${this.game.key('a')}.`);
    yield* this.say('heinz', 'Ich muss die Maulwurfshügel besäen und parieren lehren.');
    this.spots = this.spots.filter((s) => s.actor !== this.heinz);
    this.run(this.heinzLeaves());

    yield* this.visit(this.pc, 'Zurück zum PC: Laufwerk neu definieren');
    yield* this.repair();
    yield* this.celebrate();
    yield* this.say('pc', 'Der PC funktioniert!');
    yield* this.say('hero', 'Gucken wir mal nach Heinz im Garten.');

    this.spots.find((s) => s.actor === this.pc).idle = ['Alles definiert.', 'Schnurr.'];
    this.spots.push({ actor: this.gate, label: 'In den Garten', idle: [], n: 0 });
    yield* this.visit(this.gate, 'Ab in den Garten');
    yield* this.walk(hero, this.gate.x, 106, 60);
    hero.visible = false; this.duck.data.free = true;
    yield* this.walk(this.duck, this.gate.x, 106, 110);
    this.duck.visible = false;
    this.game.audio.sfx('quack');
    yield 0.4;
  }

  /** Gibt die Steuerung frei, bis der Spieler `actor` anspricht. */
  *visit(actor, objective) {
    this.target = actor; this.objective = objective; this.locked = false;
    // near stammt aus dem letzten Bild, passend zu canAttack: So schlägt der Druck nicht zugleich zu.
    yield () => this.near?.actor === actor && this.game.input.pressed('a');
    this.locked = true; this.target = null; this.near = null; this.objective = '';
    this.game.input.eat('a');
    this.game.audio.sfx('click');
    this.hero.flip = actor.x < this.hero.x;
    yield 0.15;
  }
  *endHint(x0) { yield () => Math.abs(this.hero.x - x0) > 45; this.walkHint = false; }
  *heinzLeaves() {
    yield* this.walk(this.heinz, 612, 108, 46);
    this.remove(this.heinz);
  }

  // ---- Minispiel ----
  *repair() {
    const d = this.drive = { hits: 0, pos: 0, dir: 1, zone: 0, wait: 0.5, spin: 0, open: 0, good: 0, bad: 0, sparks: [], done: false };
    this.placeZone();
    this.game.audio.sfx('open');
    yield () => d.done;
    yield 0.9;
    this.drive = null;
  }
  placeZone() {
    const d = this.drive, w = LEVELS[d.hits].zone, old = d.zone + w / 2;
    do d.zone = rnd(8, BAR.w - w - 8); while (Math.abs(d.zone + w / 2 - old) < 22);
  }
  stepDrive(dt) {
    const d = this.drive, { audio, input } = this.game;
    d.open = Math.min(1, d.open + dt * 5);
    d.spin += dt * (2 + d.hits * 3);
    d.good = Math.max(0, d.good - dt * 2.5); d.bad = Math.max(0, d.bad - dt * 3);
    for (const p of d.sparks) { p.vy += 220 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    d.sparks = d.sparks.filter((p) => p.life > 0);
    if (d.done) return;
    if (d.wait > 0) { d.wait -= dt; return; }
    const lv = LEVELS[d.hits];
    d.pos += d.dir * lv.v * dt;
    if (d.pos > BAR.w) { d.pos = 2 * BAR.w - d.pos; d.dir = -1; }
    if (d.pos < 0) { d.pos = -d.pos; d.dir = 1; }
    if (!input.pressed('a')) return;
    if (d.pos >= d.zone - 1.5 && d.pos <= d.zone + lv.zone + 1.5) {
      if (!d.missed) this.score(100); // Spur auf Anhieb getroffen
      d.missed = false; d.hits++; d.good = 1; d.wait = 0.45;
      audio.sfx('repair'); this.game.shake(1);
      this.spray(16, [PAL[7], '#ffffff', PAL[5]]);
      if (d.hits === LEVELS.length) { d.done = true; audio.sfx('charge'); this.spray(40, CONFETTI); } else this.placeZone();
    } else {
      this.stats.misses++; d.missed = true; d.bad = 1; d.wait = 0.35;
      audio.sfx('error'); this.game.shake(2);
      this.spray(9, [PAL[2], PAL[4], PAL[5]]);
    }
  }
  spray(n, colors) {
    const d = this.drive;
    for (let i = 0; i < n; i++) d.sparks.push({ x: BAR.x + d.pos, y: BAR.y + 4, vx: rnd(-70, 70), vy: rnd(-120, -30), life: rnd(0.3, 0.8), c: pick(colors) });
  }
  drawDrive(g) {
    const d = this.drive, lv = LEVELS[Math.min(d.hits, LEVELS.length - 1)];
    g.fillStyle = `rgba(29,20,40,${0.55 * d.open})`; g.fillRect(0, 0, W, H);
    g.save();
    g.translate(0, Math.round((1 - d.open) ** 2 * 130));
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // Gehäuse
    box(41, 14, 174, 110, INK); box(40, 15, 176, 108, INK);
    box(42, 16, 172, 106, '#a99fc0'); box(42, 16, 172, 2, '#e6def2'); box(42, 16, 2, 106, '#d2c8e2'); box(42, 119, 172, 3, '#7d7298'); box(211, 18, 3, 104, '#8b80a6');
    for (const [x, y] of [[46, 20], [205, 20], [46, 113], [205, 113]]) { box(x, y, 5, 5, INK); box(x + 1, y + 1, 3, 3, '#e6def2'); box(x + 1, y + 2, 3, 1, '#7d7298'); }
    // Sichtfenster mit Platte und Lesearm
    box(55, 32, 82, 50, INK); box(56, 33, 80, 48, '#33264a'); box(56, 33, 80, 2, '#241a36');
    const turn = Math.floor(d.spin * 6) % 12;
    g.drawImage(disc(turn, d.hits), 64, 37);
    const reach = d.done ? 18 : 5 + 14 * Math.abs(1 - d.pos / (BAR.w / 2)), ax = 84 + reach, ay = 57;
    for (const [w, c] of [[4, INK], [2, '#f4f0fa']]) for (let k = 0; k <= 22; k++) {
      const t = k / 22;
      box(Math.round(122 + (ax - 122) * t) - w / 2, Math.round(74 + (ay - 74) * t) - w / 2, w, w, c);
    }
    box(118, 70, 9, 9, INK); box(119, 71, 7, 7, '#8b80a6'); box(121, 73, 3, 3, PAL[5]);
    box(Math.round(ax) - 3, ay - 3, 6, 5, INK); box(Math.round(ax) - 2, ay - 2, 4, 3, d.bad > 0 ? PAL[2] : d.good > 0 ? PAL[7] : PAL[4]);
    // Vier Lämpchen
    box(145, 32, 56, 50, INK); box(146, 33, 54, 48, '#241a36');
    for (let i = 0; i < 4; i++) {
      const x = 152 + i * 11, on = i < d.hits, next = i === d.hits && Math.floor(this.t * 4) % 2;
      box(x, 63, 9, 10, INK); box(x + 1, 64, 7, 8, on ? '#3fa34a' : next ? '#6b5a2a' : '#3f3354');
      if (on) { box(x + 2, 65, 5, 5, PAL[7]); box(x + 3, 66, 2, 2, '#ffffff'); }
    }
    // Leiste
    const jolt = d.bad > 0 ? Math.round(Math.sin(d.bad * 40) * 2) : 0, bx = BAR.x + jolt, { y, w, h } = BAR;
    box(bx - 2, y - 1, w + 4, h + 2, INK); box(bx - 1, y - 2, w + 2, h + 4, INK);
    box(bx, y, w, h, d.bad > 0.4 ? '#7a2440' : '#4b3a66'); box(bx, y, w, 2, '#33264a');
    for (let i = 8; i < w; i += 8) box(bx + i, y + h - 3, 1, 3, '#7d6a9c');
    if (!d.done) {
      const zx = bx + Math.round(d.zone);
      box(zx, y, lv.zone, h, '#3fa34a'); box(zx, y, lv.zone, 3, '#a5ea6a'); box(zx, y, 1, h, '#d8ffb0'); box(zx + lv.zone - 1, y, 1, h, '#d8ffb0');
    } else box(bx, y, w, h, Math.floor(this.t * 10) % 2 ? '#a5ea6a' : PAL[7]);
    const mx = bx + Math.round(d.pos);
    if (!d.done) { box(mx - 2, y - 4, 5, h + 8, INK); box(mx - 1, y - 3, 3, h + 6, '#ffffff'); box(mx, y - 3, 1, h + 6, d.bad > 0 ? PAL[2] : PAL[5]); }
    for (const p of d.sparks) box(Math.round(p.x), Math.round(p.y), 2, 2, p.c);
    g.restore();
  }
  textDrive() {
    const d = this.drive, g = this.game;
    if (d.open < 1) return;
    g.text('Laufwerk neu definieren', W / 2, 25, { size: 9 });
    g.text(d.done ? 'FERTIG' : `Spur ${d.hits + 1}/4`, 173, 45, { size: 9.5, color: d.done || d.good > 0 ? '#a5ea6a' : d.bad > 0 ? '#ff7b86' : '#ffd91f', outline: null });
    g.text(d.done ? 'Laufwerk ist definiert!' : `${g.key('a')} drücken, wenn es grün ist`, W / 2, 113, { size: 7.5, color: '#fff6ea' });
  }

  // ---- Feiern ----
  *celebrate() {
    const { pc, hero, duck, game } = this;
    this.broken = false;
    pc.img = IMG.pc; pc.sx = 1.5; pc.sy = 0.6; pc.flash = 0.4;
    CAST.pc[1] = IMG.pc;
    hero.flip = pc.x < hero.x;
    game.audio.sfx('win'); game.shake(3);
    this.banner('PC repariert!', 'Laufwerk: neu definiert', 2);
    game.burst(pc.x, pc.y - 16, 40, CONFETTI, { speed: 110, life: 1 });
    this.confettiT = 1.8;
    const t0 = this.t;
    yield () => {
      const t = this.t - t0;
      hero.z = Math.abs(Math.sin(t * 7)) * 8; duck.z = Math.abs(Math.sin(t * 7 + 1)) * 6;
      return t > 1.9;
    };
    hero.z = 0; duck.z = 0;
  }
  zap(n) {
    const { pc, game } = this;
    game.burst(pc.x + rnd(-5, 5), pc.y - 20, n, [PAL[5], '#ffffff', PAL[4]], { speed: 55, life: 0.45, size: 1 });
    pc.sx = 1.12; pc.sy = 0.9; pc.flash = 0.08;
  }

  tick(dt) {
    const { hero, game } = this;
    // Umgebung
    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = 0.16;
      game.puff(this.cig.x + rnd(-2, 2), this.cig.y - 21, pick(['#ffffff', '#e8e4f0', '#c9c2d8']));
      if (this.broken && Math.random() < 0.5) game.puff(this.pc.x + rnd(-5, 5), this.pc.y - 24, pick(['#5c5470', '#8b86a6']));
    }
    if (this.broken && (this.sparkT -= dt) <= 0) { this.sparkT = rnd(0.7, 1.9); this.zap(5); }
    if (this.confettiT > 0) {
      const before = Math.floor(this.confettiT * 8);
      this.confettiT -= dt;
      if (Math.floor(this.confettiT * 8) !== before) game.burst(this.cam + rnd(20, W - 20), rnd(10, 60), 4, CONFETTI, { speed: 30, g: 60, life: 1.3 });
    }
    for (const f of this.flies) f.a += dt;
    if (this.drive) this.stepDrive(dt);

    // Was ist in Reichweite?
    this.near = null;
    if (this.locked) return;
    let best = 22;
    for (const s of this.spots) {
      const d = s.actor === this.gate ? Math.hypot(hero.x - this.gate.x, hero.y - 110) - 6 : dist(hero, s.actor);
      if (d < best) { best = d; this.near = s; }
    }
    hero.canAttack = !this.near;
    if (this.near && this.near.actor !== this.target && game.input.pressed('a') && !this.near.actor.bubble) {
      const s = this.near;
      if (s.idle.length) s.actor.shout(s.idle[s.n++ % s.idle.length], 1.8);
      game.audio.sfx('select');
    }
  }

  paint(g) {
    g.drawImage(meadow, 0, TOP);
    for (const f of this.flies) { // Schmetterlinge
      const x = Math.round(f.x + Math.sin(f.a * 0.5) * 34 + Math.sin(f.a * 1.7) * 7), y = Math.round(f.y - 10 + Math.sin(f.a * 1.3) * 7), open = Math.floor(f.a * 9) % 2;
      g.fillStyle = INK; g.fillRect(x, y, 1, 3);
      g.fillStyle = f.c;
      if (open) { g.fillRect(x - 2, y - 1, 2, 3); g.fillRect(x + 1, y - 1, 2, 3); } else { g.fillRect(x - 1, y - 1, 1, 3); g.fillRect(x + 1, y - 1, 1, 3); }
    }
  }
  paintOver(g) {
    if (this.drive) { this.drawDrive(g); return; }
    const a = this.target;
    if (!a || this.locked || this.near?.actor === a) return;
    const x = a.x - this.cam, nudge = Math.round(Math.abs(Math.sin(this.t * 5)) * 4);
    if (x < 8) blit(g, IMG.arrow, 12 + nudge, 86, { rot: -Math.PI / 2 });
    else if (x > W - 8) blit(g, IMG.arrow, W - 12 - nudge, 86, { rot: Math.PI / 2 });
    else blit(g, IMG.arrow, x, this.topOf(a) - 2 - nudge, { rot: Math.PI });
  }
  topOf(a) { return a.y - a.z - a.img.height; }

  overlay() {
    if (this.drive) { this.textDrive(); return; }
    const g = this.game;
    if (g.dialog.active || this.locked) return;
    if (this.walkHint) g.text(`Laufen: ${g.key('move')}`, this.hero.x - this.cam, this.hero.y - 48, { size: 9, color: '#fff6ea' });
    const s = this.near;
    if (!s || s.actor.bubble) return;
    let label = s.label;
    if (s.actor === this.gate && this.stats.coins < this.stats.coinsMax) label += ` (Münzen: ${this.stats.coins}/${this.stats.coinsMax})`;
    const cy = Math.max(30, this.topOf(s.actor) - 9), half = g.textWidth(label, 8) / 2 + 4;
    const cx = clamp(s.actor.x - this.cam, half, W - half);
    g.text(label, cx, cy - 13, { size: 8 });
    this.keycap(g.key('a'), cx, cy + Math.round(Math.sin(this.t * 6)));
  }
  /** Taste als kleines Bild, in voller Auflösung. */
  keycap(name, x, y) {
    const { d, k } = this.game, w = Math.max(13, this.game.textWidth(name, 7.5) + 8), l = x - w / 2;
    const box = (bx, by, bw, bh, c) => { d.fillStyle = c; d.fillRect(bx * k, by * k, bw * k, bh * k); };
    box(l - 1, y - 6, w + 2, 13, INK); box(l, y - 7, w, 15, INK);
    box(l, y - 6, w, 13, '#c9b8d4'); box(l, y - 6, w, 10.5, '#fff6ea');
    this.game.text(name, x, y - 0.6, { size: 7.5, color: INK, outline: null });
  }

  result() {
    const { coins, coinsMax, misses } = this.stats;
    return [
      { text: 'PC repariert', ok: true },
      { text: `Alle ${coinsMax} Münzen gesammelt`, ok: coins >= coinsMax },
      { text: 'Laufwerk ohne Fehlgriff definiert', ok: misses === 0 },
    ];
  }
}
