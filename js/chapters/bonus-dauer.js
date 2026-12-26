// Bonus: Dauerparieren. Der Garten ohne Ende, es zählt, wie viele Maulwürfe man schafft.
import Garten from './2-garten.js';
import { W } from '../art.js';

export default class Dauer extends Garten {
  constructor(game) {
    super(game, 1); // 1: alle stehen schon bereit, kein Dialog
    this.streak = 0;
  }
  // Wird schneller, bleibt aber parierbar.
  get pace() { return Math.min(20, this.taught * 0.6); }
  get gap() { return Math.max(0.46, 0.6 - this.taught * 0.005); }
  get heartLimit() { return -1; } // Herzen gibt es nur als Belohnung
  get factor() { return Math.min(5, 1 + Math.floor(this.streak / 5)); }

  setup() {
    super.setup();
    this.hero.max = this.hero.hp = 3;
  }
  *script() {
    this.locked = true;
    yield 0.6;
    this.locked = false; this.fighting = true;
    this.banner('Dauerparieren', 'Drei Herzen. Kein Ende.', 2);
    this.showGoal();
    this.shoutAt = this.t + 8;
    yield 1;
    for (;;) {
      const want = this.taught < 3 ? 1 : this.taught < 10 ? 2 : this.taught < 30 ? 3 : 4;
      if (this.hills.filter((h) => h.busy && !h.dizzy && h.goal).length < want) this.wake();
      yield 0.45;
    }
  }
  showGoal() { this.objective = `Maulwürfe: ${this.taught}`; }

  teach(h) {
    const { game, hero } = this;
    super.teach(h);
    game.checkpoint = 0;
    this.streak++;
    if (this.factor > 1) this.score(100 * (this.factor - 1));
    if (this.streak % 5 === 0 && this.factor <= 5 && this.streak <= 20) game.audio.sfx('charge');
    if (this.taught % 10 === 0) {
      this.heinz.bubble = this.boy.bubble = null;
      this.banner(`${this.taught} Maulwürfe!`, hero.hp < hero.max ? 'Dafür gibt es ein Herz' : 'Heinz ist gerührt', 1.6);
      if (hero.hp < hero.max && !this.pickups.length) this.drop('heart', hero.x > 146 ? 116 : 176, 124);
    }
  }
  hurt(n) {
    const hit = super.hurt(n);
    if (hit) this.streak = 0;
    return hit;
  }
  overlay() {
    super.overlay();
    if (this.factor > 1 && !this.game.dialog.active) this.game.text(`Serie ${this.streak}  ×${this.factor}`, W - 8, 10, { size: 9, align: 'right', color: '#ffd91f' });
  }
}
