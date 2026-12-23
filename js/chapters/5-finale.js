// Kapitel 5: Das Finale. Erst fällt die Mauer, dann Goldständer, Heinz und beide zusammen.
// Checkpoints: 0 = Anfang, 1 = Goldständer, 2 = Heinz, 3 = beide.
import { W, H, IMG, INK, PAL, blit, shadow, makeCanvas } from '../art.js';
import { Actor, Chapter, clamp, lerp, rnd, pick } from '../engine.js';

const HOME = { x: 60, y: 112 };                          // Startplatz des Helden je Runde
const BOX = { x0: 18, x1: 238, y0: 90, y1: 134 };        // hier bewegen sich die Gegner
const SEATS = { a: [218, 83], b: [240, 82] };            // Zuschauerplätze am Rand
const REST = 2.1, BOSS_INV = 1.4;                          // Müdigkeit, Schutz nach einem Treffer
const PERFECT = [10, 10, 8, 5];                          // Ziel "perfekte Paraden" je Checkpoint (weniger Runden, weniger Paraden)
const WALL_HITS = 10;
const RED = '#ff4a3d', GOLD = '#ffd91f', CYAN = '#87f2ff', EARTH = '#ff9a5a';

// ---------- Kleine Zeichenhilfen ----------
const glows = new Map();
/** Weicher Pixel-Schein als vorberechnetes Bild. */
function glow(g, x, y, r, color, alpha = 1) {
  r = Math.max(2, Math.round(r));
  const id = color + r;
  let c = glows.get(id);
  if (!c) {
    let q;
    [c, q] = makeCanvas(r * 2, r * 2);
    q.fillStyle = color; q.globalAlpha = 0.16;
    for (const f of [1, 0.75, 0.5]) for (let v = -r; v < r; v++) {
      const rr = r * f, s = Math.round(Math.sqrt(Math.max(0, rr * rr - (v + 0.5) ** 2)));
      if (s) q.fillRect(r - s, r + v, s * 2, 1);
    }
    glows.set(id, c);
  }
  g.globalAlpha = clamp(alpha, 0, 1);
  g.drawImage(c, Math.round(x) - r, Math.round(y) - r);
  g.globalAlpha = 1;
}
/** Gepunktete Ellipse auf dem Boden. */
function ring(g, x, y, r, color, turn = 0, n = 0) {
  g.fillStyle = color;
  const m = n || Math.max(10, Math.round(r * 4));
  for (let i = 0; i < m; i++) {
    const a = turn + (i / m) * Math.PI * 2;
    g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.55), 1, 1);
  }
}
const STAR = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]];
function star(g, x, y, color) {
  g.fillStyle = INK; g.fillRect(Math.round(x) - 1, Math.round(y), 5, 3); g.fillRect(Math.round(x), Math.round(y) - 1, 3, 5);
  g.fillStyle = color;
  for (const [a, b] of STAR) g.fillRect(Math.round(x) + a, Math.round(y) + b, 1, 1);
}

// ---------- Die Mauer ----------
const BRICKS = ['#91463d', '#9d4f43', '#863f38', '#a55a49'];
function drawBrick(g, x, y, w, h, c) {
  g.fillStyle = c; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,205,165,.34)'; g.fillRect(x, y, w, 1);
  g.fillStyle = 'rgba(29,20,40,.32)'; g.fillRect(x, y + h - 1, w, 1); g.fillRect(x + w - 1, y, 1, h);
}
const BRICK = (() => { // Wurfstein
  const [c, g] = makeCanvas(11, 8);
  g.fillStyle = INK; g.fillRect(0, 0, 11, 8);
  drawBrick(g, 1, 1, 9, 6, '#a55a49');
  g.fillStyle = '#6b3030'; g.fillRect(3, 3, 2, 1); g.fillRect(6, 4, 2, 1);
  return c;
})();

class Wall extends Actor {
  constructor(x, y) {
    super(IMG.cone, x, y, { bob: false, shadow: false });
    this.w = 24; this.h = 80; this.side = 9; this.hits = 0; this.wob = 0; this.bricks = [];
    for (let r = 0; r < 16; r++) {
      for (let bx = r % 2 ? -4 : 0; bx < this.w; bx += 8) {
        const x0 = Math.max(0, bx), x1 = Math.min(this.w, bx + 8);
        this.bricks.push({ x: x0, y: r * 5, w: x1 - x0 - 1, h: 4, c: BRICKS[(r * 7 + bx * 3 + 28) % 4], gone: false });
      }
    }
    // Risse: Zickzacklinien von der Schlagseite aus
    this.cracks = [[0, 52], [0, 34], [23, 62], [6, 0], [0, 70], [23, 24]].map(([cx, cy], i) => {
      const pts = [];
      let a = cx, b = cy;
      for (let k = 0; k < 26; k++) {
        pts.push([a, b]);
        if ((k * 5 + i * 3) % 7 < 4) a += cx > 12 ? -1 : 1;
        if ((k * 3 + i) % 5 < 3) b += i % 2 ? 1 : -1;
      }
      return pts.filter(([p, q]) => p >= 0 && p < this.w && q >= 0 && q < this.h);
    });
    this.render();
  }
  get left() { return this.x - this.w / 2; }
  get top() { return this.y - this.h; }
  /** Entfernt n Steine rund um die Höhe py (relativ zur Oberkante) und gibt sie zurück. */
  knock(py, n) {
    const near = this.bricks.filter((b) => !b.gone && b.y > 4)
      .sort((a, b) => (Math.abs(a.y - py) + a.x * 0.9) - (Math.abs(b.y - py) + b.x * 0.9)).slice(0, n);
    for (const b of near) b.gone = true;
    return near;
  }
  render() {
    const { w, h, side } = this, up = 6;
    const [c, g] = makeCanvas(w + side + 2, h + up + 2);
    g.translate(1, up + 1);
    // Seite im Schatten
    for (let i = 0; i <= side; i++) {
      const o = Math.round((i / side) * up);
      g.fillStyle = INK; g.fillRect(w + i, -o - 1, 1, h + 2);
      if (i === side) break;
      g.fillStyle = '#5a2a2e'; g.fillRect(w + i, -o, 1, h);
      g.fillStyle = '#43202a';
      for (let r = 0; r < 16; r++) { g.fillRect(w + i, r * 5 + 4 - o, 1, 1); if (i === (r % 2 ? 3 : 7)) g.fillRect(w + i, r * 5 - o, 1, 4); }
    }
    // Deckel
    for (let k = 0; k <= up; k++) {
      const o = Math.round((k / up) * side);
      g.fillStyle = k === up ? INK : k < 2 ? '#d58a6c' : '#c27659'; g.fillRect(o, -k, w, 1);
      g.fillStyle = INK; g.fillRect(o - 1, -k, 1, 1);
    }
    // Vorderseite
    g.fillStyle = INK; g.fillRect(-1, 0, w + 1, h + 1);
    g.fillStyle = '#4a2430'; g.fillRect(0, 0, w, h);
    for (const b of this.bricks) {
      if (!b.gone) drawBrick(g, b.x, b.y, b.w, b.h, b.c);
      else {
        g.fillStyle = '#24101f'; g.fillRect(b.x, b.y, b.w + 1, b.h + 1);
        g.fillStyle = '#5a2a2e'; g.fillRect(b.x, b.y + b.h, b.w, 1);
      }
    }
    g.fillStyle = 'rgba(255,190,140,.22)'; g.fillRect(0, 0, 1, h);
    // Risse wachsen mit jedem Treffer
    this.cracks.forEach((pts, i) => {
      const n = Math.floor(clamp((this.hits - i * 1.3) / 3, 0, 1) * pts.length);
      for (let k = 0; k < n; k++) {
        const [a, b] = pts[k];
        g.fillStyle = INK; g.fillRect(a, b, 1, 1);
        if (k % 3 === 0) g.fillRect(a, b + 1, 1, 1);
        g.fillStyle = 'rgba(255,200,160,.35)'; if (k % 2) g.fillRect(a + 1, b, 1, 1);
      }
    });
    this.pic = c;
  }
  update(dt) { super.update(dt); this.wob = Math.max(0, this.wob - dt); }
  draw(g) {
    if (!this.visible) return;
    g.fillStyle = 'rgba(29,20,40,.3)';
    for (let i = 0; i < 10; i++) g.fillRect(this.left - 3 + i, this.y - i, this.w + this.side + 8, 1);
    const off = this.wob > 0 ? Math.round(Math.sin(this.wob * 70) * 2) : 0;
    g.drawImage(this.pic, Math.round(this.left) - 1 + off, this.top - 7);
    if (this.flash > 0 && Math.floor(this.flash * 30) % 2 === 0) { g.fillStyle = 'rgba(255,240,220,.35)'; g.fillRect(this.left + off, this.top, this.w, this.h); }
    this.rider?.draw(g); // Wächter steht oben drauf, nicht dahinter
  }
}

