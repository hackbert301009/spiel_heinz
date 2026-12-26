// Bonus: Endlosfahrt. Die Straße nach Ransbach hört nicht auf, es zählt, wie weit man kommt.
import Ransbach from './3-ransbach.js';
import { W } from '../art.js';
import { clamp, lerp, pick } from '../engine.js';

const SIGNS = ['Ransbach 6 km', 'Ransbach 7 km', 'Umleitung', 'Ransbach 6 km', 'Gleich da', 'Ransbach 9 km', 'Fast da', 'Ransbach 6 km'];
const SIGN_GAP = 1890;                // Abstand der Schilder, passend zu den Laternen
const MILE = 500;                     // alle 500 Meter wird gefeiert, ab 3000 gibt es nur noch jedes zweite Mal ein Herz
const TOP = 16000;                    // bis hier (px) wird es zügig schwerer, danach nur noch langsam schneller
const EASY = ['H', 'C', 'Hl', 'I', 'T', 'Ha', 'Cl'];
const MID = ['TH', 'HC', 'Il', 'HH', 'Ta', 'CI', 'IH', 'TCl', 'Ca', 'BTH'];
const HARD = ['TH', 'HC', 'TCl', 'CCH', 'HI', 'THl', 'CC', 'Ia', 'HHl', 'TI', 'BTC', 'HCa'];

export default class Fahrt extends Ransbach {
  constructor(game) {
    super(game, 1); // 1: sofort im Auto, kein Dialog
    this.endless = true;
    this.streak = 0; this.miles = 0; this.signs = 0; this.last = null;
  }
  get meters() { return Math.floor(this.cam / 10); }
  get level() { return clamp(this.cam / TOP, 0, 1); }
  get factor() { return Math.min(5, 1 + Math.floor(this.streak / 10)); }
  // Aus Abend wird Nacht und wieder Abend.
  get dusk() { return 1 - Math.cos((this.cam / 12000) * Math.PI); }
  cruise() { return lerp(110, 225, this.level) + 40 * clamp((this.cam - TOP) / 30000, 0, 1); }

  setup() {
    super.setup();
    this.stats.coinsMax = 0;
    this.props = [];
    this.hero.max = this.hero.hp = 3;
  }
  *script() {
    const { car, game } = this;
    game.checkpoint = 0;
    this.locked = true;
    car.engine = 1; car.sy = 0.85;
    game.audio.sfx('repair');
    for (let i = 0; i < 8; i++) this.smoke();
    yield 0.5;
    this.mode = 'drive'; this.locked = false; this.fighting = true;
    this.banner('Endlosfahrt', 'Drei Herzen. Kein Ransbach.', 2);
    for (let at = 90; ;) {
      yield () => this.cam >= at;
      this.spawn(this.row());
      at += lerp(1.6, 1.12, this.level) * this.cruise();
    }
  }
  row() {
    const list = this.cam < 1800 ? EASY : this.cam < 7000 ? MID : HARD;
    this.last = pick(list.filter((r) => r !== this.last));
    if (!this.heart) return this.last;
    this.heart = false;
    return `${this.last.replace(/[la]/g, '')}h`;
  }

  tick(dt) {
    super.tick(dt);
    if (this.cam > this.signs * SIGN_GAP) {
      this.props = this.props.filter((p) => p.x > this.cam - 60);
      this.props.push({ x: this.signs * SIGN_GAP + 435, text: SIGNS[this.signs % SIGNS.length] });
      this.signs++;
    }
    const miles = Math.floor(this.meters / MILE), { hero, game } = this;
    if (miles > this.miles) {
      this.miles = miles;
      this.heart = hero.hp < hero.max && (miles <= 6 || miles % 2 === 0);
      this.banner(`${(miles * MILE).toLocaleString('de-DE')} Meter!`, this.heart ? 'Dafür gibt es ein Herz' : 'Und immer noch nicht da', 1.6);
      game.audio.sfx('charge');
    }
  }
  get coinValue() { return 50 * this.factor; }
  collect(p) {
    if (p.kind === 'coin') this.streak++;
    super.collect(p);
    if (p.kind === 'coin' && this.streak % 10 === 0 && this.streak <= 40) this.game.audio.sfx('perfect');
  }
  hurt(n) {
    const hit = super.hurt(n);
    if (hit) this.streak = 0;
    return hit;
  }

  progress() {} // kein Ziel, kein Balken
  hud() {
    const { game } = this;
    game.text(`${this.meters.toLocaleString('de-DE')} m`, W / 2, 10, { size: 11, color: '#ffffff' });
    if (this.factor > 1) game.text(`Serie ${this.streak}  ×${this.factor}`, W - 8, 10, { size: 9, align: 'right', color: '#ffd91f' });
  }
}
