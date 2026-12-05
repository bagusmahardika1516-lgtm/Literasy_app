// Merender komposisi musik latar (tracks.js) menjadi satu AudioBuffer yang bisa diputar berulang (loop),
// dan membuat bunyi klik lembut. Semua suara disintesis — tanpa file audio pihak ketiga (ADR-026, ADR-027).
// Tanpa desis piringan hitam/derau latar: tidak ada bunyi yang menyerupai hujan atau suara lingkungan.
//
// Kinerja HP: tiap birama dirender di OfflineAudioContext kecil tersendiri (sedikit node per konteks,
// berjalan paralel), lalu digabung (overlap-add). Ekor nada birama terakhir dililitkan ke awal
// sehingga sambungan loop mulus. Semua efek bersifat linier, jadi hasilnya sama dengan render sekaligus.
import { midiToHz, rng } from './composition.js';

export const MUSIC_SAMPLE_RATE = 22050; // cukup untuk musik latar yang lembut; hemat memori HP
const TAIL = 1.6; // detik ekor nada yang melewati batas birama

// Volume dasar tiap instrumen + filter (bisa ditimpa per lagu lewat track.mix)
const BUSES = {
  keys: [0.11, 'lowpass', 1700],
  bass: [0.32, 'lowpass', 420],
  bell: [0.06, 'lowpass', 2600],
  kick: [0.5],
  snare: [0.13, 'bandpass', 1800],
  hat: [0.05, 'highpass', 7000],
  piano: [0.16, 'lowpass', 3000],
  pad: [0.05, 'lowpass', 1400],
  pluck: [0.07, 'lowpass', 2400],
};

/**
 * Bunyi klik lembut (±30 ms) seperti klik mouse: nada pendek + sedikit desis, meluruh cepat.
 * @param {number} sampleRate
 * @returns {Float32Array} sampel mono, puncak 1
 */
export function clickSamples(sampleRate) {
  const n = Math.round(sampleRate * 0.03);
  const out = new Float32Array(n);
  const rand = rng(7);
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / sampleRate;
    const tone = Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t / 0.005);
    const tick = (rand() * 2 - 1) * Math.exp(-t / 0.0015) * 0.35;
    out[i] = tone + tick;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  // Ujung dibuat nol agar tidak ada letupan
  for (let i = 0; i < n; i += 1) {
    out[i] = (out[i] / peak) * Math.min(1, (n - i) / (n * 0.3));
  }
  return out;
}

/** Amplop: naik cepat, meluruh ke `sustain`, lalu lepas di `end`. */
function envelope(gain, t, attack, peak, sustain, end, decay = 0.25, release = 0.06) {
  const g = gain.gain;
  g.setValueAtTime(0.0001, t);
  g.linearRampToValueAtTime(peak, t + attack);
  g.setTargetAtTime(sustain, t + attack, decay);
  g.setTargetAtTime(0.0001, end, release);
}

/** Nada bernada (keys, bass, bell, piano, pad, pluck). */
function tone(ctx, e, out, osc) {
  const f = midiToHz(e.midi);
  const end = e.t + e.dur;
  const env = ctx.createGain();
  env.connect(out);
  switch (e.inst) {
    case 'keys':
      envelope(env, e.t, 0.012, e.vel, e.vel * 0.35, end);
      osc('sine', f, e.t, end, env, 1);
      osc('sine', f * 2, e.t, end, env, 0.18);
      osc('triangle', f * 1.004, e.t, end, env, 0.12); // sedikit "detune" khas lo-fi
      break;
    case 'bass':
      envelope(env, e.t, 0.015, e.vel, e.vel * 0.6, end);
      osc('sine', f, e.t, end, env, 1);
      osc('triangle', f, e.t, end, env, 0.25);
      break;
    case 'piano': {
      // Piano: serangan cepat lalu meluruh alami (nada rendah lebih lama), harmonik makin pelan
      const decay = 0.35 + Math.max(0, (84 - e.midi) / 48) * 0.9;
      envelope(env, e.t, 0.005, e.vel, 0.0001, end, decay, 0.12);
      osc('sine', f, e.t, end, env, 1);
      osc('sine', f * 2, e.t, end, env, 0.32);
      osc('sine', f * 3, e.t, end, env, 0.1);
      osc('sine', f * 4.01, e.t, end, env, 0.04);
      break;
    }
    case 'pad':
      // Pad: masuk & keluar perlahan, dua gelombang segitiga sedikit berbeda nada (lebar, hangat)
      envelope(env, e.t, 0.6, e.vel, e.vel * 0.85, end, 0.5, 0.22);
      osc('triangle', f * 0.997, e.t, end, env, 0.8);
      osc('triangle', f * 1.003, e.t, end, env, 0.8);
      break;
    case 'pluck':
      envelope(env, e.t, 0.003, e.vel, 0.0001, end, 0.12, 0.05);
      osc('triangle', f, e.t, end, env, 1);
      osc('sine', f * 2, e.t, end, env, 0.2);
      break;
    default: // bell
      envelope(env, e.t, 0.006, e.vel, e.vel * 0.15, end);
      osc('sine', f, e.t, end, env, 1);
      osc('sine', f * 3, e.t, end, env, 0.08);
  }
}