export default class Finale extends Chapter {
  constructor(...args) {
    super(...args);
    this.world = 'moon';
    this.width = W;
    this.again = this.checkpoint === 0.5; // Neuversuch an der Mauer, ohne Dialog
    this.checkpoint = clamp(Math.floor(this.checkpoint) || 0, 0, 3);
    this.lobs = [];     // Würfe im Bogen mit Zielmarke
    this.rubble = [];   // Trümmer mit Schwerkraft
    this.ghosts = [];   // Nachbilder beim Anlauf
    this.fighters = []; // aktive Gegner (für Balken, Treffer)
    this.line = null;   // Vorwarnung für den Anlauf
    this.lanes = [];    // Vorwarnung für Feuer
    this.flashT = 0;
    this.heartT = 3;
    this.taught = {};
    this.wall = null;
    this.party = 0;
    this.lastSwing = 0;
  }

  setup() {
    this.game.checkpoint = this.checkpoint;
    this.game.audio.music('finale');
    this.addHero(this.checkpoint ? HOME.x : 34, HOME.y).whiff = 0.28;
    this.zonie = this.add(new Actor(IMG.zonie, 134, 112, { speed: 60 }));
    this.gold = this.boss(IMG.gold, 'Goldständer', GOLD);
    this.heinz = this.boss(IMG.heinzFinal, 'Heinz', '#6fb6ff');
    if (this.checkpoint) {
      this.heap = true;
      this.seat(this.zonie, 'b');
      if (this.checkpoint === 1) { this.place(this.gold, 200, 110); this.seat(this.heinz, 'a'); }
      if (this.checkpoint === 2) { this.place(this.heinz, 200, 110); this.seat(this.gold, 'a'); }
      if (this.checkpoint === 3) { this.place(this.gold, 204, 98); this.place(this.heinz, 204, 126); }
    } else {
      this.wall = this.add(new Wall(170, 134));
      this.gold.visible = this.heinz.visible = false;
    }
  }
  boss(img, name, color) {
    return this.add(new Actor(img, 290, 110, {
      speed: 80, flip: true, data: { name, color, hp: 0, max: 1, inv: 0, tired: 0, dizzy: 0, wind: null, dash: false, slashes: 0, show: 0 },
    }));
  }
  place(a, x, y) { a.x = a.px = x; a.y = a.py = y; a.z = 0; a.visible = true; }
  seat(a, k) { this.place(a, ...SEATS[k]); a.flip = true; }

  // ---------- Ablauf ----------
  *script() {
    const cp = this.checkpoint;
    if (cp < 1) { yield* this.partWall(); yield* this.arrival(); }
    if (cp < 2) yield* this.round(1);
    if (cp < 3) yield* this.round(2);
    yield* this.round(3);
    yield* this.ending();
  }

  /** Dialogzeile; räumt vorher Sprechblasen weg. */
  *talk(who, text) { for (const a of this.actors) a.bubble = null; yield* this.say(who, text); }

