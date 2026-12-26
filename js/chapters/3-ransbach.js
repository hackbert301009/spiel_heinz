// Kapitel 3: Mit dem Auto nach Ransbach. Die Kamera fährt von selbst, das Auto weicht aus und hupt.
import { W, H, IMG, INK, PAL, blit, shadow, makeCanvas } from '../art.js';
import { Actor, Hero, Chapter, clamp, lerp, rnd, pick } from '../engine.js';

/** Verdoppelt ein Sprite mit geglätteten Kanten (Scale2x), damit die Pixel gleich groß bleiben. */
export function scale2x(img) {
  const w = img.width, h = img.height;
  const [src, s] = makeCanvas(w, h);
  s.drawImage(img, 0, 0);
  const px = new Uint32Array(s.getImageData(0, 0, w, h).data.buffer);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : px[y * w + x]);
  const [c, g] = makeCanvas(src.width * 2, src.height * 2);
  const out = g.createImageData(w * 2, h * 2), o = new Uint32Array(out.data.buffer);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y), u = at(x, y - 1), r = at(x + 1, y), l = at(x - 1, y), d = at(x, y + 1), i = y * 4 * w + x * 2;
    o[i] = l === u && l !== d && u !== r ? u : p;
    o[i + 1] = u === r && u !== l && r !== d ? r : p;
    o[i + w * 2] = d === l && d !== r && l !== u ? l : p;
    o[i + w * 2 + 1] = r === d && r !== u && d !== l ? d : p;
  }
  g.putImageData(out, 0, 0);
  return c;
}

let cars = null;
const loadCars = () => (cars ??= { red: scale2x(IMG.car), traffic: [IMG.carBlue, IMG.carGreen, IMG.carCream].map(scale2x) });

const START = 56;                     // Platz des Autos auf dem Bildschirm
const LANES = [67, 91, 116, 139];     // Standlinie der Räder je Spur
const ROAD = { y0: 61, y1: 141 };
const V0 = 110, V1 = 190;             // Tempo am Anfang und am Ende (px/s)
const DIST = 6000;
const BRAKE = 230;                    // Bremsweg vor dem Ortsschild
const AHEAD = W + 26;                 // hier tauchen Hindernisse auf
const LINE = 5;                       // Münzen pro Gruppe
// Fahrplan: H Schlagloch, C Hütchen, I Igel, T Verkehr, B Blitzer, l/a Münzen (Reihe/Bogen), h Herz
const PLAN = ['l', 'H', 'H', 'T', 'Ha', 'C', 'I', 'TH', 'HC', 'Il', 'TH', 'hC', 'HH', 'Ta', 'CI', 'BTH', 'HC', 'IH', 'TCl', 'CCh', 'TH', 'HI', 'TH', 'CC', 'Ia', 'TH', 'HC'];
const COINS = PLAN.join('').replace(/[^la]/g, '').length * LINE;
const laneOf = (y) => LANES.reduce((b, l, i) => (Math.abs(l - y) < Math.abs(LANES[b] - y) ? i : b), 0);

function drawCar(g, a, wobble) {
  shadow(g, a.x, a.y - 1, 30);
  const turn = a.spin > 0 ? Math.cos((1 - a.spin / a.spinMax) * Math.PI * 4) : 1;
  const sx = Math.abs(turn) < 0.25 ? 0.25 * Math.sign(turn || 1) : turn;
  blit(g, a.img, a.x, a.y + 2 - a.z - wobble, {
    flip: true, rot: a.rot, sx: sx * a.sx, sy: a.sy, alpha: a.alpha,
    tint: a.flash > 0 && Math.floor(a.flash * 30) % 2 === 0 ? '#ffffff' : null,
  });
}

