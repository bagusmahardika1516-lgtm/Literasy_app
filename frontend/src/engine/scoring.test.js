import { describe, expect, it } from 'vitest';
import data from '@content/problems.json';
import sequence from '@content/sequence.json';
import { itemCredit, round2dp, scoreSection } from './scoring.js';

const BY_ID = Object.fromEntries(data.problems.map((p) => [p.id, p]));
const SECTION = Object.fromEntries(sequence.sections.map((s) => [s.id, s]));
const ok = { correct: true, mistake: false };
const fixed = { correct: true, mistake: true };
const wrong = { correct: false, mistake: true };
const all = (section, o) => Object.fromEntries(section.items.map((id) => [id, o]));

describe('itemCredit', () => {
  it('benar di percobaan pertama → nilai penuh', () => {
    for (const s of ['guided', 'independent', 'literacy']) expect(itemCredit(ok, s)).toBe(1);
  });

  it('terbimbing & kehidupan nyata: salah lalu benar → ½, berapa pun kesalahannya', () => {
    expect(itemCredit(fixed, 'guided')).toBe(0.5);
    expect(itemCredit({ ...fixed, wrongCount: 7 }, 'guided')).toBe(0.5);
    expect(itemCredit(fixed, 'literacy')).toBe(0.5);
  });

  it('tidak berhasil benar → 0 (tidak pernah nilai penuh)', () => {
    expect(itemCredit(wrong, 'guided')).toBe(0);
    expect(itemCredit(undefined, 'guided')).toBe(0);
  });

  it('mandiri: salah → 0, tanpa nilai revisi', () => {
    expect(itemCredit(wrong, 'independent')).toBe(0);
    expect(itemCredit(fixed, 'independent')).toBe(0);
  });
});

describe('scoreSection', () => {
  it('6 soal benar semua = tepat 100 (bukan 6 × 16,67 = 100,02)', () => {
    const r = scoreSection(SECTION.guided, all(SECTION.guided, ok), BY_ID);
    expect(r.score).toBe(100);
    expect(r.maxScore).toBe(100);
    expect(r.details).toMatchObject({ scoring: 2, full: 6, half: 0, zero: 0 });
  });

  it('terbimbing: 5 benar langsung + 1 benar setelah salah = 91,67', () => {
    const o = all(SECTION.guided, ok);
    o.P06 = fixed;
    const r = scoreSection(SECTION.guided, o, BY_ID);
    expect(r.score).toBe(91.67); // (5 + 0,5) / 6 × 100 = 91,666…
    expect(r.details.items.P06).toMatchObject({ topic: 'juring', credit: 0.5, first_try: false, correct: true });
  });

  it('mandiri: setiap soal 100/n; salah = 0', () => {
    const s = SECTION.independent;
    const o = all(s, ok);
    o[s.items[0]] = wrong;
    const r = scoreSection(s, o, BY_ID);
    expect(r.score).toBe(round2dp((100 * (s.items.length - 1)) / s.items.length));
    expect(r.details.zero).toBe(1);
  });

  it('kehidupan nyata: semua benar setelah diperbaiki = 50', () => {
    expect(scoreSection(SECTION.literacy, all(SECTION.literacy, fixed), BY_ID).score).toBe(50);
  });

  it('soal tanpa hasil dihitung 0; materi tersimpan per soal', () => {
    const r = scoreSection(SECTION.guided, {}, BY_ID);
    expect(r.score).toBe(0);
    expect(r.details.items.P01.topic).toBe('busur');
  });

  it('detail tetap kecil (batas server 4000 byte)', () => {
    const r = scoreSection(SECTION.literacy, all(SECTION.literacy, { ...fixed, hints: 3 }), BY_ID);
    expect(JSON.stringify(r.details).length).toBeLessThan(4000);
  });
});