  *partWall() {
    const { hero, zonie, wall } = this;
    this.locked = true; this.area.x1 = wall.left - 9;
    zonie.flip = true;
    yield* this.walk(hero, 88, HOME.y, 60);
    hero.flip = false;
    yield 0.3;
    if (!this.again) {
      yield* this.talk('hero', 'Der Kampf beginnt, sobald die Mauer gefallen ist.');
      yield* this.talk('zonie', 'Hier wird nischt fallen.');
      yield* this.talk('hero', 'Hier geht\'s um einen Kampf.');
      yield* this.talk('hero', 'Scheiß Zonie.');
      yield* this.talk('zonie', `Immer feste drof, mit ${this.game.key('a')}.`);
    }
    this.game.checkpoint = 0.5;
    this.game.audio.sfx('swing');
    yield* this.hop(zonie, wall.x + 4, wall.top - 1, 0.75, 46);
    wall.rider = zonie;
    zonie.shadow = false;
    this.dust(zonie.x, zonie.y, 5);
    this.locked = false; this.fighting = true;
    this.objective = `Hau die Mauer um! (${this.game.key('a')})`;
    this.banner('Die Mauer muss weg', 'Goldrand kannst du zurückschlagen.', 2);
    this.guardStun = 0;
    const guard = this.run(this.guard());
    yield () => wall.hits >= WALL_HITS;
    this.stop(guard);
    yield* this.collapse();
  }
  /** Der Wächter wirft Steine auf die Stelle, an der der Held gerade steht. */
  *guard() {
    const { zonie, hero } = this;
    yield 2;
    for (;;) {
      yield () => this.guardStun <= 0;
      zonie.sy = 0.8;
      this.game.audio.sfx('throw');
      this.lob(zonie, hero.x, hero.y, { img: BRICK, parry: true, dur: 1.3, high: 22, onHit: () => this.guardHit() });
      if (this.wall.hits >= 6) { // zweiter Stein daneben, damit Ausweichen interessant bleibt
        yield 0.5;
        if (this.guardStun <= 0) { zonie.sy = 0.8; this.lob(zonie, clamp(hero.x - 34, 20, 140), clamp(hero.y + pick([-16, 16]), 84, 136), { img: BRICK, parry: true, dur: 1.3, high: 22, onHit: () => this.guardHit() }); }
      }
      yield rnd(1.9, 2.4);
    }
  }
  guardHit() {
    if (!this.wall) return;
    this.guardStun = 2.6; this.zonie.flash = 0.4; this.zonie.sx = 1.4;
    this.zonie.shout(pick(['Aua! Mein Helm!', 'Nu hör aber uff!', 'Det is Dienstzeit!']), 1.4);
    this.game.audio.sfx('pop'); this.dust(this.zonie.x, this.zonie.y - 8, 5);
  }
  hitWall() {
    const { wall, hero } = this;
    wall.hits++; wall.wob = 0.28; wall.flash = 0.14;
    const py = clamp(hero.y - 10 - wall.top, 8, 74), last = wall.hits >= WALL_HITS;
    for (const b of wall.knock(py, wall.hits < 4 ? 1 : wall.hits < 8 ? 3 : 4)) {
      this.chunk(wall.left + b.x, clamp(hero.y + rnd(-4, 10), 84, 138), wall.y - wall.top - b.y - (wall.y - hero.y), { vx: rnd(-70, -15), vz: rnd(30, 90), w: b.w, h: b.h, c: b.c });
    }
    wall.render();
    this.score(20, wall.left - 4, wall.top + py - 8);
    this.game.audio.sfx(wall.hits % 3 ? 'brick' : 'crash');
    this.game.shake(wall.hits > 6 ? 4 : 2.5); this.game.freeze(0.05);
    this.game.burst(wall.left, wall.top + py, 9, ['#d58a6c', '#91463d', '#e5cdc4', '#ffffff'], { speed: 60 });
    const line = { 2: 'Nischt fällt hier!', 4: 'Das ist Wertarbeit!', 7: 'Vorsicht, Denkmalschutz!', 9: 'Det wackelt ja!' }[wall.hits];
    if (line && !last) this.zonie.shout(line, 1.6);
  }
  *collapse() {
    const { wall, hero, zonie, game } = this;
    this.locked = true; this.objective = ''; this.lobs = []; this.shots = [];
    zonie.shout('Oh.', 1.1);
    game.audio.sfx('crash');
    this.run(this.hop(hero, 78, HOME.y, 0.7, 16));
    for (let i = 0; i < 9; i++) { // ächzen
      wall.wob = 0.2; game.shake(1 + i * 0.4);
      this.dust(rnd(wall.left, wall.left + 30), wall.y - rnd(0, 70), 2);
      yield 0.1;
    }
    // Alles fliegt
    game.audio.sfx('boom'); game.shake(9); game.freeze(0.12); this.flashT = game.calm ? 0 : 0.3;
    wall.visible = false;
    for (const b of wall.bricks) {
      const z = wall.h - b.y;
      this.chunk(wall.left + b.x, wall.y + rnd(-34, 2), z, { vx: rnd(-75, 85) * (0.4 + z / 90), vz: rnd(10, 130), w: b.w, h: b.h, c: b.c });
    }
    for (let i = 0; i < 26; i++) this.dust(wall.x + rnd(-24, 30), wall.y - rnd(0, 76), 1, 16);
    game.burst(wall.x, wall.y - 40, 60, ['#d58a6c', '#91463d', '#e5cdc4', '#ffffff', PAL[5]], { speed: 130, life: 0.9, size: 3 });
    zonie.shadow = true; zonie.rot = 0;
    const spin = this.run(this.spin(zonie, 0.9, 2));
    yield* this.hop(zonie, 186, 116, 0.9, 26);
    this.stop(spin); zonie.rot = 0; zonie.sy = 0.5; zonie.data.dizzy = 2.4;
    game.audio.sfx('crash'); game.shake(5); this.dust(186, 116, 8);
    this.remove(wall); this.wall = null; this.area.x1 = this.width - 10;
    yield 0.35;
    this.banner('Mauer gefallen!', '', 1.5);
    game.audio.sfx('win');
    this.score(300, 170, 70);
    yield 1.5;
    yield* this.talk('zonie', 'Nu isse hin. Das gibt Papierkram.');
    this.heap = true;
    yield* this.walk(zonie, ...SEATS.b, 90);
    zonie.flip = true;
  }
  *spin(a, secs, turns) { const t0 = this.t; yield () => { const p = (this.t - t0) / secs; a.rot = p * turns * Math.PI * 2; return p >= 1; }; a.rot = 0; }

  *arrival() {
    const { hero, heinz, gold, game } = this;
    hero.flip = false;
    this.place(heinz, 275, 112);
    yield* this.walk(heinz, 186, 112, 75);
    heinz.flip = true;
    yield* this.talk('heinz', 'Ihr seid im Sexshop und müsst nun im Finale gegen mich und');
    yield* this.talk('hero', 'Und?');
    game.audio.sfx('charge');
    this.place(gold, 216, 116); gold.z = 130; gold.flip = true;
    const t0 = this.t;
    yield () => { const p = clamp((this.t - t0) / 0.6, 0, 1); gold.z = 130 * (1 - p * p); return p >= 1; };
    gold.sy = 0.4; gold.sx = 1.5; game.shake(6); game.audio.sfx('boom'); this.dust(216, 116, 14);
    game.burst(216, 112, 18, [PAL[5], '#ffffff', PAL[4]]);
    yield 0.45;
    yield* this.talk('gold', 'Mich, den Goldständer, kämpfen!');
    yield* this.talk('hero', 'Das ist kein Laden. Das ist der Mond.');
    yield* this.talk('heinz', 'Du musst parieren. Du musst parieren!');
    this.run(this.walk(heinz, ...SEATS.a, 90));
    yield* this.walk(gold, 200, 110, 70);
    heinz.flip = true;
  }

