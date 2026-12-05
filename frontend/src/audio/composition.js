// Komposisi "Soft Lo-fi" ORISINAL Literasy (ADR-026, ADR-027) — ditulis sebagai data, dirender di browser
// (render.js). Tanpa desis/letupan piringan hitam atau suara lingkungan (hujan, ombak, dll.).
// Tidak memakai sampel/rekaman pihak ketiga, jadi bebas lisensi. Progresi akor ii–V–I–vi adalah
// pola harmoni umum (tidak berhak cipta); melodi & pola ritme ditulis khusus untuk aplikasi ini.

/** @typedef {'keys' | 'bass' | 'bell' | 'kick' | 'snare' | 'hat' | 'piano' | 'pad' | 'pluck'} Instrument */
/** @typedef {{ inst: Instrument, t: number, dur: number, midi?: number, vel: number }} NoteEvent */

export const BPM = 70;
export const BEAT = 60 / BPM; // detik per ketukan
export const BEATS_PER_BAR = 4;
export const BARS = 16;
export const LOOP_SECONDS = BARS * BEATS_PER_BAR * BEAT;
const SWING = 0.62; // ketukan "dan" digeser sedikit (rasa swing lo-fi)

// Voicing akor (MIDI) + akar bas
const CHORDS = {
  Dm9: { notes: [53, 57, 60, 64], bass: 38 },
  G13: { notes: [53, 59, 64, 69], bass: 43 },
  Cmaj9: { notes: [52, 55, 59, 62], bass: 36 },
  Am9: { notes: [55, 59, 60, 64], bass: 45 },
  Fmaj7: { notes: [57, 60, 64, 65], bass: 41 },
  Em7: { notes: [55, 59, 62, 64], bass: 40 },
};

export const PROGRESSION = [
  'Dm9',
  'G13',
  'Cmaj9',
  'Am9',
  'Dm9',
  'G13',
  'Cmaj9',
  'Am9',
  'Fmaj7',
  'Em7',
  'Dm9',
  'Cmaj9',
  'Fmaj7',
  'Em7',
  'Dm9',
  'G13',
];

// Melodi pentatonik lembut: [ketukan, midi, durasi ketukan] per birama (indeks 0..15)
const MELODY = {
  4: [
    [0.5, 69, 0.5],
    [1, 72, 1],
    [2 + SWING, 74, 0.5],
    [3, 72, 1],
  ],
  5: [
    [0, 74, 1.5],
    [2, 72, 0.5],
    [2 + SWING, 69, 1],
  ],
  6: [
    [0, 67, 1],
    [1, 69, 0.5],
    [1 + SWING, 72, 1.5],
    [3.5, 76, 0.4],
  ],
  7: [
    [0, 74, 2],
    [3, 72, 0.8],
  ],
  12: [
    [0.5, 72, 0.5],
    [1, 76, 1],
    [2 + SWING, 74, 0.5],
    [3, 72, 1],
  ],
  13: [
    [0, 71, 1.5],
    [2, 67, 0.5],
    [2 + SWING, 69, 1],
  ],
  14: [
    [0, 69, 1],
    [1, 72, 0.5],
    [1 + SWING, 74, 1.5],
    [3.5, 72, 0.4],
  ],
  15: [
    [0, 71, 2],
    [2 + SWING, 74, 0.6],
  ],
};

/** Pseudo-acak berbenih (mulberry32) agar hasil render selalu sama. @param {number} seed */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number} midi */
export function midiToHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Seluruh peristiwa nada satu putaran (waktu dalam detik, semuanya selesai sebelum putaran berakhir). */
export function composition() {
  const rand = rng(2026);
  /** @type {NoteEvent[]} */
  const ev = [];
  const at = (bar, beat) => (bar * BEATS_PER_BAR + beat) * BEAT;

  PROGRESSION.forEach((name, bar) => {
    const chord = CHORDS[name];
    // Piano elektrik: akor panjang di awal birama + sentuhan lembut di "dan" ketukan 3, sedikit "strum"
    chord.notes.forEach((m, k) => {
      ev.push({ inst: 'keys', t: at(bar, 0) + k * 0.014, dur: 2.4 * BEAT, midi: m, vel: 0.85 - k * 0.05 });
      ev.push({ inst: 'keys', t: at(bar, 2 + SWING) + k * 0.01, dur: 1.1 * BEAT, midi: m, vel: 0.5 });
    });
    // Bas
    ev.push({ inst: 'bass', t: at(bar, 0), dur: 1.6 * BEAT, midi: chord.bass, vel: 0.9 });
    ev.push({ inst: 'bass', t: at(bar, 2 + SWING), dur: 0.9 * BEAT, midi: chord.bass, vel: 0.7 });
    if (bar % 2 === 1) ev.push({ inst: 'bass', t: at(bar, 3.5), dur: 0.4 * BEAT, midi: chord.bass + 7, vel: 0.5 });
    // Drum lembut
    ev.push({ inst: 'kick', t: at(bar, 0), dur: 0.35, vel: 0.9 });
    ev.push({ inst: 'kick', t: at(bar, 2 + SWING), dur: 0.35, vel: 0.65 });
    ev.push({ inst: 'snare', t: at(bar, 1), dur: 0.18, vel: 0.8 });
    ev.push({ inst: 'snare', t: at(bar, 3), dur: 0.18, vel: 0.8 });
    for (let i = 0; i < 8; i += 1) {
      const beat = Math.floor(i / 2) + (i % 2 ? SWING - 0.12 : 0);
      ev.push({ inst: 'hat', t: at(bar, beat), dur: 0.05, vel: (i % 2 ? 0.35 : 0.6) * (0.8 + rand() * 0.4) });
    }
    // Melodi
    (MELODY[bar] ?? []).forEach(([beat, m, d]) => {
      ev.push({ inst: 'bell', t: at(bar, beat), dur: d * BEAT, midi: m, vel: 0.7 });
    });
  });
  return ev.sort((a, b) => a.t - b.t);
}

/**
 * Batasi durasi agar setiap nada selesai sebelum putaran berakhir (sambungan loop mulus).
 * @param {NoteEvent[]} ev @param {number} loopSeconds
 */
export function fitLoop(ev, loopSeconds) {
  return ev
    .map((e) => ({ ...e, dur: Math.max(0.05, Math.min(e.dur, loopSeconds - e.t - 0.05)) }))
    .sort((a, b) => a.t - b.t);
}
