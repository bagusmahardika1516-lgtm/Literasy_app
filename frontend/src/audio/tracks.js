// Daftar musik latar yang bisa dipilih siswa (ADR-027). Semuanya komposisi orisinal Literasy yang
// disintesis di perangkat — tanpa file/rekaman pihak ketiga, tanpa suara hujan/ombak/angin/lingkungan.
import * as chill from './chill.js';
import * as lofi from './composition.js';
import * as piano from './piano.js';

/**
 * @typedef {{ id: TrackId, title: string, description: string, bpm: number, beatsPerBar: number,
 *   bars: number, loopSeconds: number, events: () => import('./composition.js').NoteEvent[],
 *   warm: number, level?: number, mix: Partial<Record<import('./composition.js').Instrument, number>> }} Track
 * @typedef {'lofi' | 'piano' | 'chill'} TrackId
 */

/** @type {Track[]} */
export const TRACKS = [
  {
    id: 'lofi',
    title: 'Soft Lo-fi',
    description: 'Lo-fi santai dengan ketukan lembut.',
    bpm: lofi.BPM,
    beatsPerBar: lofi.BEATS_PER_BAR,
    bars: lofi.BARS,
    loopSeconds: lofi.LOOP_SECONDS,
    events: lofi.composition,
    warm: 3200,
    mix: {},
  },
  {
    id: 'piano',
    title: 'Calm Piano',
    description: 'Piano tenang dengan melodi sederhana.',
    bpm: piano.BPM,
    beatsPerBar: piano.BEATS_PER_BAR,
    bars: piano.BARS,
    loopSeconds: piano.LOOP_SECONDS,
    events: piano.composition,
    warm: 4200,
    mix: {},
  },
  {
    id: 'chill',
    title: 'Chill Instrumental',
    description: 'Instrumental modern yang santai, tanpa vokal.',
    bpm: chill.BPM,
    beatsPerBar: chill.BEATS_PER_BAR,
    bars: chill.BARS,
    loopSeconds: chill.LOOP_SECONDS,
    events: chill.composition,
    warm: 3600,
    level: 0.84, // sedikit lebih padat → diturunkan agar sama keras dengan dua lagu lain
    mix: { bell: 0.05, kick: 0.42 },
  },
];

export const DEFAULT_TRACK = 'lofi';

/** @param {unknown} id @returns {id is TrackId} */
export function isTrackId(id) {
  return TRACKS.some((t) => t.id === id);
}

/** @param {string} id @returns {Track} */
export function getTrack(id) {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
