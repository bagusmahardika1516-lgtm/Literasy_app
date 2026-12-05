// Validasi konten di sisi JS (npm run content:check). Padanan: backend/scripts/content_check.py
import { describe, expect, it } from 'vitest';
import data from '@content/problems.json';
import sequence from '@content/sequence.json';
import { solve, solveDecision } from './circle.js';

const FORBIDDEN = /radius|keliling busur|luas busur|panjang juring|sudut tengah/i;
const problems = data.problems;

/** Padanan _num_in_text (content_check.py): apakah angka jawaban tertulis di teks? */
function numInText(value, text) {
  const forms = Number.isInteger(value)
    ? [String(value), String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')] // 1250000 → 1.250.000
    : [String(value).replace('.', ',')];
  const esc = (f) => f.replace(/\./g, '\\.');
  return forms.some((f) => new RegExp(`(?<![\\d.,/])${esc(f)}(?![\\d,/]|\\.\\d)`).test(text));
}

describe('content/problems.json', () => {
  it('berisi P01–P18 berurutan', () => {
    expect(problems.map((p) => p.id)).toEqual(
      Array.from({ length: 18 }, (_, i) => `P${String(i + 1).padStart(2, '0')}`),
    );
  });

  it.each(problems.map((p) => [p.id, p]))('%s: kunci jawaban = hasil engine', (_, p) => {
    expect(solve(p)).toBe(p.answer.value);
    if (p.decision) expect(solveDecision(p)).toBe(p.decision.answer);
  });

  it.each(problems.map((p) => [p.id, p]))('%s: aturan konten', (_, p) => {
    expect(p.hints).toHaveLength(3);
    for (const s of p.stem) expect(s.split(/\s+/).length).toBeLessThanOrEqual(20);
    expect([...p.stem, ...p.hints].join(' ')).not.toMatch(FORBIDDEN);
  });

  it.each(problems.filter((p) => p.retryHints).map((p) => [p.id, p]))(
    '%s: bantuan setelah salah (retryHints) — 3 tingkat, istilah baku, tanpa jawaban akhir',
    (_, p) => {
      expect(p.retryHints).toHaveLength(3);
      expect(p.retryHints.join(' ')).not.toMatch(FORBIDDEN);
      if (typeof p.answer.value === 'number') {
        for (const h of p.retryHints) expect(numInText(p.answer.value, h), h).toBe(false);
      }
    },
  );

  it('bagian yang boleh mencoba lagi: setiap soal punya retryHints', () => {
    const byId = Object.fromEntries(problems.map((p) => [p.id, p]));
    for (const s of sequence.sections.filter((x) => x.kind === 'practice' && x.support !== 'independent')) {
      for (const id of s.items) expect(byId[id].retryHints, `${s.id}: ${id}`).toBeDefined();
    }
  });

  it.each(problems.map((p) => [p.id, p]))('%s: punya materi busur/juring untuk rekap', (_, p) => {
    expect(['busur', 'juring']).toContain(p.topic);
  });

  it('aktivitas latihan: soal ada; 6 soal → nomor 1–3 busur, 4–6 juring', () => {
    const byId = Object.fromEntries(problems.map((p) => [p.id, p]));
    for (const s of sequence.sections.filter((x) => x.kind === 'practice')) {
      for (const id of s.items) expect(byId[id], `${s.id}: ${id}`).toBeDefined();
      if (s.items.length === 6) {
        expect(s.items.map((id) => byId[id].topic)).toEqual(['busur', 'busur', 'busur', 'juring', 'juring', 'juring']);
      }
    }
  });

  it('ID bagian unik', () => {
    const ids = sequence.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
