// Webseite: lebende Pixelbänder hinter jedem Abschnitt, kleine Szenen und die Figurenreihe.
import { H, IMG, INK, PAL, blit, drawWorld, makeCanvas, paint, shadow } from './art.js';
import { Actor, CAST, Hero, clamp, lerp } from './engine.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

const STAR = [
  '......ff......', '.....f55f.....', '.....f55f.....', '....f5555f....', 'fffff5555fffff', 'f551555555555f', '.f5155555554f.',
  '..f55555554f..', '...f555554f...', '...f555554f...', '..f55555554f..', '..f5544f554f..', '.f544ff.ff44f.', '.fff......fff.',
];
export const ICON = {
  star: paint(STAR),
  starEmpty: paint(STAR, { 5: '#d9c9bd', 1: '#d9c9bd', 4: '#c9b6aa', f: '#8b7a86' }),
  lock: paint(['...fffff...', '..f.....f..', '..f.....f..', '..f.....f..', 'fffffffffff', 'f555555555f', 'f5555f5555f', 'f5555f5555f', 'f444444444f', 'fffffffffff']),
};
/** Kopie eines Sprites als eigenes Canvas fürs Dokument; `size` = CSS-Pixel je Bildpunkt. */
export function spriteEl(img, size = 3) {
  const [c, g] = makeCanvas(img.width, img.height);
  g.drawImage(img, 0, 0);
  c.style.width = `${img.width * size}px`;
  c.setAttribute('aria-hidden', 'true');
  return c;
}

// ---- Farbtausch: aus der Stadt bei Tag wird die Stadt bei Nacht ----
const rgba = (hex) => { const n = parseInt(hex.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; };
const swapMap = (o) => new Map(Object.entries(o).map(([a, b]) => [rgba(a), rgba(b)]));
const NIGHT = swapMap({
  '#4db4ec': '#17123f', '#66c4f2': '#241a57', '#84d3f6': '#3b2a72', '#a5e1fa': '#5e3f88', '#c4eefc': '#8f5795',
  '#ffffff': '#8878c4', '#f4f9ff': '#6a5aa8', '#dcebfa': '#544690', '#a9bfe0': '#3a3172', '#6f7fb8': '#251d4b', '#ffe59a': '#ffd76a',
  '#6ccb4d': '#2b6157', '#58b542': '#23524e', '#8fe060': '#397566', '#a5ea6a': '#468a6f', '#ffd91f': '#8878c4', '#ff93c4': '#8878c4',
});
// Abspann: fast nur noch Umrisse, damit der Text davor lesbar bleibt.
const LATE = swapMap({
  '#4db4ec': '#100b24', '#66c4f2': '#130d2a', '#84d3f6': '#160f30', '#a5e1fa': '#1a1237', '#c4eefc': '#1f153f',
  '#ffffff': '#1d1539', '#f4f9ff': '#1a1235', '#dcebfa': '#181031', '#a9bfe0': '#150e2b', '#6f7fb8': '#110a22', '#ffe59a': '#4d3f3c',
  '#6ccb4d': '#1f4644', '#58b542': '#1a3b3c', '#8fe060': '#28544e', '#a5ea6a': '#2f6156', '#ffd91f': '#4b5f80', '#ff93c4': '#4b5f80',
});
function swapColors(g, w, h, map) {
  const data = g.getImageData(0, 0, w, h), px = new Uint32Array(data.data.buffer);
  let from = -1, to = 0;
  for (let i = 0; i < px.length; i++) {
    if (px[i] !== from) { from = px[i]; to = map.get(from) ?? from; }
    px[i] = to;
  }
  g.putImageData(data, 0, 0);
}

// ---- Schauspieler: jede Figur wird je Bild gestellt, nicht simuliert ----
const cast = new Map();
/** Stellt eine Figur hin und zeichnet sie. o: { flip, moving, z, sx, sy, rot, alpha, swing } */
function put(g, t, key, x, y, o = {}) {
  let a = cast.get(key);
  if (!a) cast.set(key, (a = key === 'hero' ? new Hero(0, 0) : new Actor(IMG[key], 0, 0)));
  Object.assign(a, { x, y, z: 0, flip: false, sx: 1, sy: 1, rot: 0, alpha: 1, swing: -1, bob: true, shadow: true }, o);
  a.moving = !!o.moving;
  a.phase = t * (a.moving ? 9 : 2);
  a.draw(g);
}
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const arc = (p, height) => Math.sin(clamp(p, 0, 1) * Math.PI) * height;
/** Hin und her zwischen a und b, mit Verschnaufpause an den Enden. */
function stroll(t, a, b, speed, rest = 1.4) {
  const run = Math.max(0.1, (b - a) / speed), cycle = 2 * (run + rest);
  const k = ((t % cycle) + cycle) % cycle;
  if (k < run) return { x: a + k * speed, flip: false, moving: true };
  if (k < run + rest) return { x: b, flip: false, moving: false };
  if (k < 2 * run + rest) return { x: b - (k - run - rest) * speed, flip: true, moving: true };
  return { x: a, flip: true, moving: false };
}
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
/** Kleine Splitter, die ab p=0 auseinanderfliegen. */
function sparks(g, x, y, p, colors, n = 8, reach = 16) {
  if (p <= 0 || p >= 1) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4, r = reach * (0.5 + (i * 37 % 10) / 20) * Math.sqrt(p);
    box(g, colors[i % colors.length], x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 + p * p * 10, p < 0.5 ? 2 : 1, p < 0.5 ? 2 : 1);
  }
}
function goldRim(g, img, x, y, rot) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blit(g, img, x + dx, y + dy, { rot, tint: '#ffe98a' });
  blit(g, img, x, y, { rot });
}

