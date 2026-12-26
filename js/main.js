// Startpunkt: Fortschritt, Kapitelfelder und das Spielfenster mit Pause, Ergebnis und Niederlage.
import { Game } from './engine.js';
import { Input } from './input.js';
import { ICON, spriteEl, startSite } from './site.js';

const $ = (sel, root = document) => root.querySelector(sel);
const COUNT = 5;
// Bonusmodi, nummeriert hinter den Kapiteln (Szenen: EXTRAS in chapters.js).
// after: Kapitel, das ihn freischaltet. key/unit: Rekord im Spielstand.
const BONUS = [
  { after: 1, title: 'Dauerparieren', key: 'endless', unit: 'moles', count: (s) => s.taught, name: (n) => (n === 1 ? '1 Maulwurf' : `${points(n)} Maulwürfe`), extra: (s) => ['Perfekt', s.stats.perfect] },
  { after: 2, title: 'Endlosfahrt', key: 'drive', unit: 'meters', count: (s) => s.meters, name: (n) => `${points(n)} Meter`, extra: (s) => ['Münzen', s.stats.coins] },
];
const bonusOf = (index) => BONUS[index - COUNT];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Kleiner DOM-Baukasten: el('p.klasse', 'Text' | Knoten | [..], { onclick, title.. }) */
function el(tag, kids = [], props = {}) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name);
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k in e) e[k] = v; else e.setAttribute(k, v);
  e.append(...[kids].flat().filter((k) => k !== null));
  return e;
}

// ---- Fortschritt ----
const KEY = 'heinz-v1';
const progress = { unlocked: 0, best: {}, music: true, sfx: true, crt: false, still: false, endless: null, drive: null };
/** Liest den Spielstand. Kaputte oder fehlende Werte zählen als nicht gespielt. */
function load() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* privater Modus oder kaputte Daten: dann eben von vorn */ }
  progress.unlocked = Number.isInteger(raw.unlocked) ? Math.max(0, Math.min(COUNT - 1, raw.unlocked)) : 0;
  for (const { key, unit } of BONUS) {
    const r = raw[key];
    progress[key] = isNum(r?.[unit]) && isNum(r.score) ? { [unit]: Math.round(r[unit]), score: Math.round(r.score) } : null;
  }
  progress.best = {};
  for (let i = 0; i < COUNT; i++) {
    const b = raw.best?.[i];
    if (b && isNum(b.score) && isNum(b.stars) && isNum(b.time)) progress.best[i] = { score: Math.round(b.score), stars: Math.min(3, Math.round(b.stars)), time: b.time };
  }
  return raw;
}
const saved = load();
for (const k of ['music', 'sfx', 'crt', 'still']) if (typeof saved[k] === 'boolean') progress[k] = saved[k];
// In einem anderen Tab gespielt: Stand übernehmen, statt ihn später zu überschreiben.
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { load(); showProgress(); } });
function save() { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* egal */ } }

const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const points = (n) => n.toLocaleString('de-DE');
const nextChapter = () => { for (let i = 0; i <= progress.unlocked; i++) if (!progress.best[i]) return i; return progress.unlocked; };

function stars(n, size) {
  const row = el('span.stars', [0, 1, 2].map((i) => spriteEl(i < n ? ICON.star : ICON.starEmpty, size)), { role: 'img' });
  row.setAttribute('aria-label', `${n} von 3 Sternen`);
  return row;
}

