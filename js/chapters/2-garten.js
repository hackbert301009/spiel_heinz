// Kapitel 2: Heinz im Garten. Maulwürfe werfen mit Erde, der Held pariert sie zurück.
import { Actor, Chapter, clamp, dist, lerp, pick, rnd } from '../engine.js';
import { H, IMG, INK, PAL, W, blit, makeCanvas, paint, shadow } from '../art.js';

const GOAL = 12;
const TOP = 80;
const HILLS = [[104, 104], [194, 105], [18, 114], [236, 113], [62, 133], [214, 134]];
const PETALS = ['#ff93c4', '#ffffff', '#ffd91f', '#ffc4de'];
const CHEER = ['Parieren!', 'Schwert hoch!', 'Schön locker!', 'Ja, so geht das!', 'Sauber!'];
const CHEER_BOY = ['Boah!', 'Noch mal!', 'Der saß!', 'Stark!'];
const OUCH = ['Du musst parieren!', 'Nich gucken, parieren!', 'Das war Erde.'];

const EARTH = { a: '#5b3230', b: '#7d4a3a', c: '#a2644a', d: '#cf9468', g: '#3f9e53', h: '#83d65a' };
const HOLE = paint([
  '.........ffffffffff.........',
  '.......ffaaaaaaaaaaff.......',
  '......fbffffffffffffbf......',
  '.....fbffffffffffffffbf.....',
  '.....fbffffffffffffffbf.....',
  '......ffffffffffffffff......',
], EARTH);
const MOUND = paint([
  '.....ff..............ff.....',
  '....fddff..........ffddf....',
  '...fdccddfff....fffddccdf...',
  '..fdcbbccdddffffdddccbbcdf..',
  '..fcbbbbccccddddccccbbbbcf..',
  '.fccbabbbbbccccccbbbbabbbcf.',
  '.fcbbbbbbabbbbbbbbbabbbbbbf.',
  'fcbbbabbbbbbbabbbbbbbbabbbbf',
  'fbabbbbbbabbbbbbabbbbbbbbabf',
  'fgbbhabbbbbbabbbbbbabbgbbbhf',
  'gghgghbabbabbbhabbabbghggghg',
  '.gg.ggfffffffghfffffggg.gg..',
], EARTH);
const flower = (c, m) => paint(['.c.c.', 'ccccc', '.cmc.', 'ccccc', '.c.c.'], { c, m });
const FLOWERS = [flower('#ff93c4', '#ffd91f'), flower('#ffffff', '#ffd91f'), flower('#ffd91f', '#ff8135'), flower('#f0313a', '#ffe98a'), flower('#c58cff', '#ffffff')];
const BLOOMS = [ // je Stufe: [x, Fuß über der Unterkante, Stiellänge, Blume]
  [[-11, 3, 6, 0], [10, 3, 7, 1], [-4, 1, 4, 2], [5, 1, 3, 4]],
  [[-8, 5, 9, 3], [13, 2, 5, 2], [-14, 1, 4, 1], [0, 0, 2, 0], [8, 5, 11, 3]],
];