/** Das eigene Auto. rel ist die Position auf dem Bildschirm, x folgt aus der Kamera. */
class Car extends Hero {
  constructor(x, y) {
    super(x, y);
    Object.assign(this, { img: loadCars().red, rel: x, vx: 0, vy: 0, vz: 0, spin: 0, spinMax: 0.8, horn: 0, canAttack: false, engine: 0 });
  }
  control(game, dt) {
    const i = game.input, grip = this.spin > 0 ? 0.35 : 1;
    let dx = i.x, dy = i.y;
    const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    const k = 1 - Math.exp(-dt * 11);
    this.vx = lerp(this.vx, dx * 92 * grip, k);
    this.vy = lerp(this.vy, dy * 112 * grip, k);
    this.rel += this.vx * dt; this.y += this.vy * dt;
    if (this.rel < 30 || this.rel > 120) { this.rel = clamp(this.rel, 30, 120); this.vx = 0; }
    if (this.y < ROAD.y0 || this.y > ROAD.y1) { this.y = clamp(this.y, ROAD.y0, ROAD.y1); this.vy = 0; }
    if (i.pressed('a') || i.pressed('b')) game.scene.honk();
  }
  update(dt) {
    super.update(dt);
    this.horn = Math.max(0, this.horn - dt);
    this.spin = Math.max(0, this.spin - dt);
    this.rot = lerp(this.rot, clamp(this.vy * 0.0011 - this.vx * 0.0003, -0.14, 0.14), 1 - Math.exp(-dt * 14));
    this.z += this.vz * dt; this.vz -= 420 * dt;
    if (this.z <= 0) { this.z = 0; this.vz = this.vz < -60 ? -this.vz * 0.38 : 0; }
  }
  get wobble() { return this.engine && !this.z ? Math.floor(this.phase * (this.moving ? 1.6 : 6)) % 2 : 0; }
  draw(g) {
    this.alpha = !this.flash && this.inv > 0 && Math.floor(this.inv * 14) % 2 ? 0.45 : 1; // blinkt, ohne ganz zu verschwinden
    drawCar(g, this, this.wobble);
  }
}

/** Alles, was im Weg ist. hw/hh: halbe Grundfläche für Zusammenstöße; hh so groß, dass man nicht zwischen zwei Spuren durchrollen kann. */
class Thing extends Actor {
  constructor(kind, img, x, y, o) {
    super(img, x, y, { kind, bob: false, hw: 8, hh: 4, vx: 0, vy: 0, vz: 0, fly: false, hit: false, passed: false, spin: 0, spinMax: 0.8, ...o });
  }
  draw(g) {
    if (this.kind === 'hole') return; // liegt auf der Straße, siehe paint()
    if (this.kind === 'car') { drawCar(g, this, Math.floor(this.phase * 1.3) % 2); return; }
    shadow(g, this.x, this.y, this.img.width * 0.8);
    const hop = this.kind === 'hog' && !this.fly ? Math.floor(this.phase * (this.run ? 3 : 1)) % 2 : 0;
    blit(g, this.img, this.x, this.y - this.z - hop, { flip: this.flip, rot: this.rot });
  }
}

function drawHole(g, x, y) {
  x = Math.round(x); y = Math.round(y);
  const row = (dy, l, r, c) => { g.fillStyle = c; g.fillRect(x + l, y + dy, r - l, 1); };
  row(-6, -7, 6, '#3a3652'); row(-5, -11, 10, '#3a3652'); row(4, -8, 9, '#a59fc2'); row(3, -12, 13, '#8b86a6');
  row(-4, -13, 12, INK); row(-3, -14, 13, INK); row(-2, -14, 14, INK); row(-1, -14, 14, INK); row(0, -13, 14, INK); row(1, -12, 13, INK); row(2, -9, 10, INK);
  row(0, -9, 9, '#35294d'); row(1, -7, 8, '#35294d'); row(0, -4, 2, '#ec7a7c'); row(1, 0, 5, '#8c4a78'); // Pfütze im Abendrot
  g.fillStyle = '#3a3652';
  for (const [a, b, w] of [[-17, -2, 3], [-19, -3, 2], [14, 0, 3], [17, 1, 2], [-4, -8, 2], [-5, -9, 1], [7, 5, 3]]) g.fillRect(x + a, y + b, w, 1);
}

/** Grünstreifen von x0 bis x1 am unteren Rand, Enden abgerundet. */
function drawVerge(g, x0, x1, cam, open) {
  const a = Math.max(Math.floor(x0), cam), b = Math.min(Math.ceil(x1), cam + W);
  for (let x = a; x < b; x++) {
    const d = Math.min(open === 'left' ? 99 : x - x0, open === 'right' ? 99 : x1 - x);
    const top = 124 + Math.round(24 * Math.max(0, 1 - d / 40) ** 2) + (((x * 7) % 11) < 4 ? 1 : 0);
    if (top >= H) continue;
    g.fillStyle = '#c9b48f'; g.fillRect(x, top - 2, 1, 2);
    g.fillStyle = '#7fae4c'; g.fillRect(x, top, 1, 2);
    g.fillStyle = '#4f7f45'; g.fillRect(x, top + 2, 1, H - top);
    const s = (x * 7919) % 97;
    if (s < 22) { g.fillStyle = s < 13 ? '#3c6640' : '#7fae4c'; g.fillRect(x, top + 5 + (s % 12), 2, 1); }
    if (s === 40) { g.fillStyle = '#ffd91f'; g.fillRect(x, top + 7, 1, 1); }
    if (s === 55) { g.fillStyle = '#ffffff'; g.fillRect(x, top + 12, 1, 1); }
  }
}