function showProgress() {
  const next = nextChapter(), started = progress.unlocked > 0 || progress.best[0];
  $('#play-now').textContent = started && !progress.best[COUNT - 1] ? `Weiterspielen: Kapitel ${next + 1}` : started ? 'Noch mal von vorn' : 'Spiel starten';
  document.querySelectorAll('[data-chapter]').forEach((panel) => {
    const i = +panel.dataset.chapter, best = progress.best[i], state = $('.state', panel);
    if (i > progress.unlocked) {
      state.replaceChildren(el('p.locked', [spriteEl(ICON.lock, 2), `Erst Kapitel ${i} schaffen`]));
      return;
    }
    const play = el('button.btn', best ? 'Noch mal spielen' : 'Kapitel spielen', { type: 'button', onclick: () => start(i) });
    play.setAttribute('aria-label', `Kapitel ${i + 1} ${best ? 'noch mal ' : ''}spielen`);
    state.replaceChildren(play);
    if (best) state.append(el('p.best', [stars(best.stars, 2), el('span', `Bestwert ${points(best.score)}`)]));
    const extra = BONUS.findIndex((b) => b.after === i);
    if (extra >= 0 && best) {
      const { title, key, unit, name } = BONUS[extra], rec = progress[key];
      state.append(el('div.bonus', [
        el('button.btn.quiet', title, { type: 'button', onclick: () => start(COUNT + extra) }),
        el('p', rec ? `Rekord: ${name(rec[unit])}` : 'Bonus: drei Herzen, kein Ende.'),
      ]));
    }
  });
}

// ---- Ton und Kapitel kommen nach, die Seite wartet nicht darauf ----
const mute = { unlock() {}, sfx() {}, voice() {}, music() {}, setMusic() {}, setSfx() {} };
let audio = mute, track = null;
const loading = import('./chapters.js');
import('./audio.js').then(({ Sound }) => {
  audio = new Sound();
  audio.setMusic(progress.music); audio.setSfx(progress.sfx);
  if (track) audio.music(track);
}).catch(() => {}); // ohne Ton geht es auch
loading.then(({ CHAPTERS }) => CHAPTERS.forEach((c, i) => {
  const panel = $(`[data-chapter="${i}"]`);
  $('h3', panel).textContent = c.title; $('.text', panel).textContent = c.text;
}), () => {});
/** Leitet an den echten Ton weiter und merkt sich das laufende Stück für die Pause. */
const sound = {
  sfx: (n) => audio.sfx(n), voice: (p) => audio.voice(p),
  music(name) { track = name; audio.music(name); },
};
const unlock = () => audio.unlock();
for (const ev of ['pointerup', 'keydown', 'touchend']) addEventListener(ev, unlock, { passive: true });

// ---- Spielfenster ----
const play = $('#play'), stage = $('.stage', play), sheet = $('#sheet'), page = [$('.skip'), $('.bar'), $('main'), $('footer')];
const input = new Input();
let game = null, chapters = [], opener = null, leaving = null, busy = false;

const setTouch = (mode) => play.classList.toggle('with-touch', mode === 'touch');
input.onMode = setTouch;
setTouch(input.mode);
input.bindPad($('#pad')); input.bindButton($('#btn-a'), 'a'); input.bindButton($('#btn-b'), 'b');
play.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') input.setMode('touch'); }, true);

function build() {
  game = new Game({ canvas: $('#screen'), dialog: $('#dialog'), input, audio: sound, chapters: chapters.map((c) => c.scene), onFinish, onGameOver, onPause: pause });
  // Der volle Text steht unsichtbar mit im Feld: so springt es beim Tippen nicht, und Screenreader lesen am Stück.
  const { dialog } = game, open = dialog.open.bind(dialog);
  dialog.open = (who, text) => {
    open(who, text);
    $('.ghost', stage).textContent = text;
    $('#spoken').textContent = `${dialog.nameEl.textContent}: ${text}`;
  };
}