/** Maulwurfshügel samt Bewohner. (x, y) ist die Unterkante des Hügels. */
class Hill extends Actor {
  constructor(x, y) {
    super(IMG.mole, x, y, { bob: false, z: 10 }); // z nur für die Höhe der Sprechblase
    this.out = 0; this.goal = 0;          // wie weit der Maulwurf herausschaut
    this.level = 0; this.grow = [0, 0];   // Blütenstufen
    this.busy = false; this.warn = 0; this.dizzy = 0; this.shot = null; this.task = null;
  }
  get up() { return this.out > 0.6; }
  update(dt) {
    super.update(dt);
    this.out = clamp(this.out + Math.sign(this.goal - this.out) * Math.min(Math.abs(this.goal - this.out), dt * 5), 0, 1);
    this.warn = Math.max(0, this.warn - dt);
    this.dizzy = Math.max(0, this.dizzy - dt);
    for (let i = 0; i < 2; i++) if (this.level > i) this.grow[i] = Math.min(1, this.grow[i] + dt * 1.8);
  }
  draw(g) {
    const x = Math.round(this.x), y = Math.round(this.y);
    shadow(g, x, y, 30);
    blit(g, HOLE, x, y - 7);
    if (this.out > 0) {
      const wob = this.warn > 0 ? Math.round(Math.sin(this.warn * 55)) : this.dizzy > 0 ? Math.round(Math.sin(this.dizzy * 9) * 2) : 0;
      const over = Math.sin(Math.min(1, this.out) * Math.PI) * 3; // kleiner Überschwung beim Auftauchen
      g.save();
      g.beginPath(); g.rect(x - 16, y - 50, 32, 42); g.clip();
      blit(g, IMG.mole, x + wob, y - 6 + Math.round((1 - this.out) * 14 - over), { sx: this.sx, sy: this.sy, rot: this.dizzy > 0 ? Math.sin(this.dizzy * 9) * 0.14 : 0, tint: this.flash > 0 && Math.floor(this.flash * 30) % 2 ? '#ffffff' : null });
      g.restore();
    }
    blit(g, MOUND, x, y + 1);
    for (let i = 0; i < 2; i++) for (const [dx, foot, len, kind] of BLOOMS[i]) {
      const t = this.grow[i];
      if (!t) continue;
      const h = Math.round(len * t), sway = Math.round(Math.sin(this.phase * 0.8 + dx) * 0.6);
      g.fillStyle = '#2b7a3c'; g.fillRect(x + dx, y - foot - h, 1, h + 1);
      if (h > 2) { g.fillStyle = '#78dc52'; g.fillRect(x + dx + 1, y - foot - 2, 2, 1); }
      const s = t < 0.6 ? 0.4 : t < 0.85 ? 1.25 : 1;
      blit(g, FLOWERS[kind], x + dx + sway, y - foot - h + 3, { sx: s, sy: s });
    }
    if (this.dizzy > 0) for (let k = 0; k < 4; k++) { // Sternchen
      const a = this.dizzy * 6 + (k * Math.PI) / 2, sx = Math.round(x + Math.cos(a) * 11), sy = Math.round(y - 21 + Math.sin(a) * 3);
      g.fillStyle = INK; g.fillRect(sx - 2, sy - 1, 5, 3); g.fillRect(sx - 1, sy - 2, 3, 5);
      g.fillStyle = k % 2 ? '#ffffff' : PAL[5]; g.fillRect(sx - 1, sy, 3, 1); g.fillRect(sx, sy - 1, 1, 3);
    }
  }
}

// Lattenzaun, Beet und Blumen: einmal gemalt.
let garden = null;
function buildGarden() {
  const [c, g] = makeCanvas(W, H - TOP);
  const box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y - TOP), w, h); };
  let seed = 97;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  box(0, 85, W, 2, INK); box(0, 90, W, 2, INK);
  box(0, 85, W, 1, '#d9cfe6'); box(0, 90, W, 1, '#d9cfe6');
  for (let x = 1; x < W; x += 9) {
    box(x, 82, 6, 13, INK); box(x + 1, 81, 4, 1, INK);
    box(x + 1, 83, 4, 11, '#fff6ea'); box(x + 2, 82, 2, 1, '#fff6ea'); box(x + 4, 83, 1, 11, '#d9cfe6');
  }
  box(0, 136, W, 8, '#62bd48'); // der Boden der Welt reicht nicht ganz bis unten
  for (let i = 0; i < 14; i++) box(r() * W, 136 + r() * 7, 3, 1, r() < 0.5 ? '#4fa63d' : '#83d65a');
  for (let i = 0; i < 120; i++) { const x = r() * W; box(x, 93 + r() * 2, 1, 3, r() < 0.5 ? '#3f9e53' : '#83d65a'); }
  for (let i = 0; i < 30; i++) { // plattgetretene Stellen in der Mitte
    const a = r() * 6.3, q = Math.sqrt(r()), x = 146 + Math.cos(a) * 60 * q, y = 121 + Math.sin(a) * 11 * q;
    box(x, y, 3 + r() * 6, 1, r() < 0.5 ? '#58b042' : '#74cc52');
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = 97 + r() * 42, col = PETALS[Math.floor(r() * 4)];
    box(x, y, 1, 3, '#2b8a3c'); box(x - 1, y - 1, 3, 1, col); box(x, y - 2, 1, 3, col);
  }
  return c;
}