// ---- Szenen. v: { t, x0, x1 (freie Breite), mid, y (Weltzeile -> Bildzeile), w, h, say(text, x, y) } ----
const SCENES = {
  hero(g, v) {
    const { t, y } = v, a = v.x0 + 26, b = v.x1 - 16;
    const span = v.w + 60, hx = v.w + 24 - ((t * 17 + span * 0.72) % (span + 40));
    put(g, t, 'heinz', hx, y(97), { flip: true, moving: true });
    if (hx > 30 && hx < v.w - 30 && t % 14 > 8 && t % 14 < 11) v.say('Du musst parieren!', hx, y(97) - 20);
    const h = stroll(t, a, b, 24), d = stroll(t - 32 / 24, a + 16, b - 16, 24, 1.4 + 32 / 24); // Ente wartet mit Abstand
    const hop = v.band.quak ? arc((performance.now() - v.band.quak) / 380, 12) : 0;
    put(g, t, 'hero', h.x, y(120), h);
    put(g, t, 'duck', d.x, y(124), { ...d, z: hop });
    v.band.duckAt?.(d.x, y(124) - hop);
  },
  pc(g, v) {
    const { y, mid } = v, k = v.t % 11, px = mid + 6, at = px - 17;
    const fixed = k > 4.55 && k < 7.4;
    const near = k < 2 ? lerp(v.x0 - 24, at, seg(k, 0, 2)) : k > 8.6 ? lerp(at, v.x0 - 24, seg(k, 8.6, 10.6)) : at;
    const moving = k < 2 || (k > 8.6 && k < 10.6);
    const blow = [2.6, 3.4, 4.2].find((s) => k >= s && k < s + 0.6);
    const lit = fixed || (k * 9 | 0) % 5 === 0;
    const glow = fixed ? [36, 156, 163] : [240, 49, 58];
    if (lit) for (const [r, al] of [[34, 0.12], [24, 0.16], [14, 0.2]]) {
      g.fillStyle = `rgba(${glow},${al})`;
      g.fillRect(Math.round(px - r), Math.round(y(112) - r * 0.18), r * 2, Math.round(r * 0.5));
      g.fillRect(Math.round(px - r + 4), Math.round(y(112) - r * 0.3), r * 2 - 8, Math.round(r * 0.74));
    }
    put(g, v.t, 'cig', mid + 33, y(106), { flip: true, z: fixed ? Math.abs(Math.sin(k * 7)) * 5 : 0 });
    put(g, v.t, 'box', mid + 51, y(110), { bob: false });
    const shaken = blow !== undefined ? Math.sin((k - blow) * 60) * 2 * (1 - (k - blow) / 0.6) : 0;
    put(g, v.t, fixed ? 'pc' : 'pcBroken', px + shaken, y(112), { bob: false, z: fixed ? arc((k - 4.55) / 0.4, 8) : 0 });
    if (!lit) box(g, '#5c406c', px - 3, y(112) - 12, 6, 1);
    put(g, v.t, 'duck', near - 18, y(116), { flip: k > 8.6, moving });
    put(g, v.t, 'hero', near, y(114), { flip: k > 8.6, moving, swing: blow !== undefined && k - blow < 0.26 ? k - blow : -1 });
    if (blow !== undefined) sparks(g, px - 5, y(112) - 9, (k - blow - 0.06) / 0.5, ['#ffffff', PAL[5], PAL[4]]);
    if (k > 7.4) sparks(g, px, y(112) - 10, (k - 7.4) / 0.7, [PAL[2], PAL[4], '#ffffff'], 10, 20);
    if (!fixed) for (let i = 0; i < 3; i++) { // Rauch
      const p = (v.t * 0.5 + i / 3) % 1;
      g.globalAlpha = 0.5 * (1 - p); box(g, '#cbbfe6', px + 2 + Math.sin(p * 6 + i) * 3, y(112) - 16 - p * 22, 2 + p * 3, 2 + p * 3); g.globalAlpha = 1;
    }
    if (k > 0.3 && k < 2.4) v.say('Nicht schnöckern!', mid + 33, y(106) - 24);
    if (k > 4.9 && k < 7.2) v.say('Läuft wieder!', px - 10, y(112) - 20);
    if (k > 7.8 && k < 9.8) v.say('Mein Laufwerk!', px, y(112) - 20);
  },
  garden(g, v) {
    const { y, mid } = v, k = v.t % 4, turn = Math.floor(v.t / 4) % 2, half = Math.min(62, (v.x1 - v.x0) / 2 - 20);
    const holes = [[mid + half, y(108)], [mid + half - 16, y(128)]], hx = mid - half * 0.45, hy = y(120);
    const [mx, my] = holes[turn], thrown = seg(k, 0.9, 1.75), back = seg(k, 1.82, 2.3), up = seg(k, 0.1, 0.4) * (1 - seg(k, 2.7, 3));
    put(g, v.t, 'heinzHand', mid - half, y(106), { z: k > 1.8 && k < 2.6 ? Math.abs(Math.sin(k * 9)) * 5 : 0 });
    holes.forEach(([x, yy], i) => {
      box(g, '#4a2c38', x - 10, yy - 3, 20, 4); box(g, '#2c1a2c', x - 7, yy - 3, 14, 2);
      if (i === turn && up > 0) {
        g.save(); g.beginPath(); g.rect(x - 14, yy - 40, 28, 39); g.clip();
        const hit = back >= 1 && k < 2.6;
        blit(g, IMG.mole, x + (hit ? Math.sin(k * 60) : 0), yy + 14 - up * 14, { flip: true, tint: hit && (k * 20 | 0) % 2 ? '#ffffff' : null });
        g.restore();
      }
      box(g, '#7a4a3e', x - 11, yy - 1, 22, 3); box(g, '#91463d', x - 8, yy - 2, 5, 2); box(g, '#91463d', x + 3, yy - 2, 5, 2); box(g, '#4a2c38', x - 9, yy + 2, 18, 1);
    });
    const swing = k >= 1.72 && k < 1.98 ? k - 1.72 : -1;
    put(g, v.t, 'duck', hx - 20, hy + 5);
    put(g, v.t, 'hero', hx, hy, { swing });
    const tx = hx + 16, ty = hy - 4;
    if (thrown > 0 && thrown < 1) {
      const x = lerp(mx - 6, tx, thrown), yy = lerp(my - 6, ty, thrown);
      shadow(g, x, yy + 6, 6); goldRim(g, IMG.clod, x, yy - arc(thrown, 16), k * 6);
    } else if (thrown >= 1 && back < 1) {
      const x = lerp(tx, mx, back), yy = lerp(ty, my - 6, back);
      shadow(g, x, yy + 6, 6); blit(g, IMG.clod, x, yy - arc(back, 6), { rot: -k * 12 });
    }
    sparks(g, tx, ty - 6, (k - 1.76) / 0.45, ['#ffffff', PAL[5], PAL[4]], 10, 18);
    sparks(g, mx, my - 8, (k - 2.3) / 0.45, [PAL.e, '#6b4a5e', '#ffffff'], 8, 14);
    if (turn === 0 && k > 0.4 && k < 2.4) v.say('Du musst parieren!', mid - half, y(106) - 19);
    if (turn === 1 && k > 1.85 && k < 3.4) v.say('Sauber.', mid - half, y(106) - 19);
  },
  road(g, v) {
    const { t, y } = v, k = t % 9, span = v.x1 - v.x0, me = v.x0 + span * 0.3 + Math.sin(t * 0.7) * 6;
    // Entgegenkommende gibt es nicht, nur Langsamere.
    const slow = (key, off, speed, yy) => { const s = v.w + 70, x = v.w + 30 - ((t * speed + off * s) % s); put(g, t, key, x, yy, { flip: true, bob: false, z: (t * 8 + off * 9 | 0) % 7 === 0 ? 1 : 0 }); };
    const cone = (img, off, yy) => { const s = v.w * 1.6 + 60, x = v.w + 20 - ((t * v.speed + off * s) % s); shadow(g, x, yy, 9); blit(g, IMG[img], x, yy); };
    slow('carBlue', 0.15, 30, y(66));
    slow('carGreen', 0.7, 21, y(66));
    const gap = k < 3 ? lerp(span * 0.75, 27, seg(k, 0, 2.6)) : lerp(27, -span - 80, seg(k, 3.4, 8.6));
    const aside = seg(k, 2.9, 3.4), cx = me + gap, cy = lerp(y(88), y(112), aside);
    const cars = [() => {
      for (let i = 0; i < 4; i++) { const p = (t * 1.6 + i / 4) % 1; g.globalAlpha = 0.6 * (1 - p); box(g, '#e5cdc4', me - 10 - p * 20, y(88) - 4 - p * 5, 2 + p * 2, 2 + p * 2); g.globalAlpha = 1; }
      put(g, t, 'car', me, y(88), { flip: true, bob: false, z: (t * 10 | 0) % 5 === 0 ? 1 : 0 });
    }, () => put(g, t, 'carCream', cx, cy, { flip: true, bob: false, z: (t * 9 | 0) % 6 === 0 ? 1 : 0 })];
    if (cy < y(88) + 1) cars.reverse();
    cars.forEach((draw) => draw());
    cone('hedgehog', 0.2, y(135)); cone('cone', 0.62, y(126));
    if (k > 2.4 && k < 4) v.say('Huuup!', me, y(88) - 18);
    if (k > 5.5 && k < 7.8) v.say('Nach Ransbach!', me, y(88) - 18);
  },
  stage(g, v) {
    const { y, mid } = v, k = v.t % 8, cx = mid + 14, open = seg(k, 4, 4.3) * (1 - seg(k, 7.2, 7.5));
    // Scheinwerfer
    g.fillStyle = 'rgba(255,233,138,.16)';
    for (let i = 0; i < y(112); i += 2) { const half = 6 + (i / y(112)) * 44; g.fillRect(Math.round(cx - half), i, Math.round(half * 2), 2); }
    g.fillRect(Math.round(cx - 50), y(112), 100, 6); g.fillRect(Math.round(cx - 44), y(118), 88, 4);
    put(g, v.t, 'duck', mid - 46, y(126));
    put(g, v.t, 'hero', mid - 30, y(122), { z: open ? Math.abs(Math.sin(k * 8)) * 6 : 0 });
    const beat = [1, 1.7, 2.4, 3.1].findIndex((s) => k >= s && k < s + 0.5);
    put(g, v.t, 'case', cx, y(114), { bob: false, sy: beat >= 0 ? 0.93 : 1, z: arc((k - 4) / 0.4, 7) });
    [0, 1, 2, 3].forEach((i) => {
      if (k < 0.6 || k > 4.2) return;
      const on = i <= (beat >= 0 ? beat : k > 3.6 ? 3 : Math.floor((k - 1) / 0.7));
      const x = cx - 27 + i * 18, yy = y(114) - 26 - (beat === i ? 3 : 0);
      blit(g, IMG.arrow, x, yy, { rot: [0, -Math.PI / 2, Math.PI, Math.PI / 2][i], tint: on ? null : '#2a1026' });
    });
    if (open) for (let i = 0; i < 9; i++) {
      const p = (k * 0.55 + i / 9) % 1, dir = i % 2 ? 1 : -1;
      blit(g, i % 3 ? IMG.coin : IMG.note, cx + dir * p * (14 + i * 4), y(114) - 14 - arc(p, 34) + p * 10, { sx: i % 3 ? Math.max(0.25, Math.abs(Math.cos(k * 5 + i))) : 1, alpha: Math.min(open, 1) });
    }
    put(g, v.t, 'gold', mid + 48, y(120), { flip: true, z: open ? Math.abs(Math.sin(k * 6)) * 9 : 0 });
    if (open > 0.5) v.say('Ich liebe Gold!', mid + 48, y(120) - 22);
  },
  moon(g, v) {
    const { y } = v, mid = Math.min(v.mid, v.x1 - 66), k = v.t % 14, wx = mid + 8, hx = wx - 16, base = y(118);
    const blows = [2, 2.9, 3.8, 4.7, 5.6, 6.5], done = blows.filter((s) => k > s + 0.08).length, blow = blows.find((s) => k >= s && k < s + 0.5);
    const fallen = k > 6.6, rise = k > 12.4 ? seg(k, 12.4, 13.8) : 1;
    const hop = fallen ? Math.abs(Math.sin(k * 6)) * 7 : 0;
    put(g, v.t, 'heinzFinal', mid + 38, y(104), { flip: true, z: hop });
    put(g, v.t, 'gold', mid + 56, y(114), { flip: true, z: fallen ? Math.abs(Math.cos(k * 6)) * 7 : 0 });
    if (!fallen) put(g, v.t, 'zonie', wx + 20, base + 2, { flip: true });
    else if (k < 8.4) put(g, v.t, 'zonie', wx + 20 + (k - 6.6) * 60, base + 2, { moving: true });
    else if (k > 12) put(g, v.t, 'zonie', lerp(v.x1 + 20, wx + 20, seg(k, 12, 13.6)), base + 2, { flip: true, moving: k < 13.6 });
    // Mauer: 9 Lagen, jeder Schlag nimmt die oberen anderthalb mit
    const rows = 9, left = fallen ? (k > 12.4 ? Math.round(rows * rise) : 0) : rows - Math.round(done * 1.5);
    if (left) shadow(g, wx, base, 26);
    for (let r = 0; r < left; r++) for (let c = 0; c < 2; c++) {
      const yy = base - 4 - r * 4, off = r % 2 ? 4 : 0, jolt = blow !== undefined && k - blow < 0.2 ? 1 : 0;
      box(g, INK, wx - 11 + jolt, yy - 1, 22, 6);
      box(g, (r + c) % 3 ? '#b85a4a' : '#91463d', wx - 10 + jolt, yy, off ? 5 : 9, 3); box(g, r % 2 ? '#c96a55' : '#a14c40', wx - 10 + (off ? 6 : 10) + jolt, yy, 9, 3);
      if (off) box(g, '#91463d', wx + 6 + jolt, yy, 4, 3);
    }
    blows.forEach((s, i) => { // fliegende Ziegel
      const p = (k - s - 0.08) / 0.8;
      if (p > 0 && p < 1) for (let j = 0; j < 3; j++) blit(g, brick, wx + (j - 1) * 5 + p * (14 + j * 9), base - 34 + i * 6 - arc(p * 0.8, 16) + p * p * 26, { rot: p * (4 + j) });
    });
    const swing = blow !== undefined && k - blow < 0.26 ? k - blow : -1;
    const walk = k < 1.6 ? lerp(v.x0 - 20, hx, seg(k, 0, 1.6)) : k > 9.6 ? lerp(hx, v.x0 - 30, seg(k, 9.6, 11.6)) : hx;
    const moving = k < 1.6 || (k > 9.6 && k < 11.6);
    put(g, v.t, 'duck', walk - 20, base + 6, { moving, flip: k > 9.6 });
    put(g, v.t, 'hero', walk, base + 2, { moving, flip: k > 9.6, swing });
    if (blow !== undefined) sparks(g, wx - 9, base - 14, (k - blow - 0.06) / 0.4, ['#ffffff', PAL[5], '#c96a55'], 9, 16);
    if (k > 0.3 && k < 3) v.say('Hier wird nischt fallen.', wx + 20, base - 20);
    if (k > 6.9 && k < 9.2) v.say('Immer feste drauf!', mid + 40, y(104) - 25);
  },
  parry(g, v) {
    const k = v.t % 2.6, hx = v.w * 0.3, yy = v.y(128), fly = seg(k, 0.3, 1.2), back = seg(k, 1.26, 1.8), swing = k >= 1.18 && k < 1.44 ? k - 1.18 : -1;
    put(g, v.t, 'hero', hx, yy, { swing });
    if (fly > 0 && fly < 1) { const x = lerp(v.w + 8, hx + 16, fly); shadow(g, x, yy, 6); goldRim(g, IMG.clod, x, yy - 5, k * 6); }
    else if (fly >= 1 && back < 1) { const x = lerp(hx + 16, v.w + 10, back); shadow(g, x, yy, 6); blit(g, IMG.clod, x, yy - 5, { rot: -k * 12 }); }
    sparks(g, hx + 16, yy - 9, (k - 1.22) / 0.45, ['#ffffff', PAL[5], PAL[4]], 10, 16);
  },
  dodge(g, v) {
    const k = v.t % 2.6, hx = v.w * 0.3, yy = v.y(134), x = lerp(v.w + 8, -14, seg(k, 0.3, 2));
    const up = seg(k, 0.75, 1.1) * (1 - seg(k, 1.7, 2.1)), hero = () => put(g, v.t, 'hero', hx, yy - up * 17, { moving: (k > 0.75 && k < 1.1) || (k > 1.7 && k < 2.1) });
    hero();
    shadow(g, x, yy, 6);
    for (let i = 1; i < 4; i++) box(g, i % 2 ? PAL[4] : PAL[5], x + 4 + i * 4, yy - 9 + ((k * 20 + i * 3) | 0) % 5, 2, 2);
    blit(g, IMG.fire, x, yy - 5 + ((k * 12 | 0) % 2));
  },
  outro(g, v) {
    // Feierabend: alle nach Hause, die Ente zuletzt.
    const order = ['hero', 'heinz', 'gaby', 'gold', 'zonie', 'cig', 'duck'], span = v.w + 180, lead = (v.t * 15 + v.w * 0.62) % span;
    order.forEach((key, i) => put(g, v.t + i * 0.37, key, lead - i * 21, v.y(118), { moving: true }));
  },
};
const brick = paint(['fffffff', 'feeeeef', 'feeeeef', 'fffffff']);

