// Pixelgrafik: Palette, Sprites, Parallax-Welten. Alles in logischen Pixeln.
import { SPRITES, BACKDROPS } from './data.js';

export const W = 256;
export const H = 144;

export const INK = '#1d1428';
export const PAL = {
  1: '#ffffff', 2: '#f0313a', 3: '#ff93c4', 4: '#ff8135', 5: '#ffd91f', 6: '#249ca3', 7: '#78dc52', 8: '#2456c9',
  9: '#87f2ff', a: '#8e2ec4', b: '#a4839f', c: '#5c406c', d: '#e5cdc4', e: '#91463d', f: INK,
};

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/** Zeichnet Zeilen aus Farbzeichen in ein Canvas. `map` tauscht Zeichen gegen CSS-Farben. */
export function paint(rows, map = {}) {
  const w = Math.max(...rows.map((r) => r.length));
  const [c, g] = makeCanvas(w, rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const col = ch in map ? map[ch] : PAL[ch];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

// ---------- Figuren ----------

// Das Schwert steckt im Original im Heldenbild. Hier wird es getrennt, damit es schwingen kann.
const heroRows = SPRITES.hero.slice(0, 17).map((row, y) =>
  [...row].slice(0, 16).map((ch, x) => (y >= 8 && x >= 14 && (ch === 'c' || ch === 'd') ? '.' : ch)).join(''));

const MOLE = [
  '....ffffff....',
  '..ffccccccff..',
  '.fccccccccccf.',
  '.fcffccccffcf.',
  'fccf1cccc1fccf',
  'fccccc33cccccf',
  'fcccc3333ccccf',
  'fccddd33dddccf',
  'f3fddd11dddf3f',
  '3333ddddddd333',
  '.33fddddddf33.',
  '.ffccccccccff.',
];
const HEDGEHOG = [
  '....f.f.f.....',
  '..ffefefefff..',
  '.feeefeeeefef.',
  'feefeeefeeeeef',
  'feeeefeeeffddf',
  'fefeeeeefddf1f',
  'feeeefeefdddddf',
  '.feeeeeeddddff',
  '..ffffffffff..',
  '...ff....ff...',
];
const CONE = [
  '.....ff.....',
  '....f44f....',
  '....f44f....',
  '...f1111f...',
  '...f1111f...',
  '..f444444f..',
  '..f444444f..',
  '.f11111111f.',
  '.f11111111f.',
  'f4444444444f',
  'ffffffffffff',
];
const HEART = ['.ff...ff.', 'f22f.f22f', 'f212f222f', 'f2222222f', '.f22222f.', '..f222f..', '...f2f...', '....f....'];
const COIN = ['..ffff..', '.f5555f.', 'f551555f', 'f515545f', 'f515545f', 'f555545f', '.f5445f.', '..ffff..'];
const CLOD = ['..ffff..', '.feeeef.', 'fe4eeeef', 'feeeeeef', 'feeeceef', 'feeeeecf', '.feeccf.', '..ffff..'];
const FIRE = ['...ff...', '..f22f..', '.f2242f.', 'f224542f', 'f245552f', 'f245552f', '.f2442f.', '..ffff..'];
const NOTE = ['...fffff', '...f999f', '...f9fff', '...f9f..', '.fff9f..', 'f9999f..', 'f9999f..', '.ffff...'];
const BOX = [
  '......ffffff......',
  '.....f......f.....',
  '..ffffffffffffff..',
  '.f22222222222222f.',
  'f2333333333333222f',
  'f2222222222222222f',
  'ffffffff55ffffffff',
  'f222222f55f222222f',
  'f222222f5ff222222f',
  'f222222f55f222222f',
  'f222222fffff22222f',
  'fe22222222222222ef',
  '.ffffffffffffffff.',
];
const CIG = [
  '.ffffffff.',
  'f22422422f',
  'f24454442f',
  'f22222222f',
  'fbbbbbbbbf',
  'f1111111df',
  'f1111111df',
  'f1ff11ff1f',
  'f1f111f11f',
  'f1111111df',
  'f3111111 f'.replace(' ', '3'),
  'f11ffff1df',
  'f1112211df',
  'f1111111df',
  'f1111111df',
  'f44444444f',
  'f45444454f',
  'f44454444f',
  'f44444454f',
  '.ffffffff.',
  '..ff..ff..',
];
const CASE = [
  '...........ffffffff...........',
  '..........f........f..........',
  '..ffffffffffffffffffffffffff..',
  '.feeeeeeeeeeeeeeeeeeeeeeeeeef.',
  'fe4444444444444444444444444eef',
  'feeeeeeeeeeeeeeeeeeeeeeeeeeeef',
  'fecceeeeeeeeeeeeeeeeeeeeeecc'.padEnd(29, 'e') + 'f',
  'feceeeeeeeeeeeeeeeeeeeeeeeece'.padEnd(29, 'e') + 'f',
  'ffffffffffff555555ffffffffffff',
  'feeeeeeeeeef5ffff5feeeeeeeeeef',
  'feeeeeeeeeef55ff55feeeeeeeeeef',
  'feeeeeeeeeef555555feeeeeeeeeef',
  'feeeeeeeeeeeffffffeeeeeeeeeeef',
  'feceeeeeeeeeeeeeeeeeeeeeeeecef',
  'fecceeeeeeeeeeeeeeeeeeeeeecc'.padEnd(29, 'e') + 'f',
  '.feeeeeeeeeeeeeeeeeeeeeeeeeef.',
  '..ffffffffffffffffffffffffff..',
];
const ARROW = [
  '......ff......',
  '.....f11f.....',
  '....f1111f....',
  '...f111111f...',
  '..f11111111f..',
  '.f1111111111f.',
  'ffffff11ffffff',
  '.....f11f.....',
  '.....f11f.....',
  '.....f11f.....',
  '.....f11f.....',
  '.....ffff.....',
];

/** Alle Einzelbilder. Figuren schauen nach rechts, nur die Autos nach links. */
export const IMG = {
  hero: paint(heroRows),
  duck: paint(SPRITES.duck),
  pc: paint(SPRITES.pc),
  pcBroken: paint(SPRITES.pc, { 6: '#2a1836', 7: '#f0313a', 9: '#f0313a' }),
  heinz: paint(SPRITES.heinz),
  heinzHand: paint(SPRITES.heinzHand),
  heinzFinal: paint(SPRITES.heinzFinal),
  boy: paint(SPRITES.boy),
  gaby: paint(SPRITES.gaby, { 2: '#b13fb5', e: '#6d2378' }) /* sonst sieht sie aus wie der Held */,
  gold: paint(SPRITES.gold, { 3: '#ffd91f', b: '#e09a1a', 1: '#fff6c9', d: '#ffe98a', c: '#a85f14' }),
  zonie: paint(SPRITES.zonie),
  car: paint(SPRITES.car),
  carBlue: paint(SPRITES.car, { 2: '#2f6fe0', 4: '#8fc0ff', c: '#173a86' }),
  carGreen: paint(SPRITES.car, { 2: '#3fa34a', 4: '#b6e36f', c: '#1f5a2c' }),
  carCream: paint(SPRITES.car, { 2: '#efe2c6', 4: '#ffffff', c: '#a4839f', d: '#ffd91f' }),
  mole: paint(MOLE, { c: '#6b4a5e' }),
  hedgehog: paint(HEDGEHOG),
  cone: paint(CONE),
  heart: paint(HEART),
  heartEmpty: paint(HEART, { 2: '#4b3a5c', 1: '#4b3a5c' }),
  coin: paint(COIN),
  clod: paint(CLOD),
  fire: paint(FIRE),
  note: paint(NOTE),
  box: paint(BOX),
  cig: paint(CIG),
  case: paint(CASE),
  arrow: paint(ARROW), // zeigt nach oben
};

const variantCache = new Map();
function variant(img, key, build) {
  let m = variantCache.get(img);
  if (!m) variantCache.set(img, (m = {}));
  return (m[key] ??= build());
}

/** Einfarbige Silhouette (Treffer-Blitz, Schatten). */
export function silhouette(img, color = '#ffffff') {
  return variant(img, 'sil' + color, () => {
    const [c, g] = makeCanvas(img.width, img.height);
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  });
}

/** Laufbild: hebt abwechselnd den linken/rechten Fuß an (frame 0 = Stand, 1, 2). */
export function stepFrame(img, frame) {
  if (!frame) return img;
  return variant(img, 'step' + frame, () => {
    const [c, g] = makeCanvas(img.width, img.height);
    const w = img.width, h = img.height, half = Math.floor(w / 2);
    g.drawImage(img, 0, 0, w, h - 2, 0, 0, w, h - 2);
    const up = frame === 1 ? 0 : half, down = frame === 1 ? half : 0;
    g.drawImage(img, down, h - 2, half + 1, 2, down, h - 2, half + 1, 2);
    g.drawImage(img, up, h - 1, half, 1, up, h - 2, half, 1);
    return c;
  });
}

/** Zeichnet ein Bild mit den Füßen auf (x, y). Optionen: flip, rot, sx, sy, alpha, tint (Farbe). */
export function blit(g, img, x, y, o = {}) {
  const src = o.tint ? silhouette(img, o.tint) : img;
  const { flip = false, rot = 0, sx = 1, sy = 1, alpha = 1 } = o;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(Math.round(x), Math.round(y));
  if (rot) { g.translate(0, -img.height / 2); g.rotate(rot); g.translate(0, img.height / 2); }
  g.scale(flip ? -sx : sx, sy);
  g.drawImage(src, -Math.floor(img.width / 2), -img.height);
  g.restore();
}

export function shadow(g, x, y, w) {
  const r = Math.max(2, Math.round(w / 2));
  g.fillStyle = 'rgba(29,20,40,.28)';
  g.fillRect(Math.round(x) - r, Math.round(y) - 1, r * 2, 2);
  g.fillRect(Math.round(x) - r + 2, Math.round(y) - 2, r * 2 - 4, 4);
}

// ---------- Welten ----------

const TILE = 160;
const rand = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/** Ebene aus einem Originalhintergrund; pick(ch, x, y, col) liefert die Farbe oder null. */
function layer(key, pick) {
  const rows = BACKDROPS[key];
  const [c, g] = makeCanvas(TILE, rows.length);
  for (let x = 0; x < TILE; x++) {
    const col = rows.map((r) => r[x]).join('');
    for (let y = 0; y < rows.length; y++) {
      const v = pick(col[y], x, y, col);
      if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1); }
    }
  }
  return c;
}