export default class Garten extends Chapter {
  constructor(...args) {
    super(...args);
    this.world = 'garden';
    this.taught = [0, 0, 3, 7][this.checkpoint]; // Neuversuch ab der letzten Welle
    this.hills = [];
    this.arrivals = [];   // geplante Einschläge, damit nie zwei zugleich kommen
    this.teaching = false; // erster Maulwurf mit Hilfestellung
    this.heartAt = 0;
    this.cheer = { heinz: 0, boy: 0 };
    this.lastSwing = 0;
    this.petals = 0; this.shoutAt = 6;
  }

  setup() {
    this.game.audio.music('garten');
    garden ??= buildGarden();
    this.hills = HILLS.map(([x, y]) => this.add(new Hill(x, y)));
    const retry = this.checkpoint > 0;
    this.heinz = this.add(new Actor(IMG.heinzHand, retry ? 52 : 152, retry ? 98 : 118, { speed: 60 }));
    this.boy = this.add(new Actor(IMG.boy, retry ? 71 : 180, retry ? 98 : 119, { speed: 60, flip: true }));
    this.addHero(retry ? 146 : -12, 121).whiff = 0.28;
  }

  *script() {
    this.locked = true;
    if (this.checkpoint > 0) yield 0.6; else yield* this.intro();
    this.game.checkpoint = Math.max(1, this.checkpoint); // bei einem Neuversuch geht es direkt in den Garten
    yield* this.lesson();
    yield* this.outro();
  }

  *intro() {
    const { heinz, boy, hero } = this;
    this.run(this.walk(hero, 112, 121, 62));
    this.run(this.hopFor(boy, 2.4));
    yield 0.9;
    heinz.shout('Hopp! Und parieren!', 1.5);
    yield () => hero.x >= 112;
    hero.flip = false; heinz.flip = false;
    yield* this.say('heinz', 'Du musst parieren, du musst parieren!');
    heinz.flip = true;
    yield* this.say('hero', 'Was machst du da?');
    yield* this.say('heinz', 'Der Junge muss parieren. Die Maulwürfe werfen mit Erde.');
    yield* this.say('heinz', 'Hat der Klumpen einen goldenen Rand, kannst du ihn zurückhauen.');
    yield* this.say('heinz', `Kurz bevor er dich trifft: ${this.game.key('a')} drücken. Mach mal vor!`);
    this.run(this.walk(heinz, 52, 98, 75));
    this.run(this.walk(boy, 71, 98, 75));
    yield* this.walk(hero, 146, 121, 62);
    yield () => heinz.x <= 52 && boy.x <= 71;
    heinz.flip = false; boy.flip = false;
  }

  *lesson() {
    this.locked = false; this.fighting = true;
    this.banner('Pariere!', this.taught ? `Noch ${GOAL - this.taught} Maulwürfe` : 'Zwölf Maulwürfe wollen was lernen', 2);
    this.showGoal();
    this.shoutAt = this.t + 8;
    yield 1.2;
    let wave = this.taught < 3 ? 1 : this.taught < 7 ? 2 : 3;
    this.teaching = this.taught === 0;
    while (this.taught < GOAL) {
      const want = this.taught < 3 ? 1 : this.taught < 7 ? 2 : 3;
      if (want > wave) { wave = want; this.heinz.bubble = this.boy.bubble = null; this.banner(want === 2 ? 'Zwei auf einmal!' : 'Drei auf einmal!', '', 1.5); yield 0.9; }
      const up = this.hills.filter((h) => h.busy && !h.dizzy && h.goal).length;
      if (up < Math.min(want, GOAL - this.taught)) this.wake();
      yield 0.5;
    }
  }
  // Stellschrauben, die der Bonusmodus überschreibt
  get pace() { return this.taught; }
  get gap() { return 0.6; }           // Mindestabstand zweier Einschläge
  get heartLimit() { return this.heartAt ? 2 : 3; }
  showGoal() { this.objective = `Maulwürfe: ${this.taught}/${GOAL}`; }