// ---- Bänder ----
const bands = [];
const LOOK = { hero: 'city', pc: 'city', garden: 'garden', road: 'road', stage: 'stage', moon: 'moon', parry: 'garden', dodge: 'moon', outro: 'city' };

class Band {
  constructor(el) {
    this.el = el; this.key = el.dataset.band; this.world = LOOK[this.key];
    this.night = this.key === 'pc' || this.key === 'outro';
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'view'; this.canvas.setAttribute('aria-hidden', 'true');
    el.prepend(this.canvas);
    this.g = this.canvas.getContext('2d', { willReadFrequently: this.night });
    this.panel = el.querySelector('.panel');
    this.bubble = document.createElement('p');
    this.bubble.className = 'bubble'; this.bubble.hidden = true; this.bubble.setAttribute('aria-hidden', 'true');
    el.append(this.bubble);
    this.visible = false; this.t = { hero: 3, pc: 5, garden: 1.5, road: 6, stage: 5, moon: 3.8, parry: 0.9, dodge: 1.2, outro: 2 }[this.key];
    new ResizeObserver(() => { this.layout(); this.draw(); }).observe(el);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }, { rootMargin: '80px' }).observe(el);
  }
  layout() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    const small = this.key === 'parry' || this.key === 'dodge';
    const wide = innerWidth;
    let s = wide < 600 || (wide < 960 && this.panel) ? 3 : this.key === 'hero' ? Math.max(4, Math.round(wide / 380)) : Math.max(4, Math.round(wide / 300));
    if (!small && this.key !== 'outro') s = Math.min(s, Math.max(2, Math.floor(h / H)));
    if (this.key === 'outro') s = Math.min(s, 4);
    if (small) s = Math.max(3, Math.min(s, Math.floor(h / 48)));
    this.s = s; this.w = Math.ceil(w / s); this.h = Math.ceil(h / s);
    this.canvas.width = this.w; this.canvas.height = this.h;
    this.canvas.style.width = `${this.w * s}px`; this.canvas.style.height = `${this.h * s}px`;
    this.g.imageSmoothingEnabled = false;
    // Freie Fläche neben dem Textfeld; liegt es oben, gehört der Szene die ganze Breite.
    this.x0 = 8; this.x1 = this.w - 8;
    if (this.panel && this.panel.offsetWidth < w * 0.6) {
      const a = this.panel.getBoundingClientRect(), b = this.el.getBoundingClientRect(), l = (a.left - b.left) / s, r = (a.right - b.left) / s;
      if (l > this.w - r) this.x1 = l - 6; else this.x0 = r + 6;
    }
    if (this.world === 'stage') { const c = Math.min(30, this.w * 0.1); this.x0 = Math.max(this.x0, c); this.x1 = Math.min(this.x1, this.w - c); }
  }
  draw() {
    const { g, w, h, s, t } = this;
    if (!s) return;
    const rect = this.el.getBoundingClientRect();
    const shift = calm.matches ? 0 : (innerHeight / 2 - rect.top - rect.height / 2) / s * 0.13;
    const speed = 95, cam = this.key === 'road' ? t * speed + shift : shift;
    const tall = Math.max(h, H);
    g.setTransform(1, 0, 0, 1, 0, h - tall);
    drawWorld(g, this.world, cam, t, w, tall);
    if (this.night) swapColors(g, w, h, this.key === 'outro' ? LATE : NIGHT);
    this.move = this.world === 'road' || this.world === 'stage' ? 0 : Math.round(shift);
    g.translate(-this.move, 0);
    let line = null;
    const v = { band: this, t, w, h: tall, speed, x0: this.x0, x1: this.x1, mid: Math.round((this.x0 + this.x1) / 2), y: (n) => n + tall - H, say: (text, x, y) => { line = [text, x, y - (tall - h)]; } };
    SCENES[this.key](g, v);
    this.speak(line);
  }
  speak(line) {
    const b = this.bubble;
    if (!line) { b.hidden = true; return; }
    const [text, x, y] = line;
    if (b.textContent !== text) b.textContent = text;
    b.hidden = false;
    const half = b.offsetWidth / 2, px = (x - this.move) * this.s, lo = Math.max(12, (this.x0 - 6) * this.s), hi = Math.min(this.el.clientWidth - 12, (this.x1 + 6) * this.s);
    const left = clamp(px - half, lo, Math.max(lo, hi - 2 * half));
    b.style.transform = `translate(${Math.round(left)}px, ${Math.round(y * this.s + this.el.clientHeight - this.h * this.s - b.offsetHeight - 8)}px)`;
    b.style.setProperty('--tail', `${clamp(px - left, 14, 2 * half - 14)}px`);
  }
}