async function start(index, checkpoint = 0) {
  if (busy) return;
  if (leaving) { leaving = () => start(index, checkpoint); return; }
  busy = true;
  unlock();
  try {
    const mod = await loading;
    chapters = [...mod.CHAPTERS, ...mod.EXTRAS];
    // Hängt die Schrift, geht es nach kurzer Zeit trotzdem los.
    await Promise.race([document.fonts.load('20px "Jersey 15"').catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
  } catch {
    const n = $('#notice');
    n.textContent = 'Das Spiel konnte nicht geladen werden. Bitte lade die Seite neu.'; n.hidden = false;
    n.scrollIntoView({ block: 'center' });
    busy = false;
    return;
  }
  busy = false;
  if (!game) build(); else keepRun();
  if (play.hidden) {
    opener = document.activeElement;
    play.hidden = false;
    document.documentElement.classList.add('playing');
    page.forEach((e) => { e.inert = true; });
    site.paused = true;
    history.pushState({ play: true }, '');
  }
  closeSheet();
  play.classList.toggle('needs-b', index === 3); // B braucht nur der Koffer
  game.checkpoint = checkpoint;
  game.startChapter(index, checkpoint);
  resume();
}

/** Zurück zur Webseite. fromHistory: der Browser ist schon zurückgegangen. */
function close(fromHistory = false) {
  if (play.hidden) return;
  keepRun();
  game.stop();
  input.enabled = false; input.clear();
  closeSheet();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  play.hidden = true;
  document.documentElement.classList.remove('playing');
  page.forEach((e) => { e.inert = false; });
  site.paused = false;
  showProgress();
  (opener?.isConnected ? opener : $(bonusOf(game.index) ? `[data-chapter="${bonusOf(game.index).after}"] .bonus .btn` : `[data-chapter="${game.index}"] .btn`) ?? $('#play-now')).focus({ preventScroll: true });
  if (!fromHistory && history.state?.play) { leaving = () => {}; history.back(); }
}
addEventListener('popstate', () => {
  if (leaving) { const then = leaving; leaving = null; then(); return; }
  if (!play.hidden && !history.state?.play) close(true);
  else if (play.hidden && history.state?.play) history.replaceState(null, '');
});
if (history.state?.play) history.replaceState(null, '');

/** Spiel läuft (weiter). Der bestätigende Tastendruck darf kein Schlag werden. */
function resume() {
  closeSheet();
  input.clear(); input.poll(); input.hit.clear();
  game.paused = false;
  input.enabled = true;
  stage.focus({ preventScroll: true });
}

// ---- Felder über dem Spiel ----
let armed = false, armTimer = 0, padTimer = 0, onEsc = null;
const behind = [stage, $('.tools', play)];
function openSheet(kind, kids, esc = null) {
  behind.forEach((e) => { e.inert = true; });
  game.paused = true;
  input.enabled = false; input.clear();
  armed = false; onEsc = esc;
  const title = el('h2', kids.title, { id: 'sheet-title' });
  const panel = el(`div.box.${kind}`, [title, ...kids.body, el('div.choices', kids.buttons)], { role: 'group' });
  panel.setAttribute('aria-labelledby', 'sheet-title');
  sheet.replaceChildren(panel);
  sheet.hidden = false;
  sheet.classList.remove('armed');
  $('.choices .btn', sheet).focus({ preventScroll: true });
  clearTimeout(armTimer);
  armTimer = setTimeout(() => { armed = true; sheet.classList.add('armed'); }, 450);
  cancelAnimationFrame(padTimer);
  heldPad = null;
  padTimer = requestAnimationFrame(pollPad);
}
function closeSheet() { behind.forEach((e) => { e.inert = false; }); sheet.hidden = true; sheet.replaceChildren(); clearTimeout(armTimer); cancelAnimationFrame(padTimer); }
const button = (text, onclick, cls = '') => el(`button.btn${cls}`, text, { type: 'button', onclick: () => { sound.sfx('click'); onclick(); } });

// Wer noch auf A hämmert, soll nichts überspringen.
sheet.addEventListener('click', (e) => { if (!armed) { e.stopPropagation(); e.preventDefault(); } }, true);

function step(dir) {
  const all = [...sheet.querySelectorAll('.btn')], at = all.indexOf(document.activeElement);
  all[(at + dir + all.length) % all.length]?.focus();
  sound.sfx('select');
}
// Ein Klick daneben soll den Fokus nicht wegnehmen.
sheet.addEventListener('mousedown', (e) => { if (!e.target.closest('button')) e.preventDefault(); });
sheet.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  if (e.key === 'Enter' && e.repeat) e.preventDefault();
});
addEventListener('keydown', (e) => {
  if (play.hidden) return;
  if (!sheet.hidden && onEsc && armed && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); e.stopPropagation(); onEsc(); return; }
  if (e.key !== 'Tab') return;
  // Tab bleibt im Fenster
  const all = [...(sheet.hidden ? play : sheet).querySelectorAll('button')].filter((b) => b.offsetParent), at = all.indexOf(document.activeElement);
  if (!all.length) return;
  if (at < 0 || (e.shiftKey ? at === 0 : at === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
}, true);
// Die Knöpfe am Rand müssen trotz Spieltasten bedienbar bleiben.
$('.tools', play).addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'Space') e.stopPropagation(); });