  *round(n) {
    const { game, hero, gold, heinz } = this;
    this.locked = true;
    if (n !== this.checkpoint) yield* this.regroup(n);
    game.checkpoint = n;
    this.fighting = true;
    const list = n === 1 ? [gold] : n === 2 ? [heinz] : [gold, heinz], hp = [0, 5, 6, 4][n];
    for (const b of list) { this.settle(b); Object.assign(b.data, { hp, max: hp, inv: 0, dizzy: 0, show: 0, last: hero.swingId }); b.flip = true; }
    this.fighters = list; this.heartT = 3;
    if (n !== this.checkpoint) { this.drop('heart', 84, 98); this.drop('heart', 84, 126); }
    this.banner(`Runde ${n}`, n === 1 ? 'Der Goldständer' : n === 2 ? 'Heinz persönlich' : 'Heinz und der Goldständer', 1.7);
    this.objective = n === 1 ? `Parieren mit ${game.key('a')}` : n === 2 ? 'Rot ausweichen, Rest parieren' : 'Immer feste drof, auf beide!';
    this.locked = false;
    yield 1.6;
    if (n === 3) yield* this.duel();
    else {
      const ai = this.run(n === 1 ? this.goldAi() : this.heinzAi());
      yield () => list[0].data.hp <= 0;
      this.stop(ai);
      this.clear();
    }
    this.objective = ''; this.locked = true;
    yield 1.5;
    this.fighters = [];
  }
  /** Runde 3: ein gemeinsamer Taktgeber; fällt einer aus, macht der andere allein weiter. */
  *duel() {
    const { gold, heinz } = this;
    let ai = this.run(this.duoAi());
    yield () => gold.data.hp <= 0 || heinz.data.hp <= 0;
    this.stop(ai);
    this.clear();
    const rest = gold.data.hp > 0 ? gold : heinz.data.hp > 0 ? heinz : null;
    if (!rest) return;
    this.settle(rest);
    yield 1.2;
    const out = rest === gold ? heinz : gold;
    this.run(this.leave(out));
    rest.shout(rest === gold ? 'Dann glänz ich eben allein.' : 'Na toll. Alles muss ich machen.', 1.6);
    yield 0.8;
    if (rest.data.hp > 0) {
      ai = this.run(rest === gold ? this.goldAi() : this.heinzAi());
      yield () => rest.data.hp <= 0;
      this.stop(ai);
      this.clear();
    }
  }
  *leave(a) { yield* this.walk(a, ...SEATS.a, 70); a.flip = true; a.shout('Ich guck nur noch.', 1.6); }

  /** Aufstellung und ein paar Worte zwischen den Runden. */
  *regroup(n) {
    const { hero, gold, heinz } = this;
    this.run(this.walk(hero, HOME.x, HOME.y, 110));
    this.run(this.duckTo(HOME.x - 22, HOME.y + 3));
    if (n === 2) {
      yield* this.walk(gold, 178, 104, 60);
      gold.flip = true;
      yield* this.talk('gold', 'Kurze Pause. Ich muss mich nachpolieren.');
      this.run(this.walk(gold, ...SEATS.a, 80));
      yield* this.walk(heinz, 200, 110, 80);
      gold.flip = heinz.flip = true;
      yield* this.talk('heinz', 'Dann eben ich. Bei mir gibt\'s Erde, Musik und Feuer.');
    } else if (n === 3) {
      yield* this.walk(heinz, 204, 126, 60);
      heinz.flip = true;
      yield* this.talk('heinz', 'Das zählt nicht. Mich hat die Sonne geblendet.');
      yield* this.talk('hero', 'Es ist Nacht.');
      yield* this.walk(gold, 204, 100, 90);
      gold.flip = true;
      yield* this.talk('gold', 'Dann eben beide. Doppelt gemoppelt glänzt besser.');
    }
    yield () => !hero.moving;
    hero.flip = false;
  }

  /** Ente an einen festen Platz schicken, damit sie nicht vor dem Helden steht. */
  *duckTo(x, y) {
    const d = this.duck;
    d.data.free = true;
    yield* this.walk(d, x, y, 120);
    d.flip = false;
    yield () => !this.locked;
    d.data.free = false;
  }

  // ---------- Gegner: Bausteine ----------
  settle(b) { b.z = 0; b.rot = 0; Object.assign(b.data, { wind: null, dash: false, tired: 0 }); }
  clear() {
    for (const s of this.shots) this.game.burst(s.x, s.y, 3, ['#ffffff', PAL[5]]);
    this.shots = []; this.lobs = []; this.line = null; this.lanes = [];
    for (const b of this.fighters) this.settle(b);
  }
  *hop(a, x, y, secs = 0.5, high = 22) {
    const t0 = this.t, sx = a.x, sy = a.y;
    yield () => {
      const p = clamp((this.t - t0) / secs, 0, 1);
      a.x = lerp(sx, x, p); a.y = lerp(sy, y, p); a.z = 4 * high * p * (1 - p);
      return p >= 1;
    };
    a.z = 0; a.sy = 0.75;
  }
  /** Springt auf einen Platz mit genug Abstand zum Helden (und zum Kollegen). */
  *station(b, want = 95) {
    const h = this.hero, mate = this.fighters.find((f) => f !== b && f.data.hp > 0);
    const spots = [[206, 100], [206, 126], [188, 112], [50, 100], [50, 126], [68, 112], [128, 96], [128, 130]];
    let best = null, top = -1e9;
    for (const [x, y] of spots) {
      const far = Math.hypot(x - h.x, y - h.y), own = Math.hypot(x - b.x, y - b.y);
      let v = Math.min(far, want) * 2 - own * 0.25 + rnd(0, 14);
      if (Math.abs(x - h.x) < 50 || far < 72) v -= 90;
      if (mate && Math.hypot(x - mate.x, y - mate.y) < 24) v -= 70;
      if (v > top) { top = v; best = [x, y]; }
    }
    const d = Math.hypot(best[0] - b.x, best[1] - b.y);
    if (d < 4) return;
    b.sy = 0.7;
    yield 0.12;
    this.game.audio.sfx('step');
    yield* this.hop(b, best[0], best[1], clamp(d / 190, 0.35, 0.85), clamp(d / 5, 8, 30));
    this.dust(b.x, b.y, 3);
  }
  /** Ausholen: Leuchten zieht sich zusammen. */
  *wind(b, secs, color) {
    b.data.wind = { t: 0, max: secs, color };
    this.game.audio.sfx('charge');
    yield secs;
    b.data.wind = null; b.sx = 1.25; b.sy = 0.85;
  }
  /** Pause nach dem Angriff: Jetzt darf draufgehauen werden. */
  *rest(...list) {
    list = list.filter((b) => b.data.hp > 0);
    for (const b of list) Object.assign(b.data, { tired: REST, slashes: 0, last: this.hero.swingId });
    if (!this.taught.rest) { this.taught.rest = true; this.banner(list.length > 1 ? 'Beide müde!' : 'Müde!', `Hingehen und draufhauen (${this.game.key('a')})`, 1.8); }
    yield () => list.every((b) => b.data.tired <= 0);
    yield 0.35;
  }
  throwAt(b, spread, speed, o) {
    return this.aim(b.x, b.y - 9, speed, { src: b, spread, onHit: () => this.reflected(b), ...o });
  }
  /** Wurf im Bogen auf (x, y) mit Zielmarke am Boden. */
  lob(src, x, y, o) {
    this.lobs.push({ x0: src.x, y0: src.y - src.z - 14, x, y, t: 0, dur: 1.1, high: 30, rot: 0, src, img: BRICK, parry: false, ...o });
  }