// ---- Figurenreihe ----
const VOICES = Object.fromEntries(Object.entries(CAST).map(([k, c]) => [k, c[3]]));
class Portrait {
  constructor(el, i) {
    this.key = el.dataset.figure; this.img = CAST[this.key][1]; this.t = i * 0.6; this.hop = -9; this.visible = false;
    [this.canvas, this.g] = makeCanvas(26, 32);
    this.canvas.setAttribute('aria-hidden', 'true');
    el.prepend(this.canvas);
    this.actor = new Actor(this.img, 13, 28, { bob: this.key !== 'box' });
    this.canvas.addEventListener('pointerdown', () => { this.hop = this.t; Portrait.onTap?.(this.key, VOICES[this.key]); });
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }).observe(el);
    this.draw();
  }
  draw() {
    const { g, actor } = this;
    g.clearRect(0, 0, 26, 32);
    actor.phase = this.t * 2; actor.z = Math.round(arc((this.t - this.hop) / 0.4, 5));
    actor.draw(g);
  }
}

/** Startet alle Bänder. onQuak: Klick auf die Ente, onTap(key, pitch): Klick auf eine Figur. */
export function startSite({ onQuak, onTap }) {
  document.querySelectorAll('[data-band]').forEach((el) => bands.push(new Band(el)));
  const figures = [...document.querySelectorAll('[data-figure]')].map((el, i) => new Portrait(el, i));
  Portrait.onTap = onTap;

  const hero = bands.find((b) => b.key === 'hero'), duck = document.querySelector('#duck');
  let quiet = 0;
  hero.duckAt = (x, y) => {
    const s = hero.s, top = hero.el.clientHeight - hero.h * s + y * s;
    duck.style.transform = `translate(${Math.round((x - hero.move) * s - duck.offsetWidth / 2)}px, ${Math.round(top - duck.offsetHeight + 6)}px)`;
  };
  duck.addEventListener('click', () => {
    hero.quak = performance.now();
    duck.classList.add('says');
    clearTimeout(quiet); quiet = setTimeout(() => duck.classList.remove('says'), 1100);
    onQuak();
  });

  const site = { paused: false, still: false }; // paused: Spiel offen, still: vom Besucher angehalten
  let last = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (site.paused || site.still || document.hidden || calm.matches || now - last < 30) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const b of bands) if (b.visible) { b.t += dt; b.draw(); }
    for (const f of figures) if (f.visible) { f.t += dt; f.draw(); }
  };
  requestAnimationFrame(frame);
  return site;
}
