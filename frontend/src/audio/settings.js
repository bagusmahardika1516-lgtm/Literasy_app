// Pengaturan suara (ADR-026). Musik & bunyi klik dikendalikan terpisah.
// - musicOn: hanya untuk sesi ini (tidak disimpan) — musik tidak pernah berbunyi sendiri saat aplikasi dibuka;
//   siswa harus menekan "Putar Musik" lagi.
// - musicVolume & clickOn: disimpan di HP ini (preferensi perangkat, bukan data siswa).

/** @typedef {{ musicOn: boolean, musicVolume: number, clickOn: boolean }} AudioSettings */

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
  const base = { musicOn: false, musicVolume: DEFAULT_VOLUME, clickOn: false };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return base;
    return {
      musicOn: false,
      musicVolume: 'musicVolume' in saved ? clampVolume(saved.musicVolume) : DEFAULT_VOLUME,
      clickOn: saved.clickOn === true,
    };
  } catch {
    return base;
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ musicVolume: state.musicVolume, clickOn: state.clickOn }));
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
  if (next.musicOn === state.musicOn && next.musicVolume === state.musicVolume && next.clickOn === state.clickOn) {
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