export default class Ransbach extends Chapter {
  constructor(...args) {
    super(...args);
    this.world = 'road';
  }

  setup() {
    this.game.audio.music('ransbach');
    this.car = this.hero = this.add(new Car(this.checkpoint ? START : 112, 114));
    this.duck = this.add(new Actor(IMG.duck, 0, 0, { bob: false, shadow: false, data: { free: true } }));
    this.stats.coinsMax = COINS;
    this.mode = 'park';                  // park | drive | brake | done
    this.speed = 0; this.safe = 2; this.next = null; this.crashes = 0;
    this.things = []; this.rings = []; this.flashT = 0;
    this.smokeT = 0; this.dustT = 0; this.duckZ = 0; this.duckV = 0; this.riding = !!this.checkpoint;
    this.warned = false;
    this.props = [
      { x: 435, km: 6 }, { x: 1695, km: 4 }, { x: 3165, km: 3 }, { x: 4635, km: 1 },
    ];
    this.locked = true;
  }

  *script() {
    if (!this.checkpoint) yield* this.intro();
    this.checkpoint = this.game.checkpoint = 1; // Neustart überspringt den Dialog
    yield* this.drive();
    yield* this.arrive();
  }

  *intro() {
    const { car, duck } = this;
    const man = this.add(new Actor(IMG.hero, 66, 131, { speed: 62 }));
    duck.x = 40; duck.y = 133; duck.shadow = true; duck.bob = true;
    yield 0.9;
    yield* this.say('hero', 'Lasst uns nach Ransbach.');
    yield* this.say('duck', 'Quak.');
    yield* this.say('hero', 'Vorne ist voll. Du sitzt auf dem Dach.');
    yield* this.walk(man, 92, 121);
    this.game.audio.sfx('open');
    man.visible = false; car.sy = 0.86; car.sx = 1.08;
    this.game.burst(car.x - 8, car.y - 16, 6, ['#ffffff', PAL.d], { speed: 40 });
    yield 0.35;
    yield* this.walk(duck, car.x - 30, 128, 84);
    // Die Ente springt aufs Dach.
    this.game.audio.sfx('quack');
    duck.shadow = false; duck.bob = false; duck.flip = false;
    const [x0, y0, t0] = [duck.x, duck.y, this.t];
    yield () => {
      const k = Math.min(1, (this.t - t0) / 0.5), top = this.roof();
      duck.x = lerp(x0, top.x, k); duck.y = lerp(y0, top.y, k); duck.z = lerp(0, top.z, k) + Math.sin(k * Math.PI) * 22;
      return k >= 1;
    };
    this.riding = true; car.sy = 0.88; this.remove(man);
    this.game.audio.sfx('step');
    yield 0.3;
    yield* this.say('hero', `${this.game.key('move')}: lenken. ${this.game.key('a')}: hupen. Mehr kann der Wagen nicht.`);
  }

  *drive() {
    const { car, game } = this;
    car.engine = 1; car.sy = 0.85;
    game.audio.sfx('repair');
    for (let i = 0; i < 8; i++) this.smoke();
    yield 0.5;
    this.mode = 'drive'; this.locked = false; this.fighting = true;
    this.ease = car.rel > START; // zurückfallen lassen, sonst fehlt vorne die Sicht
    this.banner('Auf nach Ransbach!', 'Ausweichen, hupen, ankommen');
    let at = 90;
    for (const [i, row] of PLAN.entries()) {
      yield () => this.cam >= at;
      this.spawn(row);
      const p = i / PLAN.length;
      at += lerp(1.62, 1.2, p) * lerp(V0, V1, clamp(at / DIST, 0, 1));
    }
    yield () => this.cam >= DIST;
  }

