// Komposisi "Calm Piano" ORISINAL Literasy (ADR-027): piano tunggal, tempo pelan, tanpa drum.
// Tangan kiri: akor pecah (arpeggio) yang lembut; tangan kanan: melodi sederhana yang ditulis khusus
// untuk aplikasi ini. Progresi akor diatonik do mayor adalah pola harmoni umum (tidak berhak cipta).
import { fitLoop, rng } from './composition.js';

export const BPM = 64;
export const BEATS_PER_BAR = 4;
export const BARS = 16;
const BEAT = 60 / BPM;
export const LOOP_SECONDS = BARS * BEATS_PER_BAR * BEAT;

// Nada akor tangan kiri (MIDI), dari rendah ke tinggi
const CHORDS = {
  Cmaj7: [48, 55, 59, 64],
  Am7: [45, 52, 55, 60],
  Fmaj7: [41, 48, 52, 57],
  G: [43, 50, 55, 59],
  Em7: [40, 47, 50, 55],
  Gsus4: [43, 50, 55, 60],
  CE: [40, 48, 52, 55], // C/E
  Dm7: [38, 45, 48, 53],
  Csus2: [48, 55, 60, 62],
};

export const PROGRESSION = [
  'Cmaj7',
  'Am7',
  'Fmaj7',
  'G',
  'Cmaj7',
  'Em7',
  'Fmaj7',
  'Gsus4',
  'Am7',
  'Em7',
  'Fmaj7',
  'CE',
  'Dm7',
  'G',
  'Fmaj7',
  'Csus2',
];

// Melodi tangan kanan: [ketukan, midi, durasi ketukan] per birama
const MELODY = [
  [
    [0, 67, 1.5],
    [1.5, 69, 0.5],
    [2, 71, 1],
    [3, 72, 1],
  ],
  [
    [0, 76, 2],
    [2, 74, 1],
    [3, 72, 1],
  ],
  [
    [0, 69, 1.5],
    [1.5, 72, 0.5],
    [2, 76, 2],
  ],
  [
    [0, 74, 3],
    [3, 71, 1],
  ],
  [
    [0, 67, 1.5],
    [1.5, 69, 0.5],
    [2, 71, 1],
    [3, 76, 1],
  ],
  [
    [0, 74, 2],
    [2, 71, 1],
    [3, 67, 1],
  ],
  [
    [0, 69, 1],
    [1, 72, 1],
    [2, 76, 1],
    [3, 74, 1],
  ],
  [
    [0, 72, 2],
    [2, 74, 2],
  ],
  [
    [0, 72, 1.5],
    [1.5, 71, 0.5],
    [2, 69, 2],
  ],
  [
    [0, 67, 1],
    [1, 71, 1],
    [2, 74, 2],
  ],
  [
    [0, 72, 1.5],
    [1.5, 69, 0.5],
    [2, 65, 2],
  ],
  [
    [0, 67, 3],
    [3, 64, 1],
  ],
  [
    [0, 65, 1],
    [1, 69, 1],
    [2, 72, 1.5],
    [3.5, 74, 0.5],
  ],
  [
    [0, 74, 2],
    [2, 71, 1],
    [3, 67, 1],
  ],
  [
    [0, 69, 2],
    [2, 72, 2],
  ],
  [[0, 72, 3.5]],
];

// Pola arpeggio tangan kiri (indeks nada akor) pada tiap ketukan setengah
const ARP = [0, 1, 2, 1, 3, 1, 2, 1];

/** @returns {import('./composition.js').NoteEvent[]} */
export function composition() {
  const rand = rng(64);
  /** @type {import('./composition.js').NoteEvent[]} */
  const ev = [];
  const at = (bar, beat) => (bar * BEATS_PER_BAR + beat) * BEAT;
  PROGRESSION.forEach((name, bar) => {
    const notes = CHORDS[name];
    ARP.forEach((k, i) => {
      const first = i === 0;
      ev.push({
        inst: 'piano',
        t: at(bar, i / 2),
        dur: (first ? 3.5 : 1.5) * BEAT, // nada dasar ditahan (seperti pedal)
        midi: notes[k],
        vel: (first ? 0.5 : 0.3) * (0.9 + rand() * 0.2),
      });
    });
    MELODY[bar].forEach(([beat, midi, d]) => {
      ev.push({ inst: 'piano', t: at(bar, beat), dur: d * BEAT, midi, vel: 0.62 * (0.92 + rand() * 0.16) });
    });
  });
  return fitLoop(ev, LOOP_SECONDS);
}