let heldPad = null;
function pollPad() {
  padTimer = requestAnimationFrame(pollPad);
  const p = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected);
  if (!p) return;
  const on = (i) => !!p.buttons[i]?.pressed, ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0;
  const now = { prev: on(12) || on(14) || ay < -0.5 || ax < -0.5, next: on(13) || on(15) || ay > 0.5 || ax > 0.5, ok: on(0), esc: on(9) || on(1) };
  const was = heldPad ?? now;
  heldPad = now;
  if (now.prev && !was.prev) step(-1);
  else if (now.next && !was.next) step(1);
  else if (now.ok && !was.ok) document.activeElement?.closest?.('#sheet .btn')?.click();
  else if (now.esc && !was.esc && armed && onEsc) onEsc();
}

function toggle(label, key, apply) {
  const b = el('button.btn.switch', [el('span', label), el('span', '', { 'aria-hidden': 'true' })], { type: 'button', role: 'switch' });
  const show = () => { b.lastChild.textContent = progress[key] ? 'an' : 'aus'; b.setAttribute('aria-checked', progress[key]); };
  b.onclick = () => { progress[key] = !progress[key]; save(); apply(progress[key]); show(); sound.sfx('click'); };
  show();
  return b;
}
const setCrt = (on) => { $('.crt', stage).hidden = !on; };
setCrt(progress.crt);

function pause() {
  if (!game?.running || game.over || game.done || !sheet.hidden) return;
  const was = track;
  audio.music(null);
  const go = () => { resume(); if (was) sound.music(was); };
  openSheet('pause', {
    title: 'Pause',
    body: [el('p.where', bonusOf(game.index) ? `Bonus: ${bonusOf(game.index).title}` : `Kapitel ${game.index + 1}: ${chapters[game.index].title}`)],
    buttons: [
      button('Weiter', go),
      button(bonusOf(game.index) ? 'Von vorn anfangen' : 'Kapitel neu starten', () => start(game.index), '.quiet'),
      toggle('Musik', 'music', (on) => audio.setMusic(on)),
      toggle('Geräusche', 'sfx', (on) => audio.setSfx(on)),
      toggle('Bildröhre', 'crt', setCrt),
      button('Zur Webseite', () => close(), '.quiet'),
    ],
  }, go);
}

function onFinish({ index, stats, time: secs, goals, stars: n }) {
  const old = progress.best[index];
  progress.best[index] = { score: Math.max(stats.score, old?.score ?? 0), stars: Math.max(n, old?.stars ?? 0), time: Math.min(secs, old?.time ?? Infinity) };
  progress.unlocked = Math.max(progress.unlocked, Math.min(COUNT - 1, index + 1));
  save();
  const last = index === COUNT - 1, all = Object.values(progress.best);
  sound.music(last ? 'ende' : 'title');
  const row = stars(n, 5);
  [...row.children].forEach((c, i) => c.style.setProperty('--i', i));
  const record = old && stats.score > old.score;
  const fresh = !old && BONUS.find((b) => b.after === index);
  const facts = el('dl.facts', [
    el('div', [el('dt', 'Punkte'), el('dd', points(stats.score))]),
    el('div', [el('dt', 'Zeit'), el('dd', time(secs))]),
  ]);
  if (last) facts.append(el('div', [el('dt', 'Alle Kapitel'), el('dd', `${points(all.reduce((s, b) => s + b.score, 0))} Punkte, ${all.reduce((s, b) => s + b.stars, 0)} von 15 Sternen`)]));
  openSheet('result', {
    title: last ? 'Geschafft!' : chapters[index].title,
    body: [
      row,
      el('ul.goals', goals.map((g) => el(`li.${g.ok ? 'ok' : 'no'}`, [g.text, el('span.sr', g.ok ? ', geschafft' : ', nicht geschafft')]))),
      facts,
      record ? el('p.record', 'Neuer Bestwert.') : null,
      fresh ? el('p.record', `Neu auf der Webseite: ${fresh.title}.`) : null,
    ],
    buttons: [
      last ? null : button('Nächstes Kapitel', () => start(index + 1)),
      button('Noch mal', () => start(index), last ? '' : '.quiet'),
      button('Zur Webseite', () => close(), '.quiet'),
    ],
  });
  [...row.children].slice(0, n).forEach((c, i) => setTimeout(() => { if (c.isConnected) sound.sfx(`tone${i}`); }, 350 + i * 260));
}