  *arrive() {
    const { car, game } = this;
    this.locked = true; this.objective = ''; this.brakeV = Math.max(60, this.speed); this.mode = 'brake';
    this.end = DIST + BRAKE;
    yield () => this.mode === 'done';
    car.engine = 0; car.rot = 0.05;
    this.fighting = false;
    game.audio.sfx('win');
    for (let i = 0; i < 3; i++) { game.burst(car.x - 40 + i * 40, 88, 14, [PAL[5], PAL[2], PAL[7], '#ffffff'], { speed: 80 }); yield 0.18; }
    this.duck.shout('Quak!', 1.2); game.audio.sfx('quack'); this.duckV = 90;
    yield 1.1;
    yield* this.say('hero', 'Ransbach. Hab ich mir größer vorgestellt.');
    yield* this.say('duck', 'Quak.');
    yield* this.say('hero', this.crashes ? 'Das mit den Beulen war vorher schon.' : 'Kein Kratzer. Das glaubt uns wieder keiner.');
    yield* this.say('hero', 'Da drüben ist ein Theater. Da brennt noch Licht.');
    yield 0.3;
  }

  // Stellschrauben, die der Bonusmodus überschreibt
  get dusk() { return clamp(this.cam / DIST, 0, 1); } // 0 Abendrot, 1 fast Nacht
  cruise() { return lerp(V0, V1, this.dusk); }

  // ---- Strecke ----
  /** Verkehr, der noch vor dem Auto fährt. */
  traffic() { return this.things.filter((a) => a.kind === 'car' && !a.leaving && a.x > this.car.x - 34); }
  put(kind, img, x, y, o) { const a = this.add(new Thing(kind, img, x, y, o)); this.things.push(a); return a; }

  /** Setzt eine Reihe. Eine Spur (safe) bleibt immer frei und ist von der vorherigen aus erreichbar. */
  spawn(row) {
    const x = this.cam + AHEAD, has = (c) => row.includes(c), all = [0, 1, 2, 3];
    const busy = this.traffic().map((a) => a.lane);
    let mine = null;
    if (has('T') && busy.length < 2) {
      const opts = all.filter((l) => !busy.includes(l) && l !== this.next);
      const here = laneOf(this.car.y);
      mine = opts.includes(here) && Math.random() < 0.7 ? here : pick(opts);
      busy.push(mine);
    }
    const free = all.filter((l) => !busy.includes(l));
    const near = free.filter((l) => Math.abs(l - this.safe) <= 1);
    this.safe = free.includes(this.next) ? this.next : pick(near.length ? near : free);
    this.next = null;
    const y = LANES[this.safe];
    if (mine !== null) {
      this.put('car', pick(loadCars().traffic), x + 10, LANES[mine], { lane: mine, vx: this.cruise() * rnd(0.46, 0.54), hw: 14, hh: 8 });
      if (!this.warned) { this.warned = true; this.hintUntil = this.t + 4; }
    }
    const block = all.filter((l) => l !== this.safe && !busy.includes(l)).sort(() => Math.random() - 0.5);
    const here = block.indexOf(laneOf(this.car.y)); // gern mal genau vor die Nase
    if (here >= 0 && Math.random() < 0.6) block.push(...block.splice(here, 1));
    for (const c of row) {
      if (!'HCI'.includes(c) || !block.length) continue;
      const l = block.pop(), ly = LANES[l];
      if (c === 'H') this.put('hole', IMG.clod, x + rnd(-8, 8), ly - 2, { hw: 11, hh: 8 });
      if (c === 'C') for (const [dx, dy] of [[-9, 4], [0, -3], [9, 3]]) this.put('cone', IMG.cone, x + dx, ly + dy - 1, { hw: 4, hh: 7 });
      if (c === 'I') {
        const dir = l > this.safe ? 1 : -1; // läuft von der freien Spur weg
        this.put('hog', IMG.hedgehog, x, ly - dir * 6, { vy: dir * 7, vx: 3, hw: 6, hh: 7 });
      }
    }
    if (has('l')) for (let i = 0; i < LINE; i++) this.coin('coin', x - 28 + i * 14, y);
    if (has('a')) {
      const to = pick(free.filter((l) => Math.abs(l - this.safe) === 1)) ?? this.safe;
      for (let i = 0; i < LINE; i++) {
        const k = i / (LINE - 1), bow = to === this.safe ? Math.sin(k * Math.PI) * 8 : 0;
        this.coin('coin', x + 26 + i * 16, lerp(y, LANES[to], k * k * (3 - 2 * k)) - bow);
      }
      this.next = to;
    }
    if (has('h')) this.coin('heart', x + 20, y);
    if (has('B')) this.props.push({ x: Math.ceil(x / 210) * 210 + 60, blitz: true });
  }
  /** Wie drop(), aber die Gesamtzahl steht schon fest. */
  coin(kind, x, y) { this.pickups.push({ kind, x, y: y - 2, t: x * 0.03 }); }