  /** Weckt einen Maulwurf, möglichst weit weg und dort, wo noch wenig blüht. */
  wake() {
    const free = this.hills.filter((h) => !h.busy && dist(h, this.hero) > (this.teaching ? 62 : 45));
    if (!free.length) return;
    const low = Math.min(...free.map((h) => h.level));
    const h = pick(free.filter((q) => q.level === low));
    h.busy = true;
    h.task = this.run(this.moleLife(h));
  }
  *moleLife(h) {
    const { game } = this;
    this.dirt(h, 9);
    game.audio.sfx('pop');
    h.goal = 1; h.sx = 0.75; h.sy = 1.3;
    yield 0.5;
    for (let n = this.teaching ? 5 : 2; n > 0; n--) {
      yield rnd(0.1, 0.5);
      const speed = this.teaching ? 58 : (72 + this.pace * 5) * rnd(0.92, 1.08);
      const tell = this.teaching ? 1 : 0.78 - this.pace * 0.02;
      let due = 0;
      yield () => {
        due = this.t + tell + Math.max(0, dist(h, this.hero) - 20) / speed;
        return this.arrivals.every((a) => Math.abs(a - due) > this.gap);
      };
      this.arrivals.push(due);
      h.warn = tell;
      yield tell;
      if (dist(h, this.hero) < 34) { h.shout('Zu nah, ey!', 1.2); break; }
      this.throwClod(h, speed);
      yield () => h.shot.dead;
      h.shot = null;
      if (h.dizzy > 0) {
        yield 1.7;
        h.dizzy = 0;
        break;
      }
      yield 0.5;
    }
    yield* this.duckDown(h);
  }
  *duckDown(h) {
    h.goal = 0; h.warn = 0;
    this.dirt(h, 4);
    yield 0.9;
    h.busy = false; h.task = null;
  }
  throwClod(h, speed) {
    this.game.audio.sfx('throw');
    h.sx = 1.3; h.sy = 0.7;
    this.dirt(h, 5);
    h.shot = this.aim(h.x, h.y - 15, speed, { src: h, spin: rnd(5, 9) * pick([-1, 1]), onHit: () => this.teach(h), data: { speed } });
  }
  dirt(h, n) { this.game.burst(h.x, h.y - 9, n, ['#7d4a3a', '#a2644a', '#5b3230'], { speed: 55 }); }

  teach(h) {
    const { game } = this;
    this.taught++; this.teaching = false;
    if (this.taught === 3) game.checkpoint = 2;
    if (this.taught === 7) game.checkpoint = 3;
    h.dizzy = 1.7; h.flash = 0.25; h.sx = 1.45; h.sy = 0.6; h.level = Math.min(2, h.level + 1);
    this.score(100, h.x, h.y - 28, 'Belehrt!', '#a5ea6a');
    game.audio.sfx('brick'); game.shake(2); game.freeze(0.05);
    game.burst(h.x, h.y - 12, 10, ['#7d4a3a', '#a2644a', '#ffffff'], { speed: 80 });
    game.burst(h.x, h.y - 12, 16, PETALS, { speed: 60, g: 50, life: 1 });
    this.showGoal();
    this.applaud(this.taught % 3 === 0);
  }
  applaud(loud) {
    this.cheer.boy = 0.9;
    if (loud) { this.cheer.heinz = 0.9; this.say1(this.heinz, pick(CHEER)); } else if (Math.random() < 0.6) this.say1(this.boy, pick(CHEER_BOY));
  }
  /** Zuruf, aber nie zwei Blasen übereinander. */
  say1(who, text) {
    if (this.heinz.bubble || this.boy.bubble || this.game.banner) return;
    who.shout(text, 1.5); this.shoutAt = this.t + rnd(5, 8);
  }
  hurt(n) {
    const { hero, game } = this;
    if (this.teaching && !this.locked && hero.inv <= 0) { // beim Üben tut es noch nicht weh
      hero.inv = 0.8; hero.sx = 1.3; hero.sy = 0.75;
      game.audio.sfx('hurt'); game.shake(2);
      game.burst(hero.x, hero.y - 8, 14, ['#7d4a3a', '#a2644a', '#5b3230']);
      this.heinz.bubble = this.boy.bubble = null; this.say1(this.heinz, 'Macht nix. Noch mal!');
      return false;
    }
    const hit = super.hurt(n);
    if (hit) { this.heinz.bubble = this.boy.bubble = null; this.say1(this.heinz, pick(OUCH)); }
    return hit;
  }