/** Speichert den Lauf, wenn er besser ist als der Rekord. */
function keepRecord({ key, unit, count }, scene) {
  const n = count(scene), { score } = scene.stats, old = progress[key];
  if (!(n > 0 && (!old || n > old[unit] || (n === old[unit] && score > old.score)))) return false;
  progress[key] = { [unit]: n, score }; save();
  return true;
}
/** Ein Bonuslauf zählt auch, wenn man ihn selbst beendet. */
function keepRun() { if (!play.hidden && game?.scene && bonusOf(game.index)) keepRecord(bonusOf(game.index), game.scene); }
addEventListener('pagehide', keepRun);

/** Ende im Bonusmodus: kein Scheitern, sondern ein Ergebnis. */
function onBonusEnd(bonus, scene) {
  const { key, unit, count, name, extra } = bonus;
  const n = count(scene), { stats, t } = scene, old = progress[key], [label, value] = extra(scene);
  const record = keepRecord(bonus, scene);
  openSheet('lost', {
    title: name(n),
    body: [
      el('dl.facts', [
        el('div', [el('dt', 'Punkte'), el('dd', points(stats.score))]),
        el('div', [el('dt', 'Zeit'), el('dd', time(t))]),
        el('div', [el('dt', label), el('dd', points(value))]),
      ]),
      record ? el('p.record', 'Neuer Rekord.') : old ? el('p.record', `Dein Rekord: ${name(old[unit])}`) : null,
    ],
    buttons: [button('Noch mal', () => start(game.index)), button('Zur Webseite', () => close(), '.quiet')],
  });
}

function onGameOver() {
  sound.music(null);
  if (bonusOf(game.index)) { onBonusEnd(bonusOf(game.index), game.scene); return; }
  openSheet('lost', {
    title: 'Das war nischt.',
    body: [],
    buttons: [button('Noch mal', () => start(game.index, game.checkpoint ?? 0)), button('Zur Webseite', () => close(), '.quiet')],
  });
}

$('#pause').onclick = pause;
addEventListener('blur', () => { if (!play.hidden) pause(); });
const full = $('#full');
full.hidden = !document.fullscreenEnabled;
full.onclick = async () => {
  try {
    if (document.fullscreenElement) { full.dataset.byHand = '1'; await document.exitFullscreen(); } else {
      await play.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');
    }
  } catch { /* nicht jedes Gerät erlaubt das */ }
  if (sheet.hidden) stage.focus({ preventScroll: true });
};
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  full.setAttribute('aria-label', on ? 'Vollbild beenden' : 'Vollbild');
  // Esc verlässt erst das Vollbild; dann wenigstens gleich pausieren.
  if (!on && !full.dataset.byHand && !play.hidden) pause();
  delete full.dataset.byHand;
});

// ---- Los ----
$('#play-now').onclick = () => start(progress.best[COUNT - 1] ? 0 : nextChapter());
showProgress();
const site = startSite({ onQuak: () => { unlock(); sound.sfx('quack'); }, onTap: (key, pitch) => { unlock(); if (key === 'duck') sound.sfx('quack'); else sound.voice(pitch); } });

const motion = $('#motion'), setStill = () => { site.still = progress.still; motion.textContent = progress.still ? 'Bewegung starten' : 'Bewegung anhalten'; };
motion.hidden = matchMedia('(prefers-reduced-motion: reduce)').matches;
motion.onclick = () => { progress.still = !progress.still; save(); setStill(); };
setStill();

if (location.search.includes('debug')) window.__heinz = { get game() { return game; }, start, close, input, progress, site, onFinish, onGameOver };