  // ---------- Goldständer ----------
  *fan(b, spread = 0.34) {
    yield* this.wind(b, 0.6, GOLD);
    this.game.audio.sfx('throw');
    for (const k of [-1, 0, 1]) this.throwAt(b, k * spread, 88, { img: IMG.coin, spin: 4, glow: GOLD });
  }
  *ringOf(b, n = 10) {
    yield* this.wind(b, 0.8, GOLD);
    this.game.audio.sfx('throw'); this.game.shake(2);
    for (let i = 0; i < n; i++) this.throwAt(b, (i / n) * Math.PI * 2, 74, { img: IMG.coin, spin: 4, glow: GOLD });
  }
  *charge(b) {
    if (!this.taught.charge) { this.taught.charge = true; this.banner('Rote Linie!', 'Da kommt er gleich lang. Geh weg.', 1.8); }
    const h = this.hero;
    const target = () => { // Strahl durch den Helden bis zum Rand
      let dx = h.x - b.x, dy = h.y - b.y;
      const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      if (l < 1) dx = b.flip ? -1 : 1;
      const tx = dx > 0 ? (BOX.x1 - b.x) / dx : dx < 0 ? (BOX.x0 - b.x) / dx : 1e9;
      const ty = dy > 0 ? (138 - b.y) / dy : dy < 0 ? (82 - b.y) / dy : 1e9;
      const s = Math.max(12, Math.min(tx, ty));
      return [b.x + dx * s, b.y + dy * s];
    };
    this.line = { b, to: target(), t: 0, lock: false };
    b.data.wind = { t: 0, max: 1.1, color: RED };
    this.game.audio.sfx('charge');
    const t0 = this.t;
    yield () => { this.line.to = target(); return this.t - t0 > 0.6; };
    this.line.lock = true; // ab hier steht die Bahn fest
    yield 0.5;
    b.data.wind = null; b.data.dash = true;
    this.game.audio.sfx('swing');
    const [x, y] = this.line.to;
    b.sx = 1.4; b.sy = 0.8;
    yield* this.walk(b, x, y, 235);
    b.data.dash = false; this.line = null; b.sx = 0.6; b.sy = 1.2;
    this.dust(b.x, b.y, 6); this.game.shake(3); this.game.audio.sfx('crash');
    yield 0.25;
  }
  *goldAi() {
    const b = this.gold;
    for (let i = 0; ; i++) {
      if (i) yield* this.station(b);
      yield* this.fan(b);
      yield 1;
      if (i % 2) { yield* this.station(b); yield* this.fan(b, 0.28); yield 1.1; }
      yield* this.station(b);
      yield* this.ringOf(b, i % 2 ? 12 : 10);
      yield 1.5;
      yield* this.station(b, 110);
      yield* this.charge(b);
      if (b.data.hp <= 2) { yield 0.3; yield* this.charge(b); }
      yield* this.rest(b);
      this.quip(b, ['Alles Gold, was glänzt!', 'Nicht anfassen. Echtgold.', 'Das gibt Kratzer!']);
    }
  }

  // ---------- Heinz ----------
  *clods(b, n = 3) {
    yield* this.wind(b, 0.55, EARTH);
    for (let i = 0; i < n; i++) {
      this.game.audio.sfx('throw'); b.sx = 1.2;
      this.throwAt(b, 0, 100, { img: IMG.clod, glow: EARTH });
      yield 0.42;
    }
  }
  *notes(b, n = 5) {
    yield* this.wind(b, 0.6, CYAN);
    const a = Math.atan2(this.hero.y - b.y, this.hero.x - b.x), v = 72;
    for (let i = 0; i < n; i++) {
      this.game.audio.sfx('tone' + (i % 4)); b.sy = 1.2;
      this.shoot({
        x: b.x, y: b.y - 9, vx: Math.cos(a) * v, vy: Math.sin(a) * v, img: IMG.note, spin: 0, src: b, glow: CYAN,
        wave: { a, v, amp: 17, w: 4.2 }, onHit: () => this.reflected(b),
      });
      yield 0.45;
    }
  }
  teachRed() {
    if (this.taught.red) return;
    this.taught.red = true;
    this.banner('Rot = ausweichen', 'Feuer lässt sich nicht parieren.', 2.2);
  }
  *fire(b, spreads = [-0.42, 0, 0.42]) {
    this.teachRed();
    this.game.audio.sfx('charge');
    b.data.wind = { t: 0, max: 1, color: RED };
    const t0 = this.t;
    const aimAt = () => Math.atan2(this.hero.y - 8 - (b.y - 9), this.hero.x - b.x);
    yield () => { const a = aimAt(); this.lanes = spreads.map((s) => ({ x: b.x, y: b.y - 1, a: a + s })); return this.t - t0 > 0.6; };
    yield 0.45; // Bahnen stehen fest
    b.data.wind = null; b.sx = 1.3;
    this.game.audio.sfx('throw');
    for (const l of this.lanes) {
      this.shoot({ x: b.x, y: b.y - 9, vx: Math.cos(l.a) * 92, vy: Math.sin(l.a) * 92, img: IMG.fire, parry: false, r: 5, spin: 0, src: b, glow: RED });
    }
    yield 0.3;
    this.lanes = [];
  }
  *rain(b, n = 4) {
    this.teachRed();
    yield* this.wind(b, 0.5, RED);
    this.game.audio.sfx('throw');
    const spots = [[this.hero.x, this.hero.y]];
    for (let k = 0; k < 60 && spots.length < n; k++) {
      const x = clamp(this.hero.x + rnd(-80, 80), 20, 236), y = rnd(86, 134);
      if (spots.every(([a, c]) => Math.hypot(a - x, (c - y) * 1.6) > 38)) spots.push([x, y]);
    }
    for (const [x, y] of spots) { this.lob(b, x, y, { img: IMG.fire, dur: 1.25, high: 52, spin: 0 }); yield 0.14; }
    yield 1.2;
  }
  *heinzAi() {
    const b = this.heinz;
    for (let i = 0; ; i++) {
      if (i) yield* this.station(b);
      yield* this.clods(b);
      yield 0.9;
      yield* this.station(b);
      yield* this.notes(b);
      yield 1.5;
      yield* this.station(b);
      if (i % 2) yield* this.rain(b, b.data.hp <= 3 ? 5 : 4);
      else { yield* this.fire(b); yield 1.1; }
      if (i % 2) { yield* this.station(b); yield* this.clods(b); yield 0.9; }
      yield* this.rest(b);
      this.quip(b, ['Der Junge muss parieren!', 'Ei, is ja gut.', 'Und jetzt mit Gefühl!']);
    }
  }