  tick(dt) {
    const { hero, game } = this;
    this.arrivals = this.arrivals.filter((a) => a > this.t - 0.6);
    for (const k of ['heinz', 'boy']) if (this.cheer[k] > 0) {
      this.cheer[k] = Math.max(0, this.cheer[k] - dt);
      this[k].z = Math.abs(Math.sin(this.cheer[k] * 10.5)) * 5;
    }
    if (this.petals > 0) {
      const n = Math.floor(this.petals * 22);
      this.petals -= dt;
      for (let i = Math.floor(this.petals * 22); i < n; i++) game.particles.push({ x: rnd(-10, W), y: rnd(-6, 30), vx: rnd(4, 26), vy: rnd(14, 34), g: 4, life: rnd(1.5, 3.2), c: pick(PETALS), size: 2 });
    }
    if (this.locked) return;

    for (const h of this.hills) { // Hügel sind im Weg
      const dx = hero.x - h.x, dy = (hero.y - h.y + 3) * 1.7, d = Math.hypot(dx, dy);
      if (d < 17) {
        const k = 17 / (d || 1);
        hero.x = clamp(h.x + (d ? dx : 1) * k, this.area.x0, this.area.x1);
        hero.y = clamp(h.y - 3 + (dy * k) / 1.7, this.area.y0, this.area.y1);
      }
    }
    if (hero.swingId !== this.lastSwing && hero.swing >= 0) { this.lastSwing = hero.swingId; this.poke(); }

    if (this.teaching) for (const s of this.shots) if (!s.back) { // Zeitlupe für den allerersten Klumpen
      const v = Math.hypot(s.vx, s.vy), near = Math.hypot(hero.x - s.x, hero.y - 8 - s.y) < 27, k = (s.data.speed * (near ? 0.35 : 1)) / v;
      s.vx *= k; s.vy *= k;
    }
    if (hero.hp <= this.heartLimit && this.t > this.heartAt && !this.pickups.length) {
      this.heartAt = this.t + 14;
      const [x, y] = pick([[116, 124], [176, 124], [146, 116], [92, 118]].filter(([px, py]) => Math.hypot(px - hero.x, py - hero.y) > 24));
      this.drop('heart', x, y);
      game.burst(x, y - 6, 8, [PAL[3], '#ffffff']);
      game.float('Ein Herz!', x, y - 16, '#ff93c4');
    }
    if (this.t > this.shoutAt) { this.shoutAt = this.t + rnd(5, 8); this.say1(this.heinz, pick(CHEER)); this.cheer.heinz = 0.6; }
  }
  /** Wer Maulwürfe haut statt zu parieren, verscheucht sie nur. */
  poke() {
    if (this.shots.some((s) => !s.back && dist(s, this.hero) < 50)) return;
    for (const h of this.hills) if (h.busy && h.up && h.goal && !h.shot && !h.dizzy && dist(h, this.hero) < 30) {
      this.stop(h.task);
      h.task = this.run(this.duckDown(h));
      this.game.audio.sfx('pop');
      this.say1(this.heinz, 'Nich hauen! Parieren!');
    }
  }
  *hopFor(actor, secs) {
    const t0 = this.t;
    yield () => { const t = this.t - t0; actor.z = t < secs ? Math.abs(Math.sin(t * 8)) * 4 : 0; return t >= secs; };
  }

