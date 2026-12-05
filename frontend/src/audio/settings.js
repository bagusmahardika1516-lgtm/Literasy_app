// Pengaturan suara (ADR-026, ADR-027). Musik & bunyi klik dikendalikan terpisah.
// - musicOn: hanya untuk sesi ini (tidak disimpan) — musik tidak pernah berbunyi sendiri saat aplikasi dibuka;
//   siswa harus menekan "Putar Musik" lagi.
// - track, musicVolume & clickOn: disimpan di HP ini (preferensi perangkat, bukan data siswa).
import { DEFAULT_TRACK, isTrackId } from './tracks.js';

/** @typedef {{ musicOn: boolean, musicVolume: number, clickOn: boolean,
 *   track: import('./tracks.js').TrackId }} AudioSettings */

const KEY = 'literasy.audio';
export const DEFAULT_VOLUME = 0.2;

/** @type {AudioSettings} */
let state = load();
const listeners = new Set();

/** @param {unknown} v */
export function clampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return DEFAULT_VOLUME;
  return Math.min(1, Math.max(0, n));
}

/** @returns {AudioSettings} */
function load() {
  const base = { musicOn: false, musicVolume: DEFAULT_VOLUME, clickOn: false, track: DEFAULT_TRACK };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return base;
    return {
      musicOn: false,
      musicVolume: 'musicVolume' in saved ? clampVolume(saved.musicVolume) : DEFAULT_VOLUME,
      clickOn: saved.clickOn === true,
      track: isTrackId(saved.track) ? saved.track : DEFAULT_TRACK,
    };
  } catch {
    return base;
  }
}

function save() {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ musicVolume: state.musicVolume, clickOn: state.clickOn, track: state.track }),
    );
  } catch {
    // penyimpanan penuh/diblokir: pengaturan tetap berlaku selama sesi
  }
}

/** @returns {AudioSettings} */
export function getSettings() {
  return state;
}

/** @param {Partial<AudioSettings>} patch */
export function setSettings(patch) {
  const next = { ...state, ...patch };
  next.musicVolume = clampVolume(next.musicVolume);
  next.musicOn = Boolean(next.musicOn);
  next.clickOn = Boolean(next.clickOn);
  if (!isTrackId(next.track)) next.track = state.track;
  if (
    next.musicOn === state.musicOn &&
    next.musicVolume === state.musicVolume &&
    next.clickOn === state.clickOn &&
    next.track === state.track
  ) {
    return;
  }
  state = next;
  save();
  listeners.forEach((fn) => fn());
}

/** @param {() => void} fn */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Hanya untuk tes: muat ulang dari localStorage. */
export function _reload() {
  state = load();
}