  // ---------- Beide: immer nur einer greift an, im Duett sind alle Geschosse parierbar ----------
  *duoAi() {
    const { gold, heinz } = this;
    for (let i = 0; ; i++) {
      if (i) yield* this.station(gold);
      yield* this.fan(gold);
      yield 0.9;
      yield* this.station(heinz);
      yield* this.clods(heinz);
      yield 1;
      yield* this.station(gold, 110);
      yield* this.charge(gold);
      yield 0.2;
      yield* this.station(heinz);
      if (i % 2) yield* this.rain(heinz); else { yield* this.fire(heinz); yield 1.1; }
      yield* this.station(gold);
      heinz.shout('Und jetzt im Duett!', 1.3);
      yield 0.4;
      yield* this.notes(heinz, 4);
      yield 0.6;
      yield* this.fan(gold);
      yield 1.3;
      yield* this.rest(gold, heinz);
    }
  }
  quip(b, lines) { if (Math.random() < 0.7) b.shout(pick(lines), 1.4); }

  // ---------- Treffer ----------
  reflected(b) {
    if (this.damage(b)) return;
    this.game.burst(b.x, b.y - 9, 4, ['#ffffff', PAL[5]]);
    this.game.audio.sfx('pop');
  }
  damage(b) {
    const d = b.data;
    if (!this.fighters.includes(b) || d.hp <= 0 || d.inv > 0) return false;
    d.hp--; d.inv = BOSS_INV; d.show = 0.5; b.flash = 0.35; b.sx = 1.45; b.sy = 0.7;
    this.game.shake(4); this.game.freeze(0.06); this.game.audio.sfx('crash');
    this.score(150, b.x, b.y + 9, 'Treffer!', d.color);
    this.game.burst(b.x, b.y - 8, 16, b === this.gold ? [PAL[5], '#ffffff', PAL[4]] : [PAL[9], '#ffffff', PAL[8]], { speed: 95 });
    if (d.hp <= 0) this.beaten(b);
    else if (Math.random() < 0.35 && !b.bubble) b.shout(b === this.gold ? pick(['Mein Lack!', 'Pling!', 'Vorsicht, poliert!']) : pick(['Ei!', 'Pariert er doch!', 'Die Frisur!']), 1);
    return true;
  }
  beaten(b) {
    const g = this.game;
    this.settle(b);
    b.data.dizzy = 1e3; b.bubble = null;
    g.freeze(0.2); g.shake(9); g.audio.sfx('boom'); this.flashT = g.calm ? 0 : 0.25;
    this.score(500, b.x, b.y - 40);
    for (let i = 0; i < 3; i++) g.burst(b.x + rnd(-8, 8), b.y - rnd(2, 16), 18, [b.data.color, '#ffffff', PAL[4], PAL[3]], { speed: 60 + i * 45, life: 0.9, size: 3 });
    this.dust(b.x, b.y, 12);
    b.shout(b === this.gold ? 'Mir ist ganz blechern.' : 'Alles dreht sich.', 1.6);
  }

  // ---------- Schluss ----------
  *ending() {
    const { hero, duck, heinz, gold, zonie, game } = this;
    this.fighting = false; this.locked = true; this.pickups = [];
    this.run(this.walk(hero, 92, 114, 110));
    this.run(this.duckTo(66, 117));
    this.run(this.walk(gold, 184, 116, 80));
    yield* this.walk(heinz, 160, 114, 80);
    yield () => !hero.moving && !gold.moving;
    hero.flip = false; heinz.flip = gold.flip = true;
    yield 0.2;
    yield* this.talk('heinz', 'Na gut. Parieren kannste.');
    yield* this.talk('gold', 'Ich bin eh nur vergoldet.');
    heinz.data.dizzy = gold.data.dizzy = 0;
    yield* this.walk(zonie, 210, 118, 90);
    zonie.flip = true;
    yield* this.talk('zonie', 'Und wer räumt jetzt die Mauer weg?');
    game.audio.sfx('quack'); duck.sy = 1.4;
    yield* this.talk('duck', 'Quak.');
    yield* this.talk('hero', 'Die Ente hat recht. Feierabend.');
    this.party = 0.001;
    game.audio.music('ende');
    const cast = [hero, duck, heinz, gold, zonie];
    const t0 = this.t;
    let next = 0;
    yield () => {
      const t = this.t - t0;
      cast.forEach((a, i) => { a.z = Math.abs(Math.sin(t * 5 + i * 0.7)) * 11; });
      if (t > next && t < 7.4) { next = t + 0.32; this.firework(); }
      return t > 8;
    };
    for (const a of cast) a.z = 0;
  }
  firework() {
    const g = this.game, x = rnd(24, 232), y = rnd(14, 62), c = pick([[PAL[5], '#ffffff'], [PAL[2], PAL[3]], [PAL[9], '#ffffff'], [PAL[7], PAL[5]], [PAL[3], PAL[9]]]);
    const n = 26, v = rnd(38, 62);
    for (let i = 0; i < n && g.particles.length < 440; i++) {
      const a = (i / n) * Math.PI * 2, k = i % 2 ? 1 : 0.6;
      g.particles.push({ x, y, vx: Math.cos(a) * v * k, vy: Math.sin(a) * v * k, g: 26, life: rnd(0.8, 1.4), c: c[i % 2], size: k === 1 ? 2 : 1 });
    }
    g.audio.sfx(Math.random() < 0.4 ? 'boom' : 'pop');
  }

  // ---------- Pro Bild ----------
  dust(x, y, n, spread = 8) {
    const g = this.game;
    for (let i = 0; i < n && g.particles.length < 480; i++) g.puff(x + rnd(-spread, spread), y + rnd(-3, 2), pick(['#d9c8ec', '#b9a4d6', '#ffffff']));
  }
  chunk(x, y, z, o) { this.rubble.push({ x, y, z, vx: 0, vz: 0, rot: 0, vr: rnd(-9, 9), life: rnd(2.6, 4), w: 7, h: 4, c: BRICKS[0], down: false, ...o }); }

