// Pemutar: hanya satu lagu yang berbunyi; berganti lagu tidak menumpuk (ADR-027).
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Lagu yang "selesai dirender" dikendalikan dari tes agar balapan (ganti lagu saat render) bisa diuji. */
const pending = vi.hoisted(() => new Map());
vi.mock('./render.js', () => ({
  clickSamples: () => new Float32Array(10),
  renderTrack: (_ctx, track) =>
    new Promise((resolve) => {
      pending.set(track.id, () => resolve({ id: track.id }));
    }),
}));

const sources = [];
class FakeParam {
  value = 0;
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  cancelScheduledValues() {}
  setTargetAtTime() {}
}
class FakeNode {
  gain = new FakeParam();
  connect(n) {
    return n;
  }
}
class FakeSource extends FakeNode {
  stopped = false;
  started = false;
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}
class FakeCtx {
  state = 'running';
  currentTime = 0;
  sampleRate = 22050;
  destination = new FakeNode();
  createGain() {
    return new FakeNode();
  }
  createBufferSource() {
    const s = new FakeSource();
    sources.push(s);
    return s;
  }
  createBuffer() {
    return { getChannelData: () => new Float32Array(10) };
  }
  resume() {
    return Promise.resolve();
  }
  suspend() {
    return Promise.resolve();
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const playing = () => sources.filter((s) => s.started && !s.stopped && s.buffer);

describe('pemutar musik', () => {
  let player;
  beforeEach(async () => {
    vi.resetModules();
    pending.clear();
    sources.length = 0;
    window.AudioContext = FakeCtx;
    window.OfflineAudioContext = FakeCtx;
    player = await import('./player.js');
  });

  it('ganti lagu: lagu lama berhenti, hanya satu yang berbunyi', async () => {
    const a = player.startMusic(0.2, 'lofi');
    pending.get('lofi')();
    await a;
    expect(player.playingTrack()).toBe('lofi');
    expect(playing()).toHaveLength(1);

    const b = player.startMusic(0.2, 'piano');
    pending.get('piano')();
    await b;
    expect(player.playingTrack()).toBe('piano');
    expect(playing()).toHaveLength(1);
    expect(playing()[0].buffer.id).toBe('piano');
  });

  it('memilih lagu yang sama tidak membuat sumber baru', async () => {
    const a = player.startMusic(0.2, 'chill');
    pending.get('chill')();
    await a;
    await player.startMusic(0.5, 'chill');
    expect(sources.filter((s) => s.buffer)).toHaveLength(1);
  });

  it('lagu diganti selama masih disiapkan → hanya lagu terakhir yang diputar', async () => {
    const a = player.startMusic(0.2, 'lofi');
    const b = player.startMusic(0.2, 'piano');
    pending.get('lofi')();
    pending.get('piano')();
    await Promise.all([a, b]);
    await flush();
    expect(playing().map((s) => s.buffer.id)).toEqual(['piano']);
  });

  it('dihentikan selama disiapkan → tidak berbunyi sama sekali', async () => {
    const a = player.startMusic(0.2, 'lofi');
    player.stopMusic();
    pending.get('lofi')();
    await a;
    expect(playing()).toHaveLength(0);
    expect(player.playingTrack()).toBeNull();
  });

  it('stop menghentikan lagu yang sedang berbunyi', async () => {
    const a = player.startMusic(0.2, 'lofi');
    pending.get('lofi')();
    await a;
    player.stopMusic();
    expect(playing()).toHaveLength(0);
  });
});
