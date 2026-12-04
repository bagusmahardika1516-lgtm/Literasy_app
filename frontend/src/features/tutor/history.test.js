import { describe, expect, it } from 'vitest';
import { MAX_MESSAGES, MAX_TOTAL_CHARS, threadKey, toPayload } from './history.js';

const u = (content) => ({ role: 'user', content });
const a = (content) => ({ role: 'assistant', content, stage: 'awal' });

describe('toPayload', () => {
  it('hanya role & content yang dikirim', () => {
    expect(toPayload([u('hai'), a('halo'), u('lagi')])).toEqual([
      { role: 'user', content: 'hai' },
      { role: 'assistant', content: 'halo' },
      { role: 'user', content: 'lagi' },
    ]);
  });

  it('maksimal MAX_MESSAGES pesan terbaru, dimulai dari pesan siswa', () => {
    const msgs = Array.from({ length: 30 }, (_, i) => (i % 2 ? a(`a${i}`) : u(`u${i}`)));
    msgs.push(u('terakhir'));
    const out = toPayload(msgs);
    expect(out.length).toBeLessThanOrEqual(MAX_MESSAGES);
    expect(out[0].role).toBe('user');
    expect(out.at(-1).content).toBe('terakhir');
  });

  it('total karakter dalam batas server', () => {
    const msgs = [
      u('x'),
      a('y'.repeat(4000)),
      u('x'),
      a('y'.repeat(4000)),
      u('x'),
      a('y'.repeat(4000)),
      u('x'),
      a('y'.repeat(4000)),
      u('akhir'),
    ];
    const out = toPayload(msgs);
    expect(out.reduce((n, m) => n + m.content.length, 0)).toBeLessThanOrEqual(MAX_TOTAL_CHARS);
    expect(out.at(-1).content).toBe('akhir');
    expect(out[0].role).toBe('user');
  });
});

it('threadKey memisahkan percakapan per soal', () => {
  expect(threadKey('guided', 'P01')).not.toBe(threadKey('guided', 'P02'));
  expect(threadKey('concept', undefined)).toBe('concept:');
});
