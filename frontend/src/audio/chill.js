// Komposisi "Chill Instrumental" ORISINAL Literasy (ADR-027): pad lembut, arpeggio petik, bas, dan
// ketukan ringan — modern & santai, tanpa vokal. Progresi vi–IV–I–V adalah pola harmoni umum
// (tidak berhak cipta); melodi & pola ritme ditulis khusus untuk aplikasi ini.
import { fitLoop, rng } from './composition.js';

export const BPM = 84;
export const BEATS_PER_BAR = 4;
export const BARS = 16;
const BEAT = 60 / BPM;
export const LOOP_SECONDS = BARS * BEATS_PER_BAR * BEAT;

// pad: nada akor (MIDI); bass: nada dasar
const CHORDS = {
  Am9: { notes: [60, 64, 67, 71], bass: 45 },
  Fmaj9: { notes: [57, 60, 64, 67], bass: 41 },
  Cmaj7: { notes: [55, 59, 60, 64], bass: 48 },
  G6: { notes: [55, 59, 62, 64], bass: 43 },
  Dm9: { notes: [53, 57, 60, 64], bass: 38 },
  Em7: { notes: [55, 59, 62, 64], bass: 40 },
};

export const PROGRESSION = [
  'Am9',
  'Fmaj9',
  'Cmaj7',
  'G6',
  'Am9',
  'Fmaj9',
  'Cmaj7',
  'G6',
  'Am9',
  'Fmaj9',
  'Cmaj7',
  'G6',
  'Dm9',
  'Fmaj9',
  'Em7',
  'G6',
];

// Melodi (birama 8–15): [ketukan, midi, durasi ketukan]
const MELODY = {
  8: [
    [0, 76, 1],
    [1, 74, 0.5],
    [1.5, 72, 1.5],
    [3, 69, 1],
  ],
  9: [
    [0, 72, 2],
    [2.5, 69, 1],
  ],
  10: [
    [0, 67, 1],
    [1, 72, 1],
    [2, 76, 1.5],
  ],
  11: [[0, 74, 3]],
  12: [
    [0, 72, 1],
    [1, 74, 0.5],
    [1.5, 72, 1.5],
    [3, 69, 1],
  ],
  13: [
    [0, 72, 1.5],
    [2, 76, 1.5],
  ],
  14: [
    [0, 74, 2],
    [2, 71, 1.5],
  ],
  15: [
    [0, 67, 2],
    [2.5, 71, 1],
  ],
};

const ARP = [0, 1, 2, 3, 2, 1, 2, 3];

/** @returns {import('./composition.js').NoteEvent[]} */
export function composition() {
  const rand = rng(84);
  /** @type {import('./composition.js').NoteEvent[]} */
  const ev = [];
  const at = (bar, beat) => (bar * BEATS_PER_BAR + beat) * BEAT;
  PROGRESSION.forEach((name, bar) => {
    const chord = CHORDS[name];
    // Pad: akor panjang yang masuk perlahan
    chord.notes.forEach((m) => ev.push({ inst: 'pad', t: at(bar, 0), dur: 3.8 * BEAT, midi: m, vel: 0.5 }));
    // Bas
    ev.push({ inst: 'bass', t: at(bar, 0), dur: 1.5 * BEAT, midi: chord.bass, vel: 0.85 });
    ev.push({ inst: 'bass', t: at(bar, 2.5), dur: 1.2 * BEAT, midi: chord.bass, vel: 0.65 });
    // Arpeggio petik mulai birama 4
    if (bar >= 4) {
      ARP.forEach((k, i) => {
        ev.push({
          inst: 'pluck',
          t: at(bar, i / 2),
          dur: 0.45 * BEAT,
          midi: chord.notes[k] + 12,
          vel: (i % 2 ? 0.3 : 0.45) * (0.85 + rand() * 0.3),
        });
      });
    }
    // Ketukan ringan mulai birama 2; rim & shaker mulai birama 4
    if (bar >= 2) {
      ev.push({ inst: 'kick', t: at(bar, 0), dur: 0.3, vel: 0.7 });
      ev.push({ inst: 'kick', t: at(bar, 2.5), dur: 0.3, vel: 0.5 });
    }
    if (bar >= 4) {
      ev.push({ inst: 'snare', t: at(bar, 1), dur: 0.12, vel: 0.45 });
      ev.push({ inst: 'snare', t: at(bar, 3), dur: 0.12, vel: 0.45 });
      for (let i = 0; i < 8; i += 1) {
        ev.push({ inst: 'hat', t: at(bar, i / 2), dur: 0.04, vel: (i % 2 ? 0.22 : 0.32) * (0.85 + rand() * 0.3) });
      }
    }
    (MELODY[bar] ?? []).forEach(([beat, midi, d]) => {
      ev.push({ inst: 'bell', t: at(bar, beat), dur: d * BEAT, midi, vel: 0.6 });
    });
  });
  return fitLoop(ev, LOOP_SECONDS);
}
