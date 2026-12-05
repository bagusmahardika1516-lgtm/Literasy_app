// Merender komposisi lo-fi (composition.js) menjadi satu AudioBuffer yang bisa diputar berulang (loop),
// dan membuat bunyi klik lembut. Semua suara disintesis — tanpa file audio pihak ketiga (ADR-026).
//
// Kinerja HP: tiap birama dirender di OfflineAudioContext kecil tersendiri (sedikit node per konteks,
// berjalan paralel), lalu digabung (overlap-add). Ekor nada birama terakhir dililitkan ke awal
// sehingga sambungan loop mulus. Semua efek bersifat linier, jadi hasilnya sama dengan render sekaligus.
import { BEAT, BEATS_PER_BAR, BARS, composition, LOOP_SECONDS, midiToHz, rng } from './composition.js';

export const MUSIC_SAMPLE_RATE = 22050; // cukup untuk lo-fi yang memang "redup"; hemat memori HP
const BAR = BEAT * BEATS_PER_BAR;
const TAIL = 1.2; // detik ekor nada yang melewati batas birama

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

/** Amplop: naik cepat, meluruh, lalu lepas. */
function envelope(gain, t, attack, peak, sustain, end) {
  const g = gain.gain;
  g.setValueAtTime(0.0001, t);
  g.linearRampToValueAtTime(peak, t + attack);
  g.setTargetAtTime(sustain, t + attack, 0.25);
  g.setTargetAtTime(0.0001, end, 0.06);
}

/**
 * Render satu birama (waktu peristiwa relatif terhadap awal birama).
 * @param {typeof OfflineAudioContext} OfflineCtx
 * @param {import('./composition.js').NoteEvent[]} events
 * @param {Float32Array} noise
 */
function renderBar(OfflineCtx, events, noise) {
  const sr = MUSIC_SAMPLE_RATE;
  const ctx = new OfflineCtx(1, Math.ceil((BAR + TAIL) * sr), sr);
  const warm = ctx.createBiquadFilter(); // akhir rantai: hangat (low-pass)
  warm.type = 'lowpass';
  warm.frequency.value = 3200;
  warm.Q.value = 0.5;
  warm.connect(ctx.destination);

  const bus = (gain, filterType, freq) => {
    const g = ctx.createGain();
    g.gain.value = gain;
    if (!filterType) {
      g.connect(warm);
      return g;
    }
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    g.connect(f).connect(warm);
    return g;
  };
  const buses = {
    keys: bus(0.11, 'lowpass', 1700),
    bass: bus(0.32, 'lowpass', 420),
    bell: bus(0.06, 'lowpass', 2600),
    kick: bus(0.5),
    snare: bus(0.13, 'bandpass', 1800),
    hat: bus(0.05, 'highpass', 7000),
  };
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
    o.stop(end + 0.4);
  };

  for (const e of events) {
    const end = e.t + e.dur;
    if (e.inst === 'keys' || e.inst === 'bass' || e.inst === 'bell') {
      const f = midiToHz(e.midi);
      const env = ctx.createGain();
      env.connect(buses[e.inst]);
      if (e.inst === 'keys') {
        envelope(env, e.t, 0.012, e.vel, e.vel * 0.35, end);
        osc('sine', f, e.t, end, env, 1);
        osc('sine', f * 2, e.t, end, env, 0.18);
        osc('triangle', f * 1.004, e.t, end, env, 0.12); // sedikit "detune" khas lo-fi
      } else if (e.inst === 'bass') {
        envelope(env, e.t, 0.015, e.vel, e.vel * 0.6, end);
        osc('sine', f, e.t, end, env, 1);
        osc('triangle', f, e.t, end, env, 0.25);
      } else {
        envelope(env, e.t, 0.006, e.vel, e.vel * 0.15, end);
        osc('sine', f, e.t, end, env, 1);
        osc('sine', f * 3, e.t, end, env, 0.08);
      }
    } else if (e.inst === 'kick') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(110, e.t);
      o.frequency.exponentialRampToValueAtTime(42, e.t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(e.vel, e.t);
      g.gain.exponentialRampToValueAtTime(0.001, e.t + e.dur);
      o.connect(g).connect(buses.kick);
      o.start(e.t);
      o.stop(e.t + e.dur + 0.02);
    } else {
      const s = ctx.createBufferSource();
      s.buffer = hit;
      const g = ctx.createGain();
      g.gain.setValueAtTime(e.vel, e.t);
      g.gain.exponentialRampToValueAtTime(0.001, e.t + e.dur);
      s.connect(g).connect(buses[e.inst]);
      s.start(e.t);
      s.stop(e.t + e.dur + 0.02);
    }
  }
  return ctx.startRendering();
}

/**
 * Desis & letupan piringan hitam yang sangat pelan, langsung ditulis ke `out` (low-pass satu kutub).
 * @param {Float32Array} out
 */
export function addVinyl(out, sampleRate, level = 0.012) {
  const rand = rng(99);
  const a = Math.exp((-2 * Math.PI * 2400) / sampleRate);
  let y = 0;
  for (let i = 0; i < out.length; i += 1) {
    let x = rand() * 2 - 1;
    if (rand() < 0.00025) x *= 6; // letupan yang jarang
    y = (1 - a) * x + a * y;
    out[i] += y * level * 3;
  }
  return out;
}

/**
 * @param {typeof OfflineAudioContext} OfflineCtx
 * @returns {Promise<AudioBuffer>}
 */
export async function renderLofi(OfflineCtx) {
  const sr = MUSIC_SAMPLE_RATE;
  const length = Math.round(LOOP_SECONDS * sr);
  const rand = rng(11);
  const noise = new Float32Array(Math.round(sr * 0.3)).map(() => rand() * 2 - 1);

  const perBar = Array.from({ length: BARS }, () => []);
  for (const e of composition()) {
    const b = Math.min(BARS - 1, Math.floor((e.t + 1e-9) / BAR));
    perBar[b].push({ ...e, t: e.t - b * BAR });
  }
  const parts = await Promise.all(perBar.map((ev) => renderBar(OfflineCtx, ev, noise)));

  const out = new Float32Array(length);
  parts.forEach((buf, b) => {
    const d = buf.getChannelData(0);
    const offset = Math.round(b * BAR * sr);
    for (let i = 0; i < d.length; i += 1) out[(offset + i) % length] += d[i]; // ekor terakhir → awal (loop mulus)
  });
  addVinyl(out, sr);
  normalize(out, 0.9);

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