/** Bodenstreifen, 320 breit kachelbar. */
function ground(h, seed, base, dabs) {
  const [c, g] = makeCanvas(TILE * 2, h);
  const r = rand(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, h);
  for (const [n, color, w, hh] of dabs) {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) g.fillRect(Math.floor(r() * (c.width - w)), Math.floor(2 + r() * (h - 2 - hh)), w, hh);
  }
  return c;
}

const lastOf = (col, chars) => { for (let i = col.length - 1; i >= 0; i--) if (chars.includes(col[i])) return i; return -1; };

// Jede Welt: sky (Farbverlauf in Bändern), layers [{c, y, p (Parallaxfaktor), drift, up (Farbe nach oben), down (Farbe nach unten)}]
// y ist relativ zur Oberkante eines 144 hohen Bildes; höhere Bilder werden unten bündig gezeichnet.
const BUILD = {
  city() {
    const r = rand(7);
    const cloud = layer('city', (ch, x, y, col) => {
      const top = col.search(/[^9]/);
      if (top < 0 || y < top || y > 80) return null;
      return y - top < 3 ? '#ffffff' : y - top < 12 ? '#f4f9ff' : '#dcebfa';
    });
    const back = layer('city', (ch, x, y, col) => {
      const top = col.indexOf('d');
      if (top < 0 || y < top || y > 80) return null;
      return ch === '1' ? '#ffffff' : '#a9bfe0';
    });
    const front = layer('city', (ch, x, y, col) => {
      const top = col.indexOf('b');
      if (top < 0 || y < top || y > 82) return null;
      return ch === 'd' ? (r() < 0.6 ? '#ffe59a' : '#a9bfe0') : '#6f7fb8';
    });
    const grass = layer('city', (ch, x, y, col) => (y >= col.indexOf('7') && y < 86 ? (y - col.indexOf('7') < 1 ? '#a5ea6a' : '#6ccb4d') : null));
    const field = ground(66, 11, '#6ccb4d', [[90, '#58b542', 3, 1], [60, '#8fe060', 2, 1], [26, '#58b542', 1, 2], [9, '#ffffff', 1, 1], [9, '#ffd91f', 1, 1], [6, '#ff93c4', 1, 1]]);
    return {
      sky: ['#4db4ec', '#66c4f2', '#84d3f6', '#a5e1fa', '#c4eefc'],
      layers: [
        { c: cloud, y: 4, p: 0.08, drift: 1.5 },
        { c: back, y: 4, p: 0.2 },
        { c: front, y: 4, p: 0.4 },
        { c: field, y: 86, p: 1 },
        { c: grass, y: 4, p: 1 },
      ],
      horizon: 84,
    };
  },
  garden() {
    const canopyEnd = (col) => lastOf(col.slice(0, 60), '67');
    const back = layer('garden', (ch, x, y) => (y > 90 ? '#9fd6b0' : ch === 'd' ? (y > 82 ? '#9fd6b0' : '#8ccfc0') : null));
    const front = layer('garden', (ch, x, y, col) => (ch === 'b' || (y > 90 && y < 102 && col[90] === 'b') ? (x % 5 === 0 ? '#5d4058' : '#7a566b') : null));
    const canopy = layer('garden', (ch, x, y, col) => {
      if (y > canopyEnd(col) || y > 60 || (ch !== '6' && ch !== '7')) return null;
      return ch === '6' ? '#1f7f74' : (x * 7 + y * 13) % 23 === 0 ? '#58b85a' : '#3f9e53';
    });
    const grass = layer('garden', (ch, x, y, col) => {
      if (ch !== '7' || y < 80) return null;
      return col[y - 1] !== '7' ? '#a5ea6a' : '#62bd48';
    });
    const field = ground(54, 23, '#62bd48', [[80, '#4fa63d', 3, 1], [60, '#83d65a', 2, 1], [20, '#4fa63d', 1, 2], [8, '#ffffff', 1, 1], [8, '#ff93c4', 1, 1]]);
    return {
      sky: ['#8fe3e6', '#a5ecea', '#bff4ea', '#d8faea'],
      layers: [
        { c: back, y: -14, p: 0.35 },
        { c: front, y: -14, p: 0.7 },
        { c: canopy, y: -14, p: 0.7, up: '#3f9e53' },
        { c: field, y: 90, p: 1 },
        { c: grass, y: -14, p: 1 },
      ],
      horizon: 88,
    };
  },
  road() {
    const M = { b: '#54506e', d: '#8b86a6', c: '#3a3652', 1: '#f6ecd9' };
    const line = layer('road', (ch, x, y, col) => (y < 16 && ch !== '9' ? (ch === '1' && y < 12 ? '#ffb98a' : '#b0567c') : null));
    const road = layer('road', (ch, x, y) => (y >= 15 ? M[ch] : null));
    return {
      sky: ['#4b3b7c', '#7a4a8e', '#b85a8f', '#ec7a7c', '#ffa76a', '#ffcf73'],
      layers: [
        { c: line, y: 24, p: 0.12 },
        { c: road, y: 24, p: 1 },
      ],
      skyH: 44,
      sun: [186, 34, 13, '#fff0b8'],
      horizon: 48,
    };
  },
  moon() {
    const M = { 3: '#8d6fb4', d: '#b9a4d6', b: '#75609c', c: '#46366a' };
    const stars = layer('moon', (ch, x, y) => (y < 35 && ch !== 'f' ? { 3: '#ffe98a', c: '#6f68a8', b: '#c9c2f0' }[ch] : null));
    const dust = layer('moon', (ch, x, y) => (y < 35 ? { c: '#6f68a8', b: '#c9c2f0' }[ch] : null)); // ohne große Sterne, dort sitzen die Anzeigen
    const hills = layer('moon', (ch, x, y) => (y >= 34 && y < 54 && ch !== 'f' ? M[ch] : null));
    const land = layer('moon', (ch, x, y) => (y >= 50 ? M[ch] : null));
    return {
      sky: ['#0d0a24', '#130e30', '#1b133f', '#261a50'],
      layers: [
        { c: dust, y: -16, p: 0.03 },
        { c: stars, y: 6, p: 0.05, planet: [206, 26, 15] },
        { c: hills, y: 12, p: 0.5 },
        { c: land, y: 12, p: 1, down: '#8d6fb4' },
      ],
      horizon: 72,
    };
  },
};