  honk() {
    const { car, game } = this;
    if (car.horn > 0) return;
    car.horn = 0.8; car.sx = 1.12; car.sy = 0.9;
    this.duck.shout(pick(['Möp!', 'Möp!', 'Möp möp!']), 0.7); // Blase über der Ente, sonst verdeckt sie sie
    game.audio.sfx('horn');
    this.rings.push({ t: 0 }, { t: -0.09 }, { t: -0.18 });
    for (const a of this.things) {
      const dx = a.x - car.x, dy = Math.abs(a.y - car.y);
      if (a.fly || dx < -6 || dx > 150) continue;
      if (a.kind === 'hog' && !a.run && dy < 34) {
        a.run = true; a.vy = (a.y >= car.y ? 1 : -1) * 78; a.vx = 26; a.vz = 60; a.shout(pick(['Ja doch!', 'Hetz nicht!', 'Huch!']), 0.9);
      }
      if (a.kind === 'car' && dy < 19 && !a.leaving) this.hurry(a);
    }
  }
  /** Der Schleicher gibt Gas. Er wechselt nicht die Spur, sonst nähme er oft die einzige freie. */
  hurry(a) {
    a.leaving = true; a.vx = Math.max(a.vx, this.speed) + 90;
    a.sy = 0.88;
    a.shout(pick(['Ist ja gut!', 'Drängler!', 'Ja, ja!', 'Frechheit!', 'Ich fahre 80!']), 1.1);
  }

  crash(a) {
    const { car, game } = this;
    if (!this.hurt()) return;
    this.crashes++;
    this.duckV = 130; game.audio.sfx('crash');
    const x = (a.x + car.x) / 2;
    if (a.kind === 'hole') {
      car.vz = 105; car.sy = 0.75; this.speed *= 0.7;
      game.float('Rumms!', car.x, car.y - 34, '#ffb98a');
    } else {
      car.spinMax = car.spin = a.kind === 'car' ? 0.9 : 0.55; car.vz = a.kind === 'car' ? 95 : 60;
      this.speed *= a.kind === 'car' ? 0.4 : 0.6;
      game.float(a.kind === 'car' ? 'Blechschaden!' : a.kind === 'hog' ? 'Aua!' : 'Klonk!', x, car.y - 34, '#ffb98a');
      game.burst(x, a.y - 8, 14, ['#ffffff', PAL[5], PAL[4], PAL.b], { speed: 100 });
    }
    if (a.kind === 'car') { a.vx += 50; a.flash = 0.2; a.vz = 60; a.shout(pick(['Mein Lack!', 'Versicherung?!', 'Also bitte!']), 1.2); }
    if (a.kind === 'cone') for (const o of this.things) if (o.kind === 'cone' && Math.abs(o.x - a.x) < 24 && Math.abs(o.y - a.y) < 12) this.launch(o);
    if (a.kind === 'hog') { this.launch(a); a.shout('Unverschämt!', 1.2); }
  }
  launch(a) { a.fly = true; a.vx = this.cruise() + rnd(10, 90); a.vz = rnd(110, 180); a.vy = rnd(-26, 26); a.turn = rnd(9, 16); }

  // ---- Bild für Bild ----
  roof() { return { x: this.car.x - 5, y: this.car.y + 0.5, z: 27 + this.car.z + this.car.wobble }; }
  smoke(big = 1) {
    const c = this.car;
    this.game.particles.push({ x: c.x - 16, y: c.y - rnd(3, 6), vx: this.speed * 0.45 - rnd(8, 30), vy: rnd(-16, -4), g: -8, life: rnd(0.25, 0.6), c: pick(['#cfc8dc', '#a59fc2', '#efe9f4']), size: Math.random() < 0.5 * big ? 3 : 2 });
  }