  tick(dt) {
    const h = this.hero, g = this.game;
    this.flashT = Math.max(0, this.flashT - dt);
    if (this.guardStun > 0) this.guardStun -= dt;
    // Schlag auf Mauer oder müde Gegner, je Schlag nur einmal
    if (h.slashing && !this.locked) {
      if (this.wall && this.fighting && h.swingId !== this.lastSwing && !h.flip && h.x > this.wall.left - 26 && this.wall.hits < WALL_HITS) { this.lastSwing = h.swingId; h.landed = true; this.hitWall(); }
      for (const b of this.fighters) {
        const d = b.data, dx = b.x - h.x;
        if (d.tired <= 0 || d.hp <= 0 || d.last === h.swingId || Math.abs(dx) > 28 || Math.abs(b.y - h.y) > 17 || (Math.abs(dx) > 7 && dx < 0 !== h.flip)) continue;
        if (this.damage(b)) { h.landed = true; d.last = h.swingId; if (++d.slashes >= 2) d.tired = Math.min(d.tired, 0.3); }
      }
    }
    for (const b of [this.gold, this.heinz, this.zonie]) {
      const d = b.data;
      if (d.dizzy > 0) d.dizzy -= dt;
      if (b === this.zonie) continue;
      d.inv = Math.max(0, d.inv - dt); d.show = Math.max(0, d.show - dt);
      if (d.tired > 0) { d.tired -= dt; b.sy = 0.86 + Math.sin(this.t * 6) * 0.03; }
      if (d.wind) { d.wind.t += dt; b.sy = 1 + Math.sin(this.t * 40) * 0.05; }
      if (d.hp > 0 && !d.dash && this.fighters.includes(b) && d.tired <= 0 && Math.abs(h.x - b.x) > 4) b.flip = h.x < b.x;
      if (d.dash) {
        if (Math.random() < dt * 40) { this.ghosts.push({ img: b.img, x: b.x, y: b.y, flip: b.flip, t: 0.3 }); this.dust(b.x, b.y, 1); }
        if (Math.hypot(b.x - h.x, (b.y - h.y) * 1.2) < 13) this.hurt();
      }
    }
    if (this.line) this.line.t += dt;
    for (const s of this.shots) {
      if (s.wave && !s.back) {
        const { a, v, amp, w } = s.wave, p = Math.cos(s.t * w) * amp * w;
        s.vx = Math.cos(a) * v - Math.sin(a) * p; s.vy = Math.sin(a) * v + Math.cos(a) * p;
      }
      if (Math.random() < dt * (s.back ? 45 : s.parry ? 7 : 26)) g.particles.push({ x: s.x + rnd(-2, 2), y: s.y + rnd(-2, 2), vx: rnd(-6, 6), vy: s.parry ? 0 : rnd(-26, -8), g: 0, life: rnd(0.2, 0.45), c: s.back ? '#ffffff' : s.parry ? s.glow ?? GOLD : pick([PAL[4], PAL[5], RED]), size: s.back ? 2 : 1 });
    }
    this.stepLobs(dt);
    this.stepRubble(dt);
    for (const o of this.ghosts) o.t -= dt;
    this.ghosts = this.ghosts.filter((o) => o.t > 0);
    // Rettungsherz, wenn es eng wird
    if (this.fighting && !this.locked && h.hp <= 1 && !this.pickups.some((p) => p.kind === 'heart')) {
      if ((this.heartT -= dt) <= 0) { this.heartT = 15; this.drop('heart', clamp(h.x + pick([-1, 1]) * rnd(35, 60), 24, this.area.x1 - 6), rnd(94, 128)); }
    }
    if (this.party) {
      this.party += dt;
      if (Math.random() < dt * 34 && g.particles.length < 480) g.particles.push({ x: rnd(0, W), y: -3, vx: rnd(-12, 12), vy: rnd(28, 52), g: 0, life: 3.2, c: pick([PAL[2], PAL[5], PAL[9], PAL[7], PAL[3], '#ffffff']), size: 2 });
    }
  }
  stepLobs(dt) {
    const h = this.hero, g = this.game;
    for (const l of this.lobs) {
      l.t += dt; l.rot += dt * (l.spin ?? 9);
      const p = Math.min(1, l.t / l.dur), d = Math.hypot(h.x - l.x, (h.y - l.y) * 1.3);
      l.px = lerp(l.x0, l.x, p); l.py = lerp(l.y0, l.y - 6, p) - 4 * l.high * p * (1 - p);
      if (this.locked) { if (p >= 1) l.dead = true; continue; }
      if (l.parry && h.slashing && p > 0.76 && d < 24) {
        l.dead = true;
        this.parried(this.shoot({ x: l.px, y: l.py, img: l.img, src: l.src, spin: 14, onHit: l.onHit }));
      } else if (p >= 1) {
        l.dead = true;
        if (d < 13) this.hurt();
        g.audio.sfx(l.parry ? 'brick' : 'pop'); g.shake(1.5);
        this.dust(l.x, l.y, 4);
        if (l.parry) for (let i = 0; i < 3; i++) this.chunk(l.x, l.y, 3, { vx: rnd(-45, 45), vz: rnd(40, 90), w: 3, h: 3, life: 1.4 });
        else g.burst(l.x, l.y - 3, 14, [PAL[4], PAL[5], RED], { speed: 60, life: 0.45 });
      }
    }
    this.lobs = this.lobs.filter((l) => !l.dead);
  }
  stepRubble(dt) {
    for (const r of this.rubble) {
      r.life -= dt;
      if (r.down) continue;
      r.vz -= 260 * dt; r.z += r.vz * dt; r.x += r.vx * dt; r.rot += r.vr * dt;
      if (r.z <= 0) {
        r.z = 0;
        if (Math.abs(r.vz) > 45) { r.vz = -r.vz * 0.38; r.vx *= 0.55; r.vr *= 0.5; } else { r.down = true; r.rot = 0; }
      }
    }
    this.rubble = this.rubble.filter((r) => r.life > 0);
  }