const worlds = {};
const world = (key) => (worlds[key] ??= BUILD[key]());

function bands(g, colors, w, h) {
  const n = colors.length;
  for (let i = 0; i < n; i++) {
    const y0 = Math.floor((h * i) / n), y1 = Math.floor((h * (i + 1)) / n);
    g.fillStyle = colors[i];
    g.fillRect(0, y0, w, y1 - y0);
    if (i) { // weicher Übergang per Raster
      for (let x = 0; x < w; x += 2) { g.fillRect(x, y0 - 1, 1, 1); g.fillRect(x + 1, y0 - 3, 1, 1); }
    }
  }
}

function disc(g, cx, cy, r, color) {
  g.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const s = Math.round(Math.sqrt(r * r - y * y));
    g.fillRect(cx - s, cy + y, s * 2, 1);
  }
}

const skyCache = new Map();
function drawSky(g, key, wd, w, h, off) {
  const id = `${key}|${w}|${h}`;
  let c = skyCache.get(id);
  if (!c) {
    let q;
    [c, q] = makeCanvas(w, h);
    bands(q, wd.sky, w, off + (wd.skyH ?? wd.horizon));
    const right = w - W;
    if (wd.sun) {
      const [x, y, r, col] = wd.sun;
      q.globalAlpha = 0.25; disc(q, x + right, y + off, r + 5, col);
      q.globalAlpha = 1; disc(q, x + right, y + off, r, col);
    }
    if (skyCache.size > 24) skyCache.clear();
    skyCache.set(id, c);
  }
  g.drawImage(c, 0, 0);
}

