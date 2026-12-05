// Pemutar suara tunggal untuk seluruh aplikasi (ADR-026). Musik & klik memakai jalur volume terpisah
// sehingga tidak saling mengganggu. AudioContext dibuat hanya dari tekanan tombol siswa
// (kebijakan autoplay browser) — tidak ada suara sebelum interaksi.
import { clickSamples, renderLofi } from './render.js';

const MUSIC_MAX_GAIN = 0.8; // volume 100% di pengaturan
const CLICK_GAIN = 0.18; // klik pelan
const CLICK_GAP_MS = 70; // klik beruntun lebih rapat dari ini diabaikan (tidak bertumpuk)

/** @type {AudioContext | null} */
let ctx = null;
let musicGain = null;
let clickGain = null;
let musicSource = null;
let musicBuffer = null;
let musicPromise = null;
let clickBuffer = null;
let clickSource = null;
let lastClick = 0;
let wanted = false; // musik diminta menyala (dipakai saat render selesai / layar kembali terlihat)

export function isAudioSupported() {
  return typeof window !== 'undefined' && Boolean(window.AudioContext || window.webkitAudioContext);
}

/** Harus dipanggil dari dalam penanganan tekanan tombol. */
function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
    return ctx;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  ctx = new Ctor({ latencyHint: 'interactive' });
  musicGain = ctx.createGain();
  musicGain.gain.value = 0;
  musicGain.connect(ctx.destination);
  clickGain = ctx.createGain();
  clickGain.gain.value = CLICK_GAIN;
  clickGain.connect(ctx.destination);
  return ctx;
}

function loadMusic() {
  if (musicBuffer) return Promise.resolve(musicBuffer);
  if (!musicPromise) {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    musicPromise = renderLofi(Offline).then((buf) => {
      musicBuffer = buf;
      return buf;
    });
    musicPromise.catch(() => {
      musicPromise = null;
    });
  }
  return musicPromise;
}

/**
 * Mulai musik lo-fi (berulang) dengan volume 0–1. Dipanggil dari tombol "Putar Musik".
 * @param {number} volume
 */
export async function startMusic(volume) {
  if (!isAudioSupported()) throw new Error('Browser ini belum mendukung musik.');
  ensureContext();
  wanted = true;
  const buf = await loadMusic();
  if (!wanted || musicSource) return;
  musicSource = ctx.createBufferSource();
  musicSource.buffer = buf;
  musicSource.loop = true;
  musicSource.connect(musicGain);
  const now = ctx.currentTime;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setValueAtTime(0, now);
  musicGain.gain.linearRampToValueAtTime(volume * MUSIC_MAX_GAIN, now + 0.8); // masuk perlahan
  musicSource.start();
}

export function stopMusic() {
  wanted = false;
  if (!ctx || !musicSource) return;
  const src = musicSource;
  musicSource = null;
  const now = ctx.currentTime;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setValueAtTime(musicGain.gain.value, now);
  musicGain.gain.linearRampToValueAtTime(0, now + 0.25);
  try {
    src.stop(now + 0.3);
  } catch {
    // sudah berhenti
  }
}

/** @param {number} volume 0–1 */
export function setMusicVolume(volume) {
  if (!ctx || !musicSource) return;
  const now = ctx.currentTime;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setTargetAtTime(volume * MUSIC_MAX_GAIN, now, 0.05);
}

/** Klik lembut; klik sebelumnya dihentikan & klik terlalu rapat diabaikan agar tidak bertumpuk. */
export function playClick() {
  if (!isAudioSupported()) return;
  const t = performance.now();
  if (t - lastClick < CLICK_GAP_MS) return;
  lastClick = t;
  ensureContext();
  if (!clickBuffer) {
    const data = clickSamples(ctx.sampleRate);
    clickBuffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
    clickBuffer.getChannelData(0).set(data);
  }
  try {
    clickSource?.stop();
  } catch {
    // sudah selesai
  }
  clickSource = ctx.createBufferSource();
  clickSource.buffer = clickBuffer;
  clickSource.connect(clickGain);
  clickSource.start();
}

/** Layar disembunyikan (HP dikunci/pindah aplikasi): jeda; terlihat lagi: lanjut bila musik masih diminta. */
export function onVisibility(hidden) {
  if (!ctx) return;
  if (hidden) ctx.suspend().catch(() => {});
  else if (wanted || clickBuffer) ctx.resume().catch(() => {});
}