  tick(dt) {
    const { car, duck, game } = this, before = this.cam;
    if (this.ease) { car.rel = Math.max(START, car.rel - 60 * dt); this.ease = car.rel > START && this.mode === 'drive'; }
    if (this.mode === 'drive') {
      const want = this.cruise();
      this.speed = Math.min(want, this.speed + dt * (car.spin > 0 ? 40 : 120));
      this.cam += this.speed * dt;
    } else if (this.mode === 'brake') {
      const left = this.end - this.cam;
      this.speed = Math.max(10, this.brakeV * Math.sqrt(clamp(left / BRAKE, 0, 1)));
      this.cam = Math.min(this.end, this.cam + this.speed * dt);
      const k = 1 - Math.exp(-dt * 2.6);
      car.vx = car.vy = 0;
      car.rel = lerp(car.rel, 84, k); car.y = lerp(car.y, 114, k);
      if (this.cam >= this.end) { this.mode = 'done'; this.speed = 0; }
    }
    if (this.mode !== 'park') car.x = this.cam + car.rel;
    for (const f of game.floats) f.x += this.cam - before; // Schrift fährt mit, sonst staut sie sich am Rand

    // Ente auf dem Dach
    if (this.riding) {
      this.duckZ += this.duckV * dt; this.duckV -= 420 * dt;
      if (this.duckZ <= 0) { this.duckZ = 0; this.duckV = 0; }
      const r = this.roof();
      duck.x = r.x; duck.y = r.y; duck.z = r.z + this.duckZ;
      duck.rot = car.spin > 0 ? Math.sin(car.spin * 20) * 0.4 : lerp(0, -0.16, this.speed / V1) + Math.sin(this.t * 9) * 0.04;
      duck.visible = true;
    }

    // Auspuff und Staub
    if (car.engine) {
      this.smokeT -= dt; this.dustT -= dt;
      if (this.smokeT <= 0) { this.smokeT = this.mode === 'drive' ? 0.07 : 0.12; this.smoke(); }
      if (this.dustT <= 0 && this.speed > 40 && !car.z) {
        this.dustT = Math.abs(car.vy) > 40 || car.spin > 0 || this.mode === 'brake' ? 0.03 : 0.1;
        game.particles.push({ x: car.x + pick([-10, 9]), y: car.y, vx: rnd(-20, 10), vy: rnd(-22, -4), g: 60, life: rnd(0.15, 0.4), c: pick(['#8b86a6', '#6f6a8c']), size: pick([1, 2]) });
      }
    }

    for (const a of this.things) this.stepThing(a, dt);
    const gone = this.things.filter((a) => a.x < this.cam - 50 || a.x > this.cam + W + 200 || a.y < 30 || a.y > H + 24);
    if (gone.length) {
      this.things = this.things.filter((a) => !gone.includes(a));
      this.actors = this.actors.filter((a) => !gone.includes(a));
    }
    this.pickups = this.pickups.filter((p) => p.x > this.cam - 20);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.45);