function drawPlanet(g, [px, y, r], w, off) {
  const x = px + w - W;
  g.save();
  g.globalAlpha = 0.18; disc(g, x, y + off, r + 4, '#7ec8ff');
  g.globalAlpha = 1; disc(g, x, y + off, r, '#3d8fe0');
  g.fillStyle = '#6fce7a';
  for (const [dx, dy, ww, hh] of [[-9, -8, 9, 4], [-7, -4, 6, 5], [1, 1, 9, 5], [3, 6, 5, 4], [6, -7, 5, 3]]) g.fillRect(x + dx, y + off + dy, ww, hh);
  g.restore();
}

// Theater: prozedural, damit es jede Breite füllt.
const stageCache = new Map();
function drawStage(g, w, h) {
  const id = `${w}|${h}`;
  let c = stageCache.get(id);
  if (!c) {
    let q;
    [c, q] = makeCanvas(w, h);
    const floor = h - 56;
    const reds = ['#4a0f24', '#701529', '#9c1c2f', '#c92836', '#e6414a'];
    const fold = (x, f, ph) => reds[Math.max(0, Math.min(4, Math.round(2 + 1.7 * Math.sin(x * f + ph) + 0.6 * Math.sin(x * f * 2.7 + ph * 3))))];
    // Rückwand-Vorhang
    for (let x = 0; x < w; x++) {
      q.fillStyle = fold(x, 0.42, 1);
      q.fillRect(x, 0, 1, floor);
      q.fillStyle = 'rgba(18,8,28,.42)';
      q.fillRect(x, 0, 1, floor);
    }
    q.fillStyle = '#d9a53a'; q.fillRect(0, floor - 5, w, 2);
    q.fillStyle = '#7a5217'; q.fillRect(0, floor - 3, w, 3);
    // Bretter
    for (let i = 0, y = floor; y < h; i++) {
      const bh = 6 + i * 2;
      q.fillStyle = i % 2 ? '#7d4a3a' : '#8b5542'; q.fillRect(0, y, w, bh);
      q.fillStyle = '#5b3230'; q.fillRect(0, y + bh - 1, w, 1);
      for (let x = (i * 53) % 71; x < w; x += 71) q.fillRect(x, y, 1, bh);
      y += bh;
    }
    // Seitenvorhänge, zur Mitte hin gerafft
    const side = Math.min(74, Math.round(w * 0.24));
    for (let y = 0; y < h - 10; y++) {
      const t = y / (h - 10);
      const edge = side * (t < 0.62 ? 1 - 0.72 * Math.sin((t / 0.62) * Math.PI / 2) ** 1.6 : 0.28 + 0.16 * ((t - 0.62) / 0.38));
      for (let x = 0; x < edge; x++) {
        q.fillStyle = x > edge - 2 ? '#d9a53a' : fold((x / edge) * 34, 0.55, 0.4);
        q.fillRect(x, y, 1, 1); q.fillRect(w - 1 - x, y, 1, 1);
      }
    }
    // Schabracke
    for (let x = 0; x < w; x++) {
      const d = 15 + Math.round(7 * Math.abs(Math.sin((x / w) * Math.PI * Math.max(3, Math.round(w / 52)))));
      q.fillStyle = fold(x, 0.3, 2); q.fillRect(x, 0, 1, d);
      q.fillStyle = '#d9a53a'; q.fillRect(x, d, 1, 2);
    }
    if (stageCache.size > 12) stageCache.clear();
    stageCache.set(id, c);
  }
  g.drawImage(c, 0, 0);
}

/** Zeichnet eine Welt ('city' | 'garden' | 'road' | 'stage' | 'moon') in beliebiger Größe (h >= 144 empfohlen). */
export function drawWorld(g, key, cam = 0, t = 0, w = W, h = H) {
  if (key === 'stage') { drawStage(g, w, h); return; }
  const wd = world(key);
  const off = h - H;
  drawSky(g, key, wd, w, h, off);
  for (const l of wd.layers) {
    const tw = l.c.width;
    let x = -Math.round(cam * l.p + (l.drift ?? 0) * t) % tw;
    if (x > 0) x -= tw;
    const y = l.y + off;
    if (l.up && y > 0) { g.fillStyle = l.up; g.fillRect(0, 0, w, y); }
    for (; x < w; x += tw) g.drawImage(l.c, x, y);
    if (l.planet) drawPlanet(g, l.planet, w, off); // vor den Sternen, hinter den Hügeln
    if (l.down) { g.fillStyle = l.down; g.fillRect(0, y + l.c.height, w, h); }
  }
}

/** Oberkante des begehbaren Bodens bei 144 Pixel Höhe. */
export const HORIZON = { city: 84, garden: 88, road: 48, stage: 88, moon: 72 };