/**
 * Render satu birama (waktu peristiwa relatif terhadap awal birama).
 * @param {typeof OfflineAudioContext} OfflineCtx
 * @param {import('./composition.js').NoteEvent[]} events
 * @param {Float32Array} noise
 * @param {import('./tracks.js').Track} track
 * @param {number} barSeconds
 */
function renderBar(OfflineCtx, events, noise, track, barSeconds) {
  const sr = MUSIC_SAMPLE_RATE;
  const ctx = new OfflineCtx(1, Math.ceil((barSeconds + TAIL) * sr), sr);
  const warm = ctx.createBiquadFilter(); // akhir rantai: hangat (low-pass)
  warm.type = 'lowpass';
  warm.frequency.value = track.warm;
  warm.Q.value = 0.5;
  warm.connect(ctx.destination);

  const used = new Set(events.map((e) => e.inst));
  const buses = {};
  for (const inst of used) {
    const [gain, filterType, freq] = BUSES[inst];
    const g = ctx.createGain();
    g.gain.value = track.mix[inst] ?? gain;
    if (filterType) {
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      g.connect(f).connect(warm);
    } else {
      g.connect(warm);
    }
    buses[inst] = g;
  }
  const hit = ctx.createBuffer(1, noise.length, sr);
  hit.getChannelData(0).set(noise);

  const osc = (type, freq, t, end, out, level) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = level;
    o.connect(g).connect(out);
    o.start(t);
    o.stop(end + 1.0); // setelah amplop benar-benar senyap (tanpa letupan)
  };

  for (const e of events) {
    if (e.inst === 'kick') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(110, e.t);
      o.frequency.exponentialRampToValueAtTime(42, e.t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(e.vel, e.t);
      g.gain.exponentialRampToValueAtTime(0.001, e.t + e.dur);
      o.connect(g).connect(buses.kick);
      o.start(e.t);
      o.stop(e.t + e.dur + 0.02);
    } else if (e.inst === 'snare' || e.inst === 'hat') {
      const s = ctx.createBufferSource();
      s.buffer = hit;
      const g = ctx.createGain();
      g.gain.setValueAtTime(e.vel, e.t);
      g.gain.exponentialRampToValueAtTime(0.001, e.t + e.dur);
      s.connect(g).connect(buses[e.inst]);
      s.start(e.t);
      s.stop(e.t + e.dur + 0.02);
    } else {
      tone(ctx, e, buses[e.inst], osc);
    }
  }
  return ctx.startRendering();
}

/**
 * Kelompokkan peristiwa per birama (waktu relatif terhadap awal biramanya).
 * @param {import('./tracks.js').Track} track
 */
export function splitBars(track) {
  const bar = (60 / track.bpm) * track.beatsPerBar;
  const perBar = Array.from({ length: track.bars }, () => []);
  for (const e of track.events()) {
    const b = Math.min(track.bars - 1, Math.floor((e.t + 1e-9) / bar));
    perBar[b].push({ ...e, t: e.t - b * bar });
  }
  return { bar, perBar };
}

/**
 * @param {typeof OfflineAudioContext} OfflineCtx
 * @param {import('./tracks.js').Track} track
 * @returns {Promise<AudioBuffer>}
 */
export async function renderTrack(OfflineCtx, track) {
  const sr = MUSIC_SAMPLE_RATE;
  const length = Math.round(track.loopSeconds * sr);
  const rand = rng(11);
  const noise = new Float32Array(Math.round(sr * 0.3)).map(() => rand() * 2 - 1);

  const { bar, perBar } = splitBars(track);
  const parts = await Promise.all(perBar.map((ev) => renderBar(OfflineCtx, ev, noise, track, bar)));

  const out = new Float32Array(length);
  parts.forEach((buf, b) => {
    const d = buf.getChannelData(0);
    const offset = Math.round(b * bar * sr);
    for (let i = 0; i < d.length; i += 1) out[(offset + i) % length] += d[i]; // ekor terakhir → awal (loop mulus)
  });
  normalize(out, 0.9 * (track.level ?? 1)); // level: menyamakan kerasnya antarlagu

  const result = new OfflineCtx(1, length, sr).createBuffer(1, length, sr);
  result.getChannelData(0).set(out);
  return result;
}

/** Skala puncak sinyal ke `target` (di tempat). @param {Float32Array} d @param {number} target */
export function normalize(d, target) {
  let peak = 0;
  for (let i = 0; i < d.length; i += 1) peak = Math.max(peak, Math.abs(d[i]));
  if (peak === 0) return d;
  const k = target / peak;
  for (let i = 0; i < d.length; i += 1) d[i] *= k;
  return d;
}