    // Blitzer
    this.flashT = Math.max(0, this.flashT - dt);
    for (const p of this.props) if (p.blitz && !p.done && car.x > p.x - 12) {
      p.done = true; this.flashT = game.calm ? 0 : 0.22; game.audio.sfx('click');
      game.float('Bitte lächeln!', p.x + 24, 34, '#ffffff');
    }
    this.objective = this.hintUntil > this.t && !this.locked ? `Schleicher voraus! ${game.key('a')}: Hupe` : '';
  }

  stepThing(a, dt) {
    const { car } = this;
    if (a.fly) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; a.vz -= 420 * dt; a.rot += a.turn * dt;
      if (a.z < 0) { a.z = 0; a.vz = Math.abs(a.vz) * 0.5; a.vx *= 0.6; a.turn *= 0.6; }
      return;
    }
    a.x += a.vx * dt;
    if (a.vz || a.z) { a.z += a.vz * dt; a.vz -= 420 * dt; if (a.z <= 0) { a.z = 0; a.vz = 0; } }
    if (a.kind === 'car') {
      const dy = LANES[a.lane] - a.y, s = Math.min(Math.abs(dy), 78 * dt);
      a.y += Math.sign(dy) * s;
      a.rot = lerp(a.rot, Math.sign(dy) * (Math.abs(dy) > 2 ? 0.1 : 0), 1 - Math.exp(-dt * 12));
      if (!a.passed && a.x < car.x - 20) {
        a.passed = true;
        if (!a.hit && Math.abs(a.y - car.y) < 21) this.score(30, a.x, a.y - 30, 'Knapp!', '#ffffff');
      }
    } else a.y += a.vy * dt;
    if (a.hit || this.mode !== 'drive' || car.z > 8) return;
    if (Math.abs(a.x - car.x) < a.hw + 13 && Math.abs(a.y - 1 - (car.y - 2)) < a.hh + 5) {
      if (car.inv <= 0) { a.hit = true; this.crash(a); }
    }
  }

  get coinValue() { return 50; }
  /** Münzen einer Reihe zählen in einer Zahl neben dem Auto hoch. */
  collect(p) {
    if (p.kind !== 'coin') { super.collect(p); return; }
    const { car, game } = this, n = this.coinValue;
    this.stats.coins++; this.score(n);
    game.audio.sfx('coin'); game.burst(p.x, p.y - 6, 6, [PAL[5], '#ffffff']);
    if (!game.floats.includes(this.sum)) { this.sum = { n: 0, color: '#ffd91f' }; game.floats.push(this.sum); }
    this.sum.n += n;
    Object.assign(this.sum, { text: `+${this.sum.n}`, x: car.x + 32, y: car.y - 12, life: 0.9 });
  }
  stepPickups(dt) {
    const c = this.car;
    this.pickups = this.pickups.filter((p) => {
      p.t += dt;
      if (this.mode !== 'drive' || Math.abs(c.x - p.x) > 20 || Math.abs(c.y - p.y) > 12) return true;
      this.collect(p);
      return false;
    });
  }

  // ---- Zeichnen ----
  paint(g) {
    const cam = Math.round(this.cam);
    drawVerge(g, -200, 226, cam, 'left');
    if (!this.endless) drawVerge(g, DIST + W + 46, DIST + W + 900, cam, 'right');
    // Laternen und Schilder hinter der Leitplanke
    for (let x = Math.floor((cam - 40) / 210) * 210 + 120; x < cam + W + 40; x += 210) {
      g.fillStyle = '#35294d'; g.fillRect(x, 16, 2, 25); g.fillRect(x, 15, 11, 2);
      g.fillStyle = '#fff0b8'; g.fillRect(x + 8, 17, 4, 2);
      g.fillStyle = 'rgba(255,240,184,.16)'; g.fillRect(x + 5, 19, 10, 5); g.fillRect(x + 2, 24, 16, 7); g.fillRect(x - 1, 31, 22, 8);
    }
    for (const p of this.props) {
      if (p.x < cam - 60 || p.x > cam + W + 60) continue;
      if (p.blitz) {
        g.fillStyle = INK; g.fillRect(p.x - 1, 34, 4, 10); g.fillRect(p.x - 6, 18, 14, 17);
        g.fillStyle = '#a4839f'; g.fillRect(p.x - 5, 19, 12, 15);
        g.fillStyle = INK; g.fillRect(p.x - 3, 21, 6, 5);
        g.fillStyle = p.done ? '#ffffff' : '#f0313a'; g.fillRect(p.x - 3, 28, 6, 4);
      } else {
        g.fillStyle = INK; g.fillRect(p.x - 20, 32, 3, 9); g.fillRect(p.x + 17, 32, 3, 9); g.fillRect(p.x - 31, 21, 62, 12);
        g.fillStyle = PAL[5]; g.fillRect(p.x - 30, 22, 60, 10);
      }
    }
    for (const a of this.things) if (a.kind === 'hole') drawHole(g, a.x, a.y);
    if (this.mode !== 'park' && this.mode !== 'done') this.beam(g, this.car);
    for (const a of this.things) if (a.kind === 'car') this.beam(g, a);
    if (this.end) this.townSign(g);
  }
  /** Scheinwerferkegel, zum Rand hin gerastert. */
  beam(g, a) {
    if (a.spin > 0 || a.z > 2) return;
    const x = Math.round(a.x) + 14, y = Math.round(a.y) - 7, k = 0.1 + 0.14 * this.dusk;
    for (let i = 0; i < 48; i++) {
      if (i % 12 === 0) g.fillStyle = `rgba(255,240,170,${k * (1 - i / 60)})`;
      const h = 2 + i * 0.2;
      g.fillRect(x + i, Math.round(y - h + i * 0.09), 1, Math.round(h * 2));
    }
  }
  townSign(g) {
    const x = this.end + 192;
    shadow(g, x - 28, 131, 8); shadow(g, x + 28, 131, 8);
    g.fillStyle = INK; g.fillRect(x - 30, 98, 4, 33); g.fillRect(x + 26, 98, 4, 33);
    g.fillStyle = '#a59fc2'; g.fillRect(x - 29, 98, 2, 32); g.fillRect(x + 27, 98, 2, 32);
    g.fillStyle = INK; g.fillRect(x - 40, 75, 80, 36); g.fillRect(x - 41, 76, 82, 34);
    g.fillStyle = PAL[5]; g.fillRect(x - 40, 76, 80, 34);
    g.fillStyle = INK; g.fillRect(x - 38, 78, 76, 30);
    g.fillStyle = PAL[5]; g.fillRect(x - 37, 79, 74, 28);
    g.fillStyle = '#fff29a'; g.fillRect(x - 37, 79, 74, 1);
  }

  paintOver(g) {
    const cam = Math.round(this.cam);
    // Es wird langsam Abend.
    g.fillStyle = `rgba(38,20,78,${0.17 * this.dusk})`; g.fillRect(0, 0, W, H);
    // Fahrtwind
    if (this.speed > 125 && !this.game.calm) {
      const n = Math.round((this.speed - 115) / 7);
      for (let i = 0; i < n; i++) {
        const len = 14 + (i % 4) * 8, sp = 1.5 + (i % 3) * 0.35;
        const x = W + 40 - ((this.cam * sp + i * 97) % (W + 90)), y = 52 + ((i * 41) % 88);
        g.fillStyle = `rgba(255,246,234,${0.1 + (i % 3) * 0.05})`; g.fillRect(Math.round(x), y, len, 1);
      }
    }
    // Schallwellen der Hupe
    const c = this.car;
    for (const r of this.rings) {
      if (r.t <= 0) continue;
      const rad = 10 + r.t * 230;
      g.fillStyle = `rgba(255,255,255,${0.95 * (1 - r.t / 0.45)})`;
      for (let a = -0.62; a <= 0.62; a += 1.1 / rad) g.fillRect(Math.round(c.x - cam + 8 + Math.cos(a) * rad), Math.round(c.y - 10 + Math.sin(a) * rad * 0.8), 2, 2);
    }
    if (this.flashT > 0) { g.fillStyle = `rgba(255,255,255,${this.flashT * 2.4})`; g.fillRect(0, 0, W, H); }
    if (this.fighting) this.progress(g);
  }
  progress(g) {
    const x0 = 80, w = 74, x = x0 + Math.round(w * clamp(this.cam / DIST, 0, 1));
    g.fillStyle = INK; g.fillRect(x0 - 2, 9, w + 4, 6);
    g.fillStyle = '#4b3a5c'; g.fillRect(x0 - 1, 10, w + 2, 4);
    g.fillStyle = PAL[4]; g.fillRect(x0 - 1, 10, x - x0 + 1, 4);
    g.fillStyle = PAL[5]; g.fillRect(x0 - 1, 10, x - x0 + 1, 2);
    blit(g, IMG.car, x, 18, { flip: true });
  }

  hud() { this.game.text('Ransbach', 167, 11.5, { size: 7, align: 'left', color: '#ffe98a' }); }
  labels() {
    const { game, cam } = this;
    for (const p of this.props) if (!p.blitz && p.x > cam - 60 && p.x < cam + W + 60) game.text(p.text ?? `Ransbach ${p.km} km`, p.x - cam, 27.4, { size: 7, color: INK, outline: null });
    if (this.end) {
      const x = this.end + 192 - cam;
      game.text('Ransbach', x, 90, { size: 14.5, color: INK, outline: null });
      game.text('Westerwaldkreis', x, 101, { size: 6.5, color: INK, outline: null });
    }
  }

  overlay() { if (this.fighting && !this.game.dialog.active) this.hud(); }

  result() {
    return [
      { text: 'In Ransbach angekommen', ok: true },
      { text: 'Mindestens 20 Münzen eingesammelt', ok: this.stats.coins >= 20 },
      { text: 'Kein einziger Unfall', ok: this.crashes === 0 },
    ];
  }
}