  *outro() {
    const { heinz, boy, hero, game } = this;
    this.locked = true; this.objective = '';
    this.shots = []; this.pickups = [];
    this.teaching = false;
    for (const h of this.hills) { this.stop(h.task); h.warn = 0; h.shot = null; }
    yield 1.5;
    this.fighting = false;
    this.banner('Alle belehrt!', 'Der Garten blüht', 2.4);
    game.audio.sfx('win');
    this.petals = 3;
    for (const h of this.hills) { // alle winken noch mal
      h.dizzy = 0; h.goal = 1; h.level = 2; h.sy = 1.3;
      this.dirt(h, 5); game.burst(h.x, h.y - 12, 8, PETALS, { g: 50, life: 1 });
      game.audio.sfx('pop');
      this.run(this.hopFor(heinz, 0.8));
      yield 0.14;
    }
    yield 1.8;
    for (const h of this.hills) h.goal = 0;
    heinz.bubble = boy.bubble = null; this.cheer.heinz = this.cheer.boy = 0; heinz.z = boy.z = 0;

    this.duck.data.free = true;
    this.run(this.walk(this.duck, 96, 123, 70));
    this.run(this.walk(hero, 116, 122, 62));
    this.run(this.walk(heinz, 160, 119, 62));
    yield* this.walk(boy, 184, 121, 72);
    yield () => heinz.x >= 160 && hero.x === 116;
    hero.flip = false; heinz.flip = false; boy.flip = true;
    const gaby = this.gaby = this.add(new Actor(IMG.gaby, W + 14, 119, { speed: 82 }));
    yield* this.walk(gaby, 206, 119);
    gaby.flip = true;
    game.audio.sfx('drum'); game.shake(2);
    yield* this.say('gaby', 'Hau ab!');
    yield* this.say('boy', 'Ja, verfaxx dich!');
    heinz.flip = true;
    yield* this.say('heinz', 'Ei, is ja gut.');
    this.run(this.walk(heinz, 100, 119, 55));
    yield () => heinz.x <= 101;
    yield* this.walk(heinz, -16, 119, 60);
    heinz.visible = false;
    hero.flip = false;
    this.petals = 4;
    yield* this.say('hero', 'Endlich ist der weg!');
    yield* this.say('hero', 'Lasst uns nach Ransbach.');
    this.duck.data.free = false;
    this.duck.shout('Quak!', 1.4); game.audio.sfx('quack');
    this.run(this.walk(gaby, W + 30, 119, 84));
    this.run(this.walk(boy, W + 30, 121, 80));
    yield* this.walk(hero, W + 24, 121, 92);
    yield 0.5;
  }

  paint(g) {
    g.drawImage(garden, 0, TOP);
    if (!this.teaching || this.locked) return;
    const s = this.shots.find((q) => !q.back), { x, y } = this.hero; // Trefferkreis für den ersten Klumpen
    if (!s) return;
    const near = Math.hypot(x - s.x, y - 8 - s.y) < 27;
    g.fillStyle = near ? '#ffffff' : '#ffe98a';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + this.t, size = near ? 2 : 1;
      g.fillRect(Math.round(x + Math.cos(a) * 24), Math.round(y - 8 + Math.sin(a) * 24), size, size);
    }
  }
  overlay() {
    const g = this.game;
    if (g.dialog.active || this.locked) return;
    for (const h of this.hills) if (h.warn > 0 && !h.bubble) g.text('!', h.x, h.y - 28 + Math.sin(this.t * 22), { size: lerp(15, 11, Math.min(1, h.warn)), color: h.warn < 0.3 ? '#ff5a62' : '#ffd91f' });
    if (!this.teaching) return;
    const s = this.shots.find((q) => !q.back);
    if (!s) return;
    const near = Math.hypot(this.hero.x - s.x, this.hero.y - 8 - s.y) < 27;
    g.text(near ? `Jetzt ${g.key('a')}!` : 'Warten …', clamp(this.hero.x, 40, W - 40), this.hero.y - 40, { size: near ? 11 : 8.5, color: near ? '#ffd91f' : '#fff6ea' });
  }

  result() {
    const { perfect, hits } = this.stats, need = [6, 6, 5, 3][this.checkpoint];
    return [
      { text: 'Zwölf Maulwürfe belehrt', ok: true },
      { text: `Mindestens ${need}-mal perfekt pariert`, ok: perfect >= need },
      { text: 'Höchstens einmal getroffen', ok: hits <= 1 },
    ];
  }
}
