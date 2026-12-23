// Klang: kleiner Chiptune-Synthesizer auf WebAudio-Basis. Alle Stücke sind eigene Kompositionen, es gibt keine Audiodateien.
//
// Notation: Takte trennt '|'. Alle Zeichen eines Takts teilen ihn gleichmäßig auf (8 = Achtel, 16 = Sechzehntel).
//   Melodie:    'c5' Note, '-' halten, '.' Pause
//   arp/bass:   Ziffer = Akkordton, 'x' = ganzer Akkord, 'l' = Quinte darunter, 'o' = Oktave darüber
//   Schlagzeug: k Kick, s Snare, h Hi-Hat, o offene Hi-Hat, c Clap, t Tom, w/v Holzblock hoch/tief
//   Akkorde:    einer pro Takt oder zwei halbe ('D,G7')
const LOOKAHEAD = 0.25, TICK = 40, SFX_GAP = 0.03;
const MASTER_VOL = 0.55, MUSIC_VOL = 0.32, SFX_VOL = 0.8;
const QUALITY = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7],
};
const PITCH = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const words = (s) => s.trim().split(/\s+/);

function midi(s) {
  const m = /^([a-g])(#?)(\d)$/.exec(s);
  if (!m) throw new Error(`Unbekannte Note: ${s}`);
  return PITCH[m[1]] + (m[2] ? 1 : 0) + 12 * (+m[3] + 1);
}
function chord(s) {
  const m = /^([A-G]#?)(.*)$/.exec(s);
  return { root: PITCH[m[1][0].toLowerCase()] + (m[1][1] ? 1 : 0), tones: QUALITY[m[2]] };
}

// key: Grundton der (parallelen) Dur-Tonart, damit Fanfaren und Münzen zum laufenden Stück passen.
export const TRACKS = {
  // C-Dur, Shuffle mit Tuba
  title: {
    bpm: 132, swing: 0.64, key: 0, vol: 0.79, form: 'A E B E', harmony: 0.35,
    lead: { inst: 'clarinet', v: 0.5 }, arp: { inst: 'chop', v: 0.32, low: 55 }, bass: { inst: 'tuba', v: 0.75, low: 36 },
    arpPat: '. . x . . . x .', bassPat: '0 . . . l . . .',
    drums: ['k...k...', '..s...s.', 'h.hhh.hh'], fill: ['k...k.k.', '..s.s.ss', 'h.h.h...'],
    parts: {
      A: {
        chords: 'C | C7 | F | Fm | C | A7 | D7 | G7',
        lead: `g4 - c5 e5 - c5 g4 . | a#4 - c5 e5 - - . . | a4 - c5 f5 - c5 a4 . | g#4 - c5 f5 - - . . |
          e5 e5 . g5 - e5 c5 . | c#5 - e5 g5 - e5 c#5 . | d5 f#5 a5 f#5 d5 - c5 . | b4 - d5 b4 g4 - . .`,
      },
      E: {
        chords: 'C | C7 | F | Fm | C | A7 | D7,G7 | C',
        lead: `g4 - c5 e5 - c5 g4 . | a#4 - c5 e5 - - g5 . | a5 - f5 c5 - f5 a5 . | g#5 - f5 c5 - - . . |
          e5 e5 . g5 - e5 c5 . | c#5 - e5 g5 - e5 c#5 . | d5 f#5 a5 - g5 f5 d5 b4 | c5 - g4 - c5 - . .`,
      },
      B: {
        chords: 'F | C | G7 | C | F | C | D7 | G7',
        lead: `a5 - . a5 c6 - a5 . | g5 - . e5 g5 - - . | f5 - . d5 f5 - d5 . | e5 - - - . c5 d5 e5 |
          f5 - . a5 f5 - c5 . | e5 - . g5 e5 - c5 . | d5 e5 f#5 a5 - f#5 d5 . | g5 - f5 - d5 - b4 .`,
        bassPat: '0 . . . l . 0 1', drums: ['k...k...', '....s...', 'hwwhhwwh'],
      },
    },
  },
  // F-Dur, gemütliches Schlendern
  pc: {
    bpm: 98, swing: 0.6, key: 5, vol: 0.8, form: 'A E B E',
    lead: { inst: 'whistle', v: 0.62 }, arp: { inst: 'pluck', v: 0.3, low: 57 }, bass: { inst: 'round', v: 0.8, low: 36 },
    arpPat: '0 . 2 . 1 . 3 2', bassPat: '0 - . 0 l - . .', echo: 0.18,
    drums: ['k....k..', '..w...w.', 'h.h.h.hh'], fill: ['k....k..', '..w.v.wv', 'h.h.h...'],
    parts: {
      A: {
        chords: 'Fmaj7 | Dm7 | Gm7 | C7 | Fmaj7 | A#maj7 | Gm7 | C7',
        lead: `a4 - c5 - e5 - c5 a4 | d5 - - a4 - - . . | a#4 - d5 - f5 - d5 a#4 | c5 - - - . g4 a4 a#4 |
          a4 - c5 - e5 - f5 e5 | d5 - - a#4 - - . f4 | g4 a#4 d5 - g5 - d5 a#4 | c5 - - - - . . .`,
      },
      E: {
        chords: 'Fmaj7 | Dm7 | Gm7 | C7 | Fmaj7 | A#maj7 | Gm7,C7 | F',
        lead: `a4 - c5 - e5 - c5 a4 | d5 - - a4 - - . . | a#4 - d5 - f5 - d5 a#4 | c5 - - - . g4 a4 a#4 |
          a4 - c5 - e5 - f5 e5 | d5 - - a#4 - - . f4 | g4 a#4 d5 - c5 - g4 e4 | f4 - - - - . . .`,
      },
      B: {
        chords: 'A#maj7 | Am7 | Gm7 | C7 | A#maj7 | A7 | Dm7 | C7',
        lead: `f5 - d5 - . a#4 d5 f5 | e5 - c5 - - - . . | d5 - a#4 - . g4 a#4 d5 | c5 - g4 - - - . . |
          f5 - d5 - . d5 f5 a5 | g5 - e5 - c#5 - . . | d5 - f5 - a5 - f5 d5 | c5 - - - e4 g4 a#4 c5`,
        arpPat: '0 1 2 3 2 1 2 1', drums: ['k.......', '....w...', 'h.h.h.h.'],
      },
    },
  },
  // D-Dur, Kampfpolka
  garten: {
    bpm: 160, swing: 0.5, key: 2, vol: 0.79, form: 'A E B E C E', harmony: 0.4,
    lead: { inst: 'reed', v: 0.5 }, arp: { inst: 'chop', v: 0.34, low: 57 }, bass: { inst: 'tuba', v: 0.8, low: 38 },
    arpPat: '. . x . . . x .', bassPat: '0 . . . l . . .',
    drums: ['k...k...', '..s...s.', 'h.h.h.hh'], fill: ['k...k...', '..s.ssss', 'h.h.....'],
    parts: {
      A: {
        chords: 'D | D | A7 | A7 | G | D | E7 | A7',
        lead: `f#5 - d5 f#5 a5 - f#5 . | a5 b5 a5 f#5 d5 - . . | e5 - c#5 e5 g5 - e5 . | g5 a5 g5 e5 c#5 - . . |
          b4 d5 g5 - d5 g5 b5 . | a5 - f#5 - d5 - f#5 . | e5 g#5 b5 - g#5 - e5 . | a5 - g5 e5 c#5 - a4 .`,
      },
      E: {
        chords: 'D | D | A7 | A7 | G | D | A7 | D',
        lead: `f#5 - d5 f#5 a5 - f#5 . | a5 b5 a5 f#5 d5 - . . | e5 - c#5 e5 g5 - e5 . | g5 a5 g5 e5 c#5 - . . |
          b4 d5 g5 - d5 g5 b5 . | a5 - f#5 d5 a4 - d5 . | e5 f#5 g5 e5 c#5 - e5 . | d5 - a4 - d5 - . .`,
      },
      B: {
        chords: 'Bm | F#7 | Bm | F#7 | G | D | E7 | A7',
        lead: `b4 . b4 c#5 d5 - f#5 . | e5 . e5 d5 c#5 - a#4 . | d5 . d5 e5 f#5 - b5 . | a#5 - - f#5 c#5 - . . |
          b5 . b5 a5 g5 - d5 . | a5 . a5 f#5 d5 - a4 . | g#4 b4 e5 g#5 b5 - g#5 . | a5 - - - g5 e5 c#5 a4`,
        bassPat: '0 . 0 . l . 0 .', drums: ['k.k.k.k.', '....s...', 'h.hhh.hh'],
      },
      C: {
        chords: 'G | C | D7 | G | Em | C | A7 | A7',
        lead: `d5 - g5 - b5 - g5 d5 | e5 - g5 - c6 - - . | c6 - a5 - f#5 - d5 . | b5 - - g5 - - d5 . |
          e5 - g5 - b5 - g5 e5 | e5 - g5 - c6 - g5 . | a5 - c#6 - a5 - g5 e5 | a5 - - - g5 e5 c#5 a4`,
        drums: ['k...k...', '..w...w.', 'h.h.h.h.'],
      },
    },
  },
  // e-Moll, nächtliche Landstraße
  ransbach: {
    bpm: 116, swing: 0.5, key: 7, vol: 0.86, form: 'A E B E D E', echo: 0.3,
    lead: { inst: 'neon', v: 0.5 }, arp: { inst: 'pluck', v: 0.3, low: 64 }, bass: { inst: 'synth', v: 0.68, low: 36 },
    arpPat: '0 . 1 2 . 1 0 . 2 . 1 0 . 1 2 1', bassPat: '0 . 0 o 0 . 0 o 0 . 0 o 0 0 o 0',
    drums: ['k...k...k...k...', '....s.......s...', 'h.h.h.h.h.h.h.ho'], fill: ['k...k...k...k...', '....s.....s.ssss', 'h.h.h.h.tt.t....'],
    parts: {
      A: {
        chords: 'Em | C | G | D | Em | C | Am | B7',
        lead: `b4 - - e5 - - g5 - | g5 - - e5 - - c5 d5 | d5 - - b4 - - g4 b4 | a4 - - d5 - - f#5 - |
          g5 - - e5 - - b5 - | g5 - - e5 - - g5 a5 | a5 - - e5 - - c5 e5 | d#5 - - f#5 - - - -`,
      },
      E: {
        chords: 'Em | C | G | D | Em | C | D | Em',
        lead: `b4 - - e5 - - g5 - | g5 - - e5 - - c5 d5 | d5 - - b4 - - g4 b4 | a4 - - d5 - - f#5 - |
          g5 - - e5 - - b5 - | g5 - - e5 - - g5 a5 | a5 - - f#5 - - d5 f#5 | e5 - - - - - . .`,
      },
      B: {
        chords: 'C | D | Em | G | C | D | B7 | B7',
        lead: `e5 - g5 - c6 - b5 g5 | a5 - - - f#5 - d5 - | b5 - - g5 - - e5 - | d5 - - - - - . . |
          e5 - g5 - c6 - b5 g5 | a5 - - - f#5 - a5 - | b5 - - - a5 - f#5 - | d#5 - - - - - . .`,
        bassPat: '0 . 0 0 . 0 0 . 0 . 0 0 . 0 o 0',
      },
      D: {
        chords: 'Em | D | C | D | Em | D | C | B7',
        lead: `b4 - - - - - - - | a4 - - - - - f#4 - | g4 - - - - - - - | a4 - - - - - - - |
          b4 - - - - - - - | d5 - - - - - a4 - | c5 - - - - - e5 - | d#5 - - - - - - -`,
        arpPat: '0 1 2 3 2 1 0 1 2 3 4 3 2 1 2 1', bassPat: '0 - - - . . 0 . 0 - - - . . 0 0',
        drums: ['k.......k.......', '............c...', '..h...h...h...h.'],
      },
    },
  },
  // a-Moll. Oberstimmen nur a c d e g, damit die Rätseltöne (a c e g) nie reiben.
  koffer: {
    bpm: 92, swing: 0.5, key: 0, vol: 1.3, form: 'A B A C', echo: 0.35,
    lead: { inst: 'pizz', v: 0.85 }, arp: { inst: 'pizz', v: 0.34, low: 48 }, bass: { inst: 'round', v: 0.52, low: 33 },
    arpPat: '. . 0 . . 1 . 2', bassPat: '0 - . . . . l .',
    drums: ['w...v...', '......h.'], fill: ['w...v..w', '......h.'],
    parts: {
      A: {
        chords: 'Am | Am | Am7 | Am7 | Dsus4 | Dsus4 | Am | Am',
        lead: `a4 . . e4 . . g4 . | . . e4 . a3 . . . | c5 . . a4 . . g4 . | . . e4 . c4 . . . |
          d4 . . a4 . . d5 . | . . a4 . g4 . . . | e4 . g4 . a4 . . . | . . . . . . . .`,
      },
      B: {
        chords: 'C | C | Gsus4 | Gsus4 | F | F | Dsus4 | Am',
        lead: `g4 . e4 . c4 . . e4 | g4 . . . . . . . | d4 . g4 . c5 . . d5 | c5 . g4 . . . . . |
          a4 . c5 . c4 . . a4 | c5 . . . . . . . | d5 . a4 . g4 . d4 . | e4 . . . . . . .`,
        arpPat: '. 0 . 2 . . 1 .',
      },
      C: {
        chords: 'Am | Am | Dsus4 | Am7 | F | C | Dsus4 | Am',
        lead: `. . a3 . c4 . e4 . | a4 . . . e4 . . . | . . d4 . a4 . d5 . | c5 . . . g4 . . . |
          . . a3 . c4 . a4 . | g4 . . . e4 . . . | d4 . . g4 . . a4 . | a4 . . . . . . .`,
        bassPat: '0 - . l . . 0 .',
      },
    },
  },
  // d-Moll, Showdown
  finale: {
    bpm: 168, swing: 0.5, key: 5, vol: 0.82, form: 'A E B E C', harmony: 0.35,
    lead: { inst: 'brass', v: 0.5 }, arp: { inst: 'pluck', v: 0.32, low: 57 }, bass: { inst: 'synth', v: 0.7, low: 36 },
    arpPat: '0 1 2 1 0 1 2 1', bassPat: '0 0 o 0 0 0 o 0',
    drums: ['k.......k.k.....', '....s.......s...', 'h.h.h.h.h.h.h.h.'], fill: ['k...k...k...k...', '....s...s.s.ssss', 'h.h.h.h.t.t.....'],
    parts: {
      A: {
        chords: 'Dm | Dm | A# | C | Dm | Gm | A7 | A7',
        lead: `d5 - d5 a4 d5 - f5 - | f5 - d5 - a4 - . . | d5 - d5 a#4 d5 - f5 - | e5 - c5 - g4 - . . |
          a5 - a5 f5 d5 - f5 - | g5 - g5 d5 a#4 - d5 - | c#5 - e5 - g5 - e5 - | a5 - - - g5 e5 c#5 .`,
      },
      E: {
        chords: 'Dm | Dm | A# | C | Dm | A# | Gm,A7 | Dm',
        lead: `d5 - d5 a4 d5 - f5 - | f5 - d5 - a4 - . . | d5 - d5 a#4 d5 - f5 - | e5 - c5 - g4 - . . |
          a5 - a5 f5 d5 - f5 - | a#5 - a#5 f5 d5 - f5 - | g5 - d5 - c#5 - e5 - | d5 - - - - - . .`,
      },
      B: {
        chords: 'A# | C | F | Dm | Gm | Dm | E7 | A7',
        lead: `f5 - - - d5 - f5 - | g5 - - - e5 - g5 - | a5 - - - f5 - c5 - | d5 - - - f5 - a5 - |
          a#5 - - - g5 - d5 - | a5 - - - f5 - d5 - | g#5 - - b5 - - g#5 - | a5 - - - - - . .`,
        bassPat: '0 . 0 0 . 0 0 .',
      },
      C: {
        chords: 'Dm | C | A# | A7 | Dm | C | A# | A7',
        lead: `d5 a4 f4 a4 d5 a4 f5 a4 d5 a4 f4 a4 d5 e5 f5 d5 | c5 g4 e4 g4 c5 g4 e5 g4 c5 g4 e4 g4 c5 d5 e5 c5 |
          a#4 f4 d4 f4 a#4 f4 d5 f4 a#4 f4 d4 f4 a#4 c5 d5 a#4 | a4 e4 c#4 e4 a4 e4 c#5 e4 a4 - c#5 - e5 - g5 - |
          f5 d5 a4 d5 f5 d5 a5 d5 f5 d5 a4 d5 f5 g5 a5 f5 | e5 c5 g4 c5 e5 c5 g5 c5 e5 c5 g4 c5 e5 f5 g5 e5 |
          d5 a#4 f4 a#4 d5 a#4 f5 a#4 d5 a#4 f4 a#4 d5 e5 f5 d5 | c#5 - e5 - g5 - a5 - c#6 - a5 - g5 - e5 -`,
        arpPat: 'x . . . x . . .', bassPat: '0 - 0 - 0 - o -', harmony: 0,
      },
    },
  },
  // G-Dur, Abspann
  ende: {
    bpm: 106, swing: 0.5, key: 7, vol: 0.66, form: 'A E B E', harmony: 0.55, echo: 0.2,
    lead: { inst: 'brass', v: 0.46 }, arp: { inst: 'pluck', v: 0.34, low: 59 }, bass: { inst: 'round', v: 0.85, low: 36 },
    arpPat: '0 1 2 3 2 1 2 1', bassPat: '0 - . 0 l - 0 .',
    drums: ['k.....k.k.......', '....s.......s...', 'h.h.h.h.h.h.h.h.'], fill: ['k.....k.k.......', '....s...s.s.s.ss', 'h.h.h.h.t.t.t...'],
    parts: {
      A: {
        chords: 'G | Em | C | D | G | B7 | C | D7',
        lead: `d5 - - b4 d5 - g5 - | g5 - - f#5 e5 - b4 - | c5 - - e5 g5 - e5 - | d5 - - - - - a4 b4 |
          d5 - - b4 d5 - g5 - | f#5 - - d#5 b4 - f#5 - | g5 - - e5 c5 - e5 - | f#5 - - - a5 - . .`,
      },
      E: {
        chords: 'G | Em | C | D | G | B7 | C,D7 | G',
        lead: `d5 - - b4 d5 - g5 - | g5 - - f#5 e5 - b4 - | c5 - - e5 g5 - e5 - | d5 - - - - - a4 b4 |
          d5 - - b4 d5 - g5 - | f#5 - - d#5 b4 - f#5 - | g5 - e5 - f#5 - a5 - | g5 - - - - - . .`,
      },
      B: {
        chords: 'C | D | Bm | Em | C | G | A7 | D7',
        lead: `e5 - g5 - c6 - - b5 | a5 - - f#5 d5 - - - | d5 - f#5 - b5 - - a5 | g5 - - e5 b4 - - - |
          e5 - g5 - c6 - - b5 | b5 - - g5 d5 - - - | c#5 - e5 - a5 - g5 - | f#5 - - - d5 - . .`,
        bassPat: '0 - 0 . 0 - l .',
      },
    },
  },
};

// Klangfarben: Wellen (Form, Anteil, Verstimmung in Cent) und Hüllkurve; decay = Zeitkonstante zum Haltepegel, lp = Tiefpass.
const INST = {
  clarinet: { w: [['square', 0.5], ['triangle', 0.7]], a: 0.012, decay: 0.12, sus: 0.6, rel: 0.05, lp: 3200, vib: 9 },
  whistle: { w: [['triangle', 1], ['p25', 0.16]], a: 0.015, decay: 0.2, sus: 0.6, rel: 0.07, lp: 4200, vib: 11 },
  reed: { w: [['p25', 0.55, 5], ['p25', 0.55, -5]], a: 0.006, decay: 0.09, sus: 0.55, rel: 0.04, lp: 4200, vib: 8 },
  neon: { w: [['sawtooth', 0.38, 7], ['p25', 0.5, -7]], a: 0.015, decay: 0.25, sus: 0.65, rel: 0.12, lp: 3400, vib: 10 },
  brass: { w: [['p25', 0.6, 4], ['triangle', 0.7, -4]], a: 0.012, decay: 0.14, sus: 0.6, rel: 0.07, lp: 3800, vib: 9 },
  soft: { w: [['triangle', 1], ['square', 0.12]], a: 0.012, decay: 0.15, sus: 0.6, rel: 0.05, lp: 3000 },
  chop: { w: [['p25', 0.7]], a: 0.004, decay: 0.05, sus: 0, rel: 0.03, lp: 2600 },
  pluck: { w: [['p25', 0.8]], a: 0.004, decay: 0.09, sus: 0, rel: 0.05, lp: 2800, ring: 0.3 },
  pizz: { w: [['triangle', 1], ['p12', 0.25]], a: 0.003, decay: 0.09, sus: 0, rel: 0.05, lp: 2600, ring: 0.4 },
  tuba: { w: [['triangle', 1], ['square', 0.28]], a: 0.01, decay: 0.16, sus: 0.35, rel: 0.05, lp: 700, ring: 0.2 },
  round: { w: [['triangle', 1], ['square', 0.16]], a: 0.01, decay: 0.3, sus: 0.5, rel: 0.07, lp: 700 },
  synth: { w: [['sawtooth', 0.6], ['square', 0.35]], a: 0.004, decay: 0.1, sus: 0.35, rel: 0.03, lp: 900 },
};

// Notenfolge eines Musters als [Position, Dauer, Zeichen] in Vierteln.
function* tokens(text, beats = 4) {
  let at = 0, open = null;
  for (const bar of text.split('|')) {
    const list = words(bar), step = beats / list.length;
    for (const tok of list) {
      if (tok === '-') { if (open) open[1] += step; } else {
        if (open) yield open;
        open = tok === '.' ? null : [at, step, tok];
      }
      at += step;
    }
  }
  if (open) yield open;
}

/** Übersetzt ein Stück in eine zeitlich sortierte Ereignisliste (Sekunden). */
export function compile(name) {
  const T = TRACKS[name], spb = 60 / T.bpm, events = [];
  const warp = (p) => { const b = Math.floor(p + 1e-6), f = p - b; return b + (f < 0.5 ? f * 2 * T.swing : T.swing + (f - 0.5) * 2 * (1 - T.swing)); };
  const add = (voice, at, len, ev) => {
    const t = warp(at) * spb;
    events.push({ voice, t, d: warp(at + len) * spb - t, at, ...ev });
  };
  let base = 0;
  for (const id of words(T.form)) {
    const part = { ...T, ...T.parts[id] };
    const bars = part.chords.split('|').map((b) => b.trim().split(',').map(chord));
    const chordAt = (p) => { const b = bars[Math.floor(p / 4 + 1e-6)]; return b[Math.floor((p % 4) / 4 * b.length + 1e-6)]; };
    // Akkordtöne eng in die Lage ab "low" gelegt: weiche Übergänge statt Sprünge.
    const voicing = ({ root, tones }, low) => tones.map((n) => low + ((root + n - low) % 12 + 12) % 12).sort((a, b) => a - b);
    for (const [at, len, tok] of tokens(part.lead)) {
      const m = midi(tok), c = chordAt(at);
      add('lead', base + at, len, { inst: T.lead.inst, midi: m, v: T.lead.v });
      if (!part.harmony) continue;
      let h = m - 3;
      while (!c.tones.includes(((h - c.root) % 12 + 12) % 12)) h--;
      add('harm', base + at, len, { inst: 'soft', midi: h, v: part.harmony });
    }
    bars.forEach((_, i) => {
      for (const [at, len, tok] of tokens(part.arpPat)) {
        const v = voicing(chordAt(i * 4 + at), T.arp.low);
        const notes = tok === 'x' ? v.slice(0, 3) : [v[tok % v.length] + 12 * Math.floor(tok / v.length)];
        for (const m of notes) add('arp', base + i * 4 + at, len, { inst: T.arp.inst, midi: m, v: T.arp.v * (tok === 'x' ? 0.6 : 1) });
      }
      for (const [at, len, tok] of tokens(part.bassPat)) {
        const c = chordAt(i * 4 + at), low = T.bass.low, root = low + ((c.root - low) % 12 + 12) % 12;
        const m = tok === 'o' ? root + 12 : tok === 'l' ? (root + 7 - 12 >= low - 5 ? root - 5 : root + 7) : root + c.tones[tok];
        add('bass', base + i * 4 + at, len, { inst: T.bass.inst, midi: m, v: T.bass.v });
      }
      for (const line of i === bars.length - 1 ? T.fill : part.drums) {
        [...line].forEach((d, k) => { if (d !== '.') add('drum', base + i * 4 + k * 4 / line.length, 0.25, { drum: d, v: k % (line.length / 2) ? 0.8 : 1 }); });
      }
    });
    base += bars.length * 4;
  }
  events.sort((a, b) => a.t - b.t);
  return { name, events, length: base * spb, beats: base, echo: T.echo || 0, vol: T.vol, spb };
}

// ---------- Effekte ----------
// s: { tone(), noise(), key (Dur-Grundton 0..11), jit(cents) }
const SFX = {
  coin(s) { const k = s.jit(20) * s.k; s.tone({ f: hz(83) * k, d: 0.06, type: 'p25', v: 0.26 }); s.tone({ at: 0.06, f: hz(88) * k, d: 0.24, type: 'p25', v: 0.28 }); },
  heart(s) { [76, 79, 84, 88].forEach((m, i) => s.tone({ at: i * 0.065, f: hz(m) * s.k, d: 0.2, type: 'triangle', v: 0.45 })); },
  swing(s) { const j = s.jit(180); s.noise({ f: 700 * j, to: 3200 * j, d: 0.13, q: 1.2, v: 0.5, a: 0.03 }); s.tone({ f: 240 * j, to: 420 * j, d: 0.09, type: 'triangle', v: 0.14 }); },
  parry(s) { const j = s.jit(40); s.tone({ f: 1250 * j, to: 1180 * j, d: 0.16, type: 'square', v: 0.16 }); s.tone({ f: 1890 * j, d: 0.11, type: 'square', v: 0.11 }); s.noise({ f: 4200, d: 0.05, v: 0.45 }); },
  perfect(s) {
    s.noise({ f: 5000, d: 0.06, v: 0.45 });
    [84, 88, 91, 96].forEach((m, i) => s.tone({ at: i * 0.045, f: hz(m) * s.k, d: i === 3 ? 0.4 : 0.12, type: 'p25', v: 0.24 }));
  },
  hurt(s) { s.tone({ f: 420, to: 110, d: 0.24, type: 'square', v: 0.3 }); s.noise({ f: 900, to: 300, d: 0.14, v: 0.45 }); },
  lose(s) {
    [69, 67, 64].forEach((m, i) => s.tone({ at: i * 0.22, f: hz(m) * s.k, d: 0.24, type: 'p25', v: 0.3 }));
    s.tone({ at: 0.66, f: hz(57) * s.k, to: hz(56) * s.k, d: 0.8, type: 'p25', v: 0.34 }); s.tone({ at: 0.66, f: hz(45) * s.k, d: 0.8, type: 'triangle', v: 0.5 });
  },
  win(s) {
    [67, 72, 76].forEach((m, i) => s.tone({ at: i * 0.1, f: hz(m) * s.k, d: 0.12, type: 'p25', v: 0.3 }));
    [67, 72, 76, 79].forEach((m) => s.tone({ at: 0.34, f: hz(m) * s.k, d: 0.9, type: 'p25', v: 0.17, hold: 0.35 }));
    s.tone({ at: 0.34, f: hz(48) * s.k, d: 0.9, type: 'triangle', v: 0.4, hold: 0.3 }); s.noise({ at: 0.34, f: 7000, type: 'highpass', d: 0.35, v: 0.1 });
  },
  click(s) { s.tone({ f: 1100, to: 800, d: 0.035, type: 'square', v: 0.15 }); s.noise({ f: 3000, d: 0.015, v: 0.25 }); },
  select(s) { s.tone({ f: hz(79) * s.k, d: 0.06, type: 'p25', v: 0.24 }); s.tone({ at: 0.06, f: hz(84) * s.k, d: 0.14, type: 'p25', v: 0.24 }); },
  error(s) { for (const at of [0, 0.13]) { s.tone({ at, f: 156, d: 0.1, type: 'square', v: 0.18, hold: 0.06 }); s.tone({ at, f: 165, d: 0.1, type: 'square', v: 0.12, hold: 0.06 }); } },
  pop(s) { const j = s.jit(150); s.tone({ f: 320 * j, to: 980 * j, d: 0.075, type: 'sine', v: 0.6 }); s.noise({ at: 0.05, f: 2400, d: 0.025, v: 0.2 }); },
  throw(s) { const j = s.jit(80); s.tone({ f: 380 * j, to: 860 * j, d: 0.2, type: 'triangle', v: 0.38 }); s.noise({ f: 900, to: 2400, d: 0.18, q: 2, v: 0.35, a: 0.04 }); },
  horn(s) { for (const [at, d] of [[0, 0.12], [0.17, 0.34]]) for (const f of [349, 440]) s.tone({ at, f, d, type: 'p25', v: 0.22, hold: d - 0.05 }); },
  crash(s) {
    s.noise({ f: 5200, to: 700, d: 0.5, q: 0.5, v: 0.75 }); s.tone({ f: 130, to: 42, d: 0.25, type: 'triangle', v: 0.7 });
    for (const [f, at] of [[683, 0.02], [947, 0.05], [1310, 0.1]]) s.tone({ at, f: f * s.jit(60), d: 0.22, type: 'square', v: 0.07 });
  },
  step(s) { s.noise({ f: 520 * s.jit(300), d: 0.045, q: 1.4, v: 0.5 }); s.tone({ f: 115 * s.jit(200), to: 70, d: 0.045, type: 'triangle', v: 0.24 }); },
  brick(s) { s.tone({ f: 210 * s.jit(100), to: 90, d: 0.09, type: 'square', v: 0.24 }); for (const at of [0, 0.045, 0.085]) s.noise({ at, f: 1500 - at * 9000, d: 0.06, q: 1.5, v: 0.55 }); },
  boom(s) { s.noise({ f: 1800, to: 90, type: 'lowpass', d: 0.75, v: 0.85 }); s.tone({ f: 120, to: 32, d: 0.55, type: 'sine', v: 0.8 }); },
  open(s) {
    s.tone({ f: 170, to: 260, d: 0.16, type: 'sawtooth', v: 0.12 }); s.noise({ f: 2200, d: 0.03, v: 0.4 });
    [72, 76, 79, 84].forEach((m, i) => s.tone({ at: 0.14 + i * 0.07, f: hz(m) * s.k, d: i === 3 ? 0.45 : 0.14, type: 'p25', v: 0.24 }));
  },
  drum(s) { const j = s.jit(60); s.tone({ f: 190 * j, to: 62 * j, d: 0.28, type: 'triangle', v: 0.85 }); s.noise({ f: 700, d: 0.05, v: 0.45 }); },
  repair(s) { for (const at of [0, 0.07, 0.14]) { s.noise({ at, f: 3400, d: 0.025, q: 3, v: 0.6 }); s.tone({ at, f: 620, d: 0.03, type: 'square', v: 0.14 }); } s.tone({ at: 0.22, f: hz(88) * s.k, d: 0.3, type: 'triangle', v: 0.42 }); },
  charge(s) { s.tone({ f: 130, to: 780, d: 0.55, type: 'p25', v: 0.26, hold: 0.45 }); s.tone({ f: 131.5, to: 789, d: 0.55, type: 'p25', v: 0.18, hold: 0.45 }); s.noise({ f: 500, to: 4500, d: 0.55, q: 3, v: 0.22, a: 0.35 }); },
  quack(s) { const j = s.jit(120); for (const [at, d] of [[0, 0.1], [0.13, 0.17]]) s.tone({ at, f: 350 * j, to: 215 * j, d, type: 'sawtooth', v: 0.85, hold: d * 0.6, bp: 1150 }); },
};
// Rätseltöne: a-Moll-Septakkord, passend zu 'koffer'.
[69, 72, 76, 79].forEach((m, i) => {
  SFX[`tone${i}`] = (s) => { s.tone({ f: hz(m), d: 0.5, type: 'triangle', v: 0.44, hold: 0.12 }); s.tone({ f: hz(m), d: 0.28, type: 'p25', v: 0.14 }); s.tone({ f: hz(m + 12), d: 0.2, type: 'sine', v: 0.14 }); };
});
export const SFX_NAMES = Object.keys(SFX);
const DUCK = { win: 1.4, lose: 1.7, tone0: 0.4, tone1: 0.4, tone2: 0.4, tone3: 0.4 };

export class Sound {
  /** context/manual sind nur für Tests: fremder (Offline-)Kontext, Musik wird dann per pump(bis) von Hand geplant. */
  constructor({ context = null, manual = false } = {}) {
    this.given = context; this.manual = manual;
    this.ctx = null; this.want = null; this.track = null; this.musicOn = true; this.sfxOn = true;
    this.last = {}; this.cache = {}; this.wokenAt = -1e9;
  }

  /** In einer Nutzergeste aufrufen; mehrfach aufrufen schadet nicht. */
  unlock() {
    if (this.dead) return;
    if (!this.ctx) {
      try { this.build(); } catch { this.ctx = null; this.dead = true; return; }
      this.listen();
    }
    this.wake();
    this.sync();
  }
  music(name) {
    this.want = name && Object.hasOwn(TRACKS, name) ? name : name ? this.want : null;
    this.sync();
  }
  setMusic(on) {
    this.musicOn = !!on;
    if (this.ctx) this.musicBus.gain.setTargetAtTime(this.musicOn ? MUSIC_VOL : 0, this.ctx.currentTime, 0.012);
    this.sync();
  }
  setSfx(on) {
    this.sfxOn = !!on;
    if (this.ctx) this.sfxBus.gain.setTargetAtTime(this.sfxOn ? SFX_VOL : 0, this.ctx.currentTime, 0.008);
  }
  sfx(name) {
    if (!this.audible(name) || !Object.hasOwn(SFX, name)) return;
    const t = this.ctx.currentTime;
    if (DUCK[name]) {
      const g = this.duck.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(name.startsWith('tone') ? 0.5 : 0.18, t, 0.02);
      g.setTargetAtTime(1, t + DUCK[name], 0.25);
    }
    const key = this.want ? TRACKS[this.want].key : 0;
    SFX[name]({
      k: 2 ** ((key > 6 ? key - 12 : key) / 12),
      jit: (cents) => 2 ** ((Math.random() * 2 - 1) * cents / 1200),
      tone: (o) => this.tone(t, o), noise: (o) => this.noise(t, o),
    });
  }
  voice(pitch) {
    if (!Number.isFinite(pitch) || pitch <= 0 || !this.audible('voice')) return;
    const f = Math.min(Math.max(pitch, 60), 2000) * 2 ** ((Math.random() - 0.5) * 0.22);
    this.tone(this.ctx.currentTime, { f, to: f * 0.94, d: 0.055, type: 'square', v: 0.12, hold: 0.022, lp: 1900 });
  }

  // ---------- intern ----------
  audible(name) {
    if (!this.ctx || !this.sfxOn) return false;
    // Solange der Kontext steht, würden sich Effekte stauen; nur direkt nach dem Aufwecken darf vorgemerkt werden.
    if (!this.manual && this.ctx.state !== 'running' && performance.now() - this.wokenAt > 300) return false;
    const t = this.ctx.currentTime;
    if (t - (this.last[name] ?? -1) < SFX_GAP) return false;
    this.last[name] = t;
    return true;
  }
  build() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    const ctx = this.ctx = this.given || new AC({ latencyHint: 'interactive' });
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.18;
    comp.connect(gain(MASTER_VOL, ctx.destination));
    this.musicBus = gain(this.musicOn ? MUSIC_VOL : 0, comp);
    this.duck = gain(1, this.musicBus);
    this.sfxBus = gain(this.sfxOn ? SFX_VOL : 0, comp);
    const pulse = (duty) => {
      const n = 32, re = new Float32Array(n), im = new Float32Array(n);
      for (let i = 1; i < n; i++) re[i] = 2 / (i * Math.PI) * Math.sin(i * Math.PI * duty);
      return ctx.createPeriodicWave(re, im);
    };
    this.waves = { p25: pulse(0.25), p12: pulse(0.125) };
    this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  listen() {
    if (this.manual) return;
    const hidden = () => document.visibilityState === 'hidden';
    const visible = () => { if (hidden()) this.sleep(); else this.wake(); };
    document.addEventListener('visibilitychange', visible);
    addEventListener('pagehide', () => this.sleep());
    addEventListener('pageshow', visible);
    addEventListener('focus', visible);
    // iOS meldet nach Anrufen oder Siri 'interrupted' und braucht oft eine neue Geste.
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
      addEventListener(e, () => { if (this.ctx.state !== 'running') this.wake(); }, { capture: true, passive: true });
    }
    this.ctx.addEventListener('statechange', () => {
      if (this.ctx.state === 'running' && hidden()) this.sleep();
      else if (this.ctx.state === 'running' && this.track) this.pump();
    });
  }
  wake() {
    if (this.manual || document.visibilityState === 'hidden') return;
    if (this.ctx.state !== 'running') this.wokenAt = performance.now();
    this.asleep = false;
    // Auch bei 'running': ein gerade noch laufendes suspend() wird so sicher wieder aufgehoben.
    try { this.ctx.resume()?.catch(() => {}); } catch { /* nächste Geste versucht es erneut */ }
    this.clock();
  }
  sleep() {
    if (this.manual) return;
    this.asleep = true;
    this.clock();
    try { this.ctx.suspend()?.catch(() => {}); } catch { /* schon angehalten */ }
  }
  clock() {
    const need = !!this.track && !this.asleep && !this.manual;
    if (need && !this.timer) this.timer = setInterval(() => this.pump(), TICK);
    else if (!need && this.timer) { clearInterval(this.timer); this.timer = 0; }
  }
  /** Gleicht das laufende Stück mit dem gewünschten ab. */
  sync() {
    if (!this.ctx) return;
    const name = this.musicOn ? this.want : null;
    if (name === (this.track?.name ?? null)) return;
    const now = this.ctx.currentTime, old = this.track;
    if (old) {
      // Bereits geplante Noten laufen in die Blende und enden von selbst.
      old.out.gain.setTargetAtTime(0, now, 0.06);
      if (!this.manual) setTimeout(() => old.nodes.forEach((n) => n.disconnect()), 900);
    }
    this.track = null;
    if (name) {
      const song = this.cache[name] ??= compile(name), out = this.ctx.createGain();
      out.gain.value = song.vol;
      out.connect(this.duck);
      const nodes = [out];
      let send = null;
      if (song.echo) {
        const delay = this.ctx.createDelay(1), back = this.ctx.createGain(), lp = this.ctx.createBiquadFilter();
        send = this.ctx.createGain();
        send.gain.value = song.echo; delay.delayTime.value = song.spb * 0.75; back.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2200;
        send.connect(delay); delay.connect(lp); lp.connect(out); lp.connect(back); back.connect(delay);
        nodes.push(send, delay, lp, back);
      }
      this.track = { name, song, out, send, nodes, i: 0, start: now + (old ? 0.24 : 0.08) };
      if (!this.manual) this.pump();
    }
    this.clock();
  }
  /** Plant alle Noten bis zum Zeitpunkt "until". */
  pump(until) {
    const tr = this.track;
    if (!tr) return;
    const now = this.ctx.currentTime, { events, length } = tr.song;
    until ??= now + LOOKAHEAD;
    for (;;) {
      const ev = events[tr.i], t = tr.start + ev.t;
      if (t >= until) break;
      // Nach einem Hänger das Stück verschieben, statt verpasste Noten auf einmal nachzuholen.
      if (t < now) { tr.start += now - t + 0.05; continue; }
      if (ev.drum) this.beat(t, ev, tr.out); else this.note(t, ev, tr);
      if (++tr.i === events.length) { tr.i = 0; tr.start += length; }
    }
  }
  osc(type, f, t, end, to, detune = 0) {
    const o = this.ctx.createOscillator();
    if (this.waves[type]) o.setPeriodicWave(this.waves[type]); else o.type = type;
    o.frequency.value = f; o.detune.value = detune;
    o.connect(to); o.start(t); o.stop(end);
    return o;
  }
  filter(type, f, q, to) {
    const n = this.ctx.createBiquadFilter();
    n.type = type; n.frequency.value = f; n.Q.value = q;
    n.connect(to);
    return n;
  }
  env(to) { const g = this.ctx.createGain(); g.gain.value = 0; g.connect(to); return g; }
  note(t, ev, tr) {
    const I = INST[ev.inst], f = hz(ev.midi), v = ev.v * 0.3;
    const off = t + Math.max(I.ring || 0, ev.d * 0.92), end = off + I.rel * 5;
    const g = this.env(tr.out);
    if (tr.send && (ev.voice === 'lead' || ev.voice === 'arp')) g.connect(tr.send);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + I.a);
    g.gain.setTargetAtTime(v * I.sus, t + I.a, I.decay);
    g.gain.setTargetAtTime(0, off, I.rel);
    const lp = this.filter('lowpass', I.lp, 0.5, g);
    for (const [type, amt, cents] of I.w) {
      const mix = this.ctx.createGain();
      mix.gain.value = amt; mix.connect(lp);
      const o = this.osc(type, f, t, end, mix, cents);
      // Nur lange Töne bekommen ein verzögertes Vibrato.
      if (I.vib && ev.d > 0.4) {
        const depth = this.ctx.createGain();
        depth.gain.setValueAtTime(0, t + 0.18); depth.gain.linearRampToValueAtTime(I.vib, t + 0.4);
        depth.connect(o.detune);
        this.osc('sine', 5.6, t, end, depth);
      }
    }
  }
  beat(t, { drum, v }, out) {
    const N = (o) => this.noise(t, { ...o, v: o.v * v, out }), T = (o) => this.tone(t, { ...o, v: o.v * v, out });
    if (drum === 'k') { T({ f: 155, to: 46, d: 0.15, type: 'sine', v: 0.5 }); N({ f: 1800, d: 0.012, v: 0.12 }); }
    else if (drum === 's') { N({ f: 2100, d: 0.12, q: 0.6, v: 0.26 }); T({ f: 230, to: 150, d: 0.07, type: 'triangle', v: 0.2 }); }
    else if (drum === 'h') N({ f: 7500, type: 'highpass', d: 0.035, v: 0.09 });
    else if (drum === 'o') N({ f: 7000, type: 'highpass', d: 0.17, v: 0.09 });
    else if (drum === 'c') for (const at of [0, 0.012, 0.026]) N({ at, f: 1500, d: at ? 0.13 : 0.02, q: 1.2, v: 0.2 });
    else if (drum === 't') T({ f: 210, to: 85, d: 0.18, type: 'triangle', v: 0.45 });
    else if (drum === 'w' || drum === 'v') T({ f: drum === 'w' ? 1050 : 760, d: 0.045, type: 'sine', v: 0.2 });
  }
  // f -> to: Tonhöhenverlauf, d: Länge, hold: Zeit auf vollem Pegel, lp/bp: Filter
  tone(t0, { at = 0, f, to, d, type, v, hold = 0, lp, bp, out = this.sfxBus }) {
    const t = t0 + at, end = t + d + 0.03, g = this.env(out);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.003);
    if (hold) g.gain.setValueAtTime(v, t + hold);
    g.gain.exponentialRampToValueAtTime(v * 0.015, t + d);
    g.gain.linearRampToValueAtTime(0, t + d + 0.01);
    const dest = lp ? this.filter('lowpass', lp, 0.6, g) : bp ? this.filter('bandpass', bp, 2.5, g) : g;
    const o = this.osc(type, f, t, end, dest);
    if (to) { o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); }
  }
  noise(t0, { at = 0, f, to, d, q = 0.8, type = 'bandpass', v, a = 0.002, out = this.sfxBus }) {
    const t = t0 + at, g = this.env(out), n = this.filter(type, f, q, g), src = this.ctx.createBufferSource();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(v * 0.015, t + d);
    g.gain.linearRampToValueAtTime(0, t + d + 0.01);
    if (to) { n.frequency.setValueAtTime(f, t); n.frequency.exponentialRampToValueAtTime(to, t + d); }
    src.buffer = this.hiss; src.loop = true;
    src.connect(n); src.start(t, Math.random() * 0.9); src.stop(t + d + 0.03);
  }
}