  // ---------- Zeichnen ----------
  drawChunk(g, r) {
    if (r.life < 0.8 && Math.floor(r.life * 14) % 2) return;
    g.save();
    g.translate(Math.round(r.x), Math.round(r.y - r.z - r.h / 2));
    if (r.rot) g.rotate(r.rot);
    const x = -Math.floor(r.w / 2), y = -Math.floor(r.h / 2);
    g.fillStyle = INK; g.fillRect(x - 1, y - 1, r.w + 2, r.h + 2);
    drawBrick(g, x, y, r.w, r.h, r.c);
    g.restore();
  }
  paint(g) {
    if (this.heap) { // Trümmerhaufen als Sitzplatz
      shadow(g, 240, 85, 34);
      [[224, 86], [232, 86], [241, 86], [250, 86], [228, 82], [237, 82], [246, 82], [241, 78]].forEach(([x, y], i) => {
        g.fillStyle = INK; g.fillRect(x - 5, y - 5, 10, 6);
        drawBrick(g, x - 4, y - 4, 8, 4, BRICKS[i % 4]);
      });
    }
    for (const r of this.rubble) if (r.down) this.drawChunk(g, r); else if (r.z < 60) shadow(g, r.x, r.y, r.w);
    if (this.wall && !this.locked && !this.wall.hits) { // Wegweiser zur Mauer
      const x = 118 + Math.round(Math.sin(this.t * 6) * 3);
      blit(g, IMG.arrow, x, 116, { rot: Math.PI / 2 });
    }
    if (this.line) this.paintLine(g);
    for (const l of this.lanes) { // Feuerbahnen
      g.fillStyle = Math.floor(this.t * 12) % 2 ? RED : '#ffb199';
      for (let r = 14 + ((this.t * 40) % 7); r < 240; r += 7) {
        const x = l.x + Math.cos(l.a) * r, y = l.y + Math.sin(l.a) * r;
        if (y > 74 && y < H) g.fillRect(Math.round(x), Math.round(y), 3, 2);
      }
    }
    for (const l of this.lobs) this.paintMark(g, l);
    for (const o of this.ghosts) blit(g, o.img, o.x, o.y, { flip: o.flip, alpha: o.t * 1.8, tint: GOLD });
    for (const b of this.fighters) {
      const d = b.data;
      if (d.hp <= 0) continue;
      glow(g, b.x, b.y - b.z - 8, 15 + Math.round(Math.sin(this.t * 4) * 1.5), d.color, d.tired > 0 ? 0.35 : 0.8);
      if (d.wind) {
        const p = clamp(d.wind.t / d.wind.max, 0, 1);
        glow(g, b.x, b.y - b.z - 8, 10 + p * 14, d.wind.color, 0.5 + p * 0.5);
        ring(g, b.x, b.y - 1, 26 - p * 16, d.wind.color, this.t * 3, 22);
      }
      if (d.tired > 0) ring(g, b.x, b.y - 1, 15 + Math.sin(this.t * 9) * 1.5, '#ffffff', this.t, 20);
    }
    for (const s of this.shots) glow(g, s.x, s.y, 10, s.back ? '#ffffff' : s.glow ?? GOLD, 0.9);
  }
  paintLine(g) {
    const { b, to: [x, y], lock, t } = this.line;
    const dx = x - b.x, dy = y - b.y, len = Math.hypot(dx, dy);
    if (len < 1) return;
    g.save();
    g.translate(Math.round(b.x), Math.round(b.y - 2));
    g.rotate(Math.atan2(dy, dx));
    g.globalAlpha = lock ? 0.42 + 0.2 * (Math.floor(t * 14) % 2) : 0.22;
    g.fillStyle = '#d0202c'; g.fillRect(0, -7, len, 14);
    g.globalAlpha = 1; g.fillStyle = lock ? '#ffd0c4' : RED;
    g.fillRect(0, -8, len, 1); g.fillRect(0, 7, len, 1);
    for (let k = (t * 60) % 16; k < len - 5; k += 16) for (let i = 0; i < 5; i++) { g.fillRect(k + i, -5 + i, 2, 1); g.fillRect(k + i, 4 - i, 2, 1); }
    g.restore();
  }
  paintMark(g, l) {
    const p = clamp(l.t / l.dur, 0, 1), c = l.parry ? GOLD : RED;
    g.fillStyle = l.parry ? 'rgba(120,70,10,.35)' : 'rgba(200,20,30,.35)';
    for (let v = -5; v <= 5; v++) { const s = Math.round(Math.sqrt(1 - (v / 5.5) ** 2) * 11); g.fillRect(Math.round(l.x) - s, Math.round(l.y) + v, s * 2, 1); }
    ring(g, l.x, l.y, 12, c, 0, 44);
    ring(g, l.x, l.y, 12 + (1 - p) * 14, Math.floor(this.t * 14) % 2 ? '#ffffff' : c, this.t * 2, 26);
    shadow(g, l.x, l.y, 3 + p * 8);
  }
  paintOver(g) {
    for (const r of this.rubble) if (!r.down) this.drawChunk(g, r);
    for (const l of this.lobs) if (l.px !== undefined) {
      glow(g, l.px, l.py, 10, l.parry ? GOLD : RED, 0.9);
      const y = l.py + l.img.height / 2;
      if (l.parry) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blit(g, l.img, l.px + dx, y + dy, { rot: l.rot, tint: '#ffe98a' });
      blit(g, l.img, l.px, y, { rot: l.rot });
    }
    // Sterne über müden und schwindligen Köpfen
    for (const b of [this.gold, this.heinz, this.zonie]) {
      if (!b.visible || !(b.data.tired > 0 || b.data.dizzy > 0)) continue;
      for (let i = 0; i < 3; i++) { const a = this.t * 5 + i * 2.1; star(g, b.x - 1 + Math.cos(a) * 10, b.y - b.z - 21 + Math.sin(a) * 3, i % 2 ? '#ffffff' : GOLD); }
    }
    if (!this.game.dialog.active) this.bars().forEach((q) => {
      const w = q.w, x = Math.round(q.x - w / 2), step = w / q.max;
      g.fillStyle = INK; g.fillRect(x - 2, 13, w + 3, 7);
      g.fillStyle = '#4b3a5c'; g.fillRect(x - 1, 14, w + 1, 5);
      for (let i = 0; i < q.max; i++) {
        const a = Math.round(x + i * step), n = Math.round(x + (i + 1) * step) - a - 1;
        g.fillStyle = i < q.hp ? q.color : i === q.hp && q.show > 0 ? '#ffffff' : '#241a35'; g.fillRect(a, 14, n, 5);
        if (i < q.hp) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(a, 14, n, 1); g.fillStyle = 'rgba(29,20,40,.3)'; g.fillRect(a, 18, n, 1); }
      }
    });
    if (this.flashT > 0) { g.fillStyle = `rgba(255,246,234,${Math.min(0.85, this.flashT * 2.4)})`; g.fillRect(0, 0, W, H); }
  }
  /** Balken oben: Mauer oder aktive Gegner. */
  bars() {
    if (this.wall && this.fighting) return this.wall.visible ? [{ name: 'Die Mauer', x: 134, w: 80, hp: Math.max(0, WALL_HITS - this.wall.hits), max: WALL_HITS, color: '#c96a50', show: this.wall.wob }] : [];
    const n = this.fighters.length;
    return this.fighters.map((b, i) => ({ name: b.data.name, x: n > 1 ? 108 + i * 80 : 134, w: n > 1 ? 64 : 80, hp: b.data.hp, max: b.data.max, color: b.data.color, show: b.data.show }));
  }
  overlay() {
    const g = this.game;
    if (!g.dialog.active) for (const q of this.bars()) g.text(q.name, q.x, 7, { size: 8, color: '#fff6ea' });
    if (this.party) {
      [...'ENDE'].forEach((c, i) => {
        const p = clamp(this.party * 2.2 - i * 0.35, 0, 1), y = lerp(-24, 50, 1 - (1 - p) ** 3) + Math.sin(this.party * 4 + i * 0.8) * 3 * p;
        g.text(c, W / 2 + (i - 1.5) * 34, y, { size: 42, color: ['#ffd91f', '#ff93c4', '#87f2ff', '#78dc52'][i] });
      });
      const a = clamp(this.party - 1.6, 0, 1);
      if (a) g.text('Danke fürs Parieren.', W / 2, 80, { size: 10, alpha: a });
    }
  }

  result() {
    const n = PERFECT[this.checkpoint];
    return [
      { text: 'Finale gewonnen', ok: true },
      { text: `Mindestens ${n} perfekte Paraden`, ok: this.stats.perfect >= n },
      { text: 'Mit 3 oder mehr Herzen im Ziel', ok: this.hero.hp >= 3 },
    ];
  }
}
