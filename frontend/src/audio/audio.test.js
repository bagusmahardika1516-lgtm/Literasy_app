import { beforeEach, describe, expect, it } from 'vitest';
import { BEAT, composition, LOOP_SECONDS, midiToHz, PROGRESSION, rng } from './composition.js';
import { clickSamples, normalize, splitBars } from './render.js';
import { _reload, clampVolume, DEFAULT_VOLUME, getSettings, setSettings, subscribe } from './settings.js';
import { DEFAULT_TRACK, getTrack, isTrackId, TRACKS } from './tracks.js';

describe('pengaturan suara', () => {
  beforeEach(() => {
    localStorage.clear();
    _reload();
  });

  it('bawaan: musik mati, volume 20%, klik mati, lagu Soft Lo-fi', () => {
    expect(getSettings()).toEqual({ musicOn: false, musicVolume: 0.2, clickOn: false, track: 'lofi' });
    expect(DEFAULT_VOLUME).toBe(0.2);
  });

  it('volume, klik & pilihan lagu disimpan, musik tidak (tidak pernah menyala sendiri saat dibuka lagi)', () => {
    setSettings({ musicOn: true, musicVolume: 0.55, clickOn: true, track: 'piano' });
    _reload();
    expect(getSettings()).toEqual({ musicOn: false, musicVolume: 0.55, clickOn: true, track: 'piano' });
  });

  it('pilihan lagu yang tidak dikenal diabaikan', () => {
    setSettings({ track: 'hujan' });
    expect(getSettings().track).toBe('lofi');
    localStorage.setItem('literasy.audio', JSON.stringify({ track: 'rain' }));
    _reload();
    expect(getSettings().track).toBe(DEFAULT_TRACK);
  });

  it('volume dibatasi 0–1 dan data rusak diabaikan', () => {
    expect(clampVolume(3)).toBe(1);
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume('x')).toBe(DEFAULT_VOLUME);
    localStorage.setItem('literasy.audio', '{rusak');
    _reload();
    expect(getSettings().musicVolume).toBe(DEFAULT_VOLUME);
  });

  it('memberi tahu pendengar hanya bila ada perubahan', () => {
    let calls = 0;
    const off = subscribe(() => (calls += 1));
    setSettings({ clickOn: true });
    setSettings({ clickOn: true });
    off();
    setSettings({ clickOn: false });
    expect(calls).toBe(1);
  });
});

describe('komposisi lo-fi orisinal', () => {
  const ev = composition();

  it('16 birama ≈ 55 detik pada 70 BPM', () => {
    expect(PROGRESSION).toHaveLength(16);
    expect(LOOP_SECONDS).toBeCloseTo(16 * 4 * BEAT, 6);
    expect(LOOP_SECONDS).toBeGreaterThan(50);
  });

  it('semua nada selesai sebelum putaran berakhir (loop mulus)', () => {
    for (const e of ev) {
      expect(e.t).toBeGreaterThanOrEqual(0);
      expect(e.t + e.dur).toBeLessThan(LOOP_SECONDS);
      expect(e.vel).toBeGreaterThan(0);
      expect(e.vel).toBeLessThanOrEqual(1);
    }
  });

  it('deterministik (render selalu sama) dan berisi semua instrumen', () => {
    expect(composition()).toEqual(ev);
    expect(new Set(ev.map((e) => e.inst))).toEqual(new Set(['keys', 'bass', 'bell', 'kick', 'snare', 'hat']));
  });

  it('nada berada di rentang yang lembut (bas ≥ 60 Hz, melodi ≤ 700 Hz)', () => {
    const hz = (inst) => ev.filter((e) => e.inst === inst).map((e) => midiToHz(e.midi));
    expect(Math.min(...hz('bass'))).toBeGreaterThan(60);
    expect(Math.max(...hz('bell'))).toBeLessThan(700);
    expect(midiToHz(69)).toBe(440);
  });

  it('rng berbenih berulang sama', () => {
    const a = rng(5);
    const b = rng(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('bunyi klik', () => {
  it('pendek (≤ 40 ms), puncak ≤ 1, ujung nyaris nol (tanpa letupan)', () => {
    const s = clickSamples(48000);
    expect(s.length / 48000).toBeLessThanOrEqual(0.04);
    expect(Math.max(...s.map(Math.abs))).toBeLessThanOrEqual(1.0001);
    expect(Math.abs(s[s.length - 1])).toBeLessThan(0.01);
  });

  it('normalize menskalakan puncak', () => {
    const d = new Float32Array([0.1, -0.5, 0.25]);
    normalize(d, 0.9);
    expect(Math.max(...d.map(Math.abs))).toBeCloseTo(0.9, 5);
  });
});

describe('tiga pilihan musik (ADR-027)', () => {
  it('Soft Lo-fi, Calm Piano, Chill Instrumental', () => {
    expect(TRACKS.map((t) => t.title)).toEqual(['Soft Lo-fi', 'Calm Piano', 'Chill Instrumental']);
    expect(isTrackId('piano')).toBe(true);
    expect(isTrackId('none')).toBe(false);
    expect(getTrack('tidak-ada').id).toBe('lofi');
  });

  it.each(TRACKS.map((t) => [t.title, t]))('%s: loop mulus, deterministik, nada lembut', (_, t) => {
    const ev = t.events();
    expect(t.events()).toEqual(ev);
    expect(t.loopSeconds).toBeCloseTo(t.bars * t.beatsPerBar * (60 / t.bpm), 6);
    expect(t.loopSeconds).toBeGreaterThan(40);
    for (const e of ev) {
      expect(e.t).toBeGreaterThanOrEqual(0);
      expect(e.t + e.dur).toBeLessThan(t.loopSeconds);
      expect(e.vel).toBeGreaterThan(0);
      expect(e.vel).toBeLessThanOrEqual(1);
      if (e.midi !== undefined) {
        expect(midiToHz(e.midi)).toBeGreaterThan(60);
        expect(midiToHz(e.midi)).toBeLessThan(1400);
      }
    }
    const { perBar } = splitBars(t);
    expect(perBar.flat()).toHaveLength(ev.length);
  });

  it('karakter berbeda: piano tanpa drum; chill punya pad & petikan', () => {
    const inst = (id) =>
      new Set(
        getTrack(id)
          .events()
          .map((e) => e.inst),
      );
    expect([...inst('piano')]).toEqual(['piano']);
    expect(inst('chill')).toEqual(new Set(['pad', 'bass', 'pluck', 'kick', 'snare', 'hat', 'bell']));
    expect(inst('lofi').has('piano')).toBe(false);
  });
});
