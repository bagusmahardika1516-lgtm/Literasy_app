// Pemutar suara tunggal untuk seluruh aplikasi (ADR-026, ADR-027). Musik & klik memakai jalur volume terpisah
// sehingga tidak saling mengganggu. AudioContext dibuat hanya dari tekanan tombol siswa
// (kebijakan autoplay browser) — tidak ada suara sebelum interaksi.
// Hanya SATU lagu yang berbunyi: berganti lagu = lagu lama memudar & berhenti, lagu baru masuk perlahan.
import { clickSamples, renderTrack } from './render.js';
import { DEFAULT_TRACK, getTrack } from './tracks.js';

const MUSIC_MAX_GAIN = 0.8; // volume 100% di pengaturan
const CLICK_GAIN = 0.18; // klik pelan
const CLICK_GAP_MS = 70; // klik beruntun lebih rapat dari ini diabaikan (tidak bertumpuk)
const FADE_IN = 0.8;
const FADE_OUT = 0.3;

/** @type {AudioContext | null} */
let ctx = null;
let musicGain = null; // volume musik pilihan siswa
let clickGain = null;
/** @type {{ id: string, source: AudioBufferSourceNode, fade: GainNode } | null} */
let current = null;
/** @type {Map<string, Promise<AudioBuffer>>} lagu yang sudah/sedang dirender */
const buffers = new Map();
let clickBuffer = null;
let clickSource = null;
let lastClick = 0;
/** @type {string | null} lagu yang diminta (dipakai saat render selesai / layar kembali terlihat) */
let wanted = null;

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

/** @param {string} id */
function loadTrack(id) {
  if (!buffers.has(id)) {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const p = renderTrack(Offline, getTrack(id));
    buffers.set(id, p);
    p.catch(() => buffers.delete(id)); // gagal → boleh dicoba lagi
  }
  return buffers.get(id);
}

/** Lagu yang sedang berbunyi memudar lalu berhenti. */
function fadeOutCurrent() {
  if (!ctx || !current) return;
  const { source, fade } = current;
  current = null;
  const now = ctx.currentTime;
  fade.gain.cancelScheduledValues(now);
  fade.gain.setValueAtTime(fade.gain.value, now);
  fade.gain.linearRampToValueAtTime(0, now + FADE_OUT);
  try {
    source.stop(now + FADE_OUT + 0.05);
  } catch {
    // sudah berhenti
  }
}

/**
 * Putar lagu (berulang) dengan volume 0–1, atau ganti ke lagu lain. Dipanggil dari tekanan tombol.
 * @param {number} volume
 * @param {string} [trackId]
 */
export async function startMusic(volume, trackId = DEFAULT_TRACK) {
  if (!isAudioSupported()) throw new Error('Browser ini belum mendukung musik.');
  ensureContext();
  const id = getTrack(trackId).id;
  wanted = id;
  setMusicVolume(volume);
  if (current?.id === id) return;
  const buf = await loadTrack(id);
  if (wanted !== id || current?.id === id) return; // sudah diganti/dihentikan selama disiapkan
  fadeOutCurrent();
  const source = ctx.createBufferSource();
  source.buffer = buf;
  source.loop = true;
  const fade = ctx.createGain();
  source.connect(fade).connect(musicGain);
  const now = ctx.currentTime;
  fade.gain.setValueAtTime(0, now);
  fade.gain.linearRampToValueAtTime(1, now + FADE_IN); // masuk perlahan
  source.start();
  current = { id, source, fade };
}

export function stopMusic() {
  wanted = null;
  fadeOutCurrent();
}

/** Lagu yang sedang berbunyi (untuk tes & tampilan), atau null. */
export function playingTrack() {
  return current?.id ?? null;
}

/** @param {number} volume 0–1 */
export function setMusicVolume(volume) {
  if (!ctx) return;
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
