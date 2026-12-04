import { describe, expect, it } from 'vitest';
import T from '@content/summary.json';
import { buildReflection, level, percent } from './report.js';

const part = (score, max, extra = {}) => ({ score, max_score: max, ...extra });

function summary({ busur, juring, acts, pre = 10, post = 14 }) {
  return {
    complete: true,
    missing: [],
    activities: acts,
    topics: { busur: part(busur, 137.5), juring: part(juring, 162.5) },
    total: part(busur + juring, 300),
    tests: { pre: pre === null ? null : part(pre, 24), post: part(post, 24) },
  };
}

const act = (support, score, extra = {}) => ({
  section_id: support,
  title: support,
  support,
  done: true,
  score,
  max_score: 100,
  topics: {},
  ...extra,
});

const withTopicCounts = (s, counts) => ({
  ...s,
  topics: { busur: { ...s.topics.busur, ...counts.busur }, juring: { ...s.topics.juring, ...counts.juring } },
});

const sentences = (p) => p.split(/(?<=[.!])\s+/);
const words = (p) => p.split(/\s+/).length;

describe('level & percent', () => {
  it('ambang 80 / 60', () => {
    expect([level(80), level(79.9), level(60), level(59)]).toEqual(['high', 'mid', 'mid', 'low']);
    expect(percent(part(50, 200))).toBe(25);
    expect(percent(null)).toBeNull();
  });
});

describe('buildReflection', () => {
  it('nilai tinggi & naik: memuat nilai aktual, satu paragraf, motivasi di akhir', () => {
    const p = buildReflection(
      summary({ busur: 130, juring: 150, acts: [act('guided', 100), act('independent', 100), act('literacy', 80, { half: 2 })] }),
      T,
    );
    expect(p).toContain('280 dari 300 poin');
    expect(p).toContain('130 dari 137,5 poin pada materi busur');
    expect(p).toContain('naik dari 10 menjadi 14');
    expect(p).toContain(T.paragraph.conclusion.bothHigh);
    expect(p).toContain('Ada 2 soal yang baru benar setelah kamu memperbaiki jawaban');
    expect(p).not.toMatch(/\n/);
    expect(sentences(p).at(-1)).toBe(T.paragraph.motivation.highUp);
  });

  it('busur kuat, juring lemah → kesimpulan & motivasi menyebut luas juring', () => {
    const p = buildReflection(
      withTopicCounts(
        summary({ busur: 120, juring: 60, acts: [act('guided', 75), act('independent', 50, { zero: 2 }), act('literacy', 55)], post: 9 }),
        { busur: { zero: 0 }, juring: { zero: 2 } },
      ),
      T,
    );
    expect(p).toContain('tentang panjang busur sudah lebih kuat daripada luas juring');
    expect(p).toContain('Ada 2 soal yang belum terjawab dengan tepat, terutama tentang luas juring');
    expect(p).toContain('lebih rendah daripada Uji Awal (10)');
    expect(p).toContain('kemampuan mengerjakan soal secara mandiri');
    // 180/300 = 60% → sedang
    expect(sentences(p).at(-1)).toBe(T.paragraph.motivation.mid.replace('{weakTopic}', 'luas juring'));
  });

  it('nilai sedang: motivasi kontekstual menyebut materi yang lebih lemah', () => {
    const p = buildReflection(
      summary({ busur: 90, juring: 110, acts: [act('guided', 80), act('independent', 60), act('literacy', 60)], pre: 12, post: 12 }),
      T,
    );
    expect(p).toContain(T.paragraph.conclusion.bothMid);
    expect(p).toContain('tetap 12 dari 24');
    expect(sentences(p).at(-1)).toBe(T.paragraph.motivation.mid.replace('{weakTopic}', 'panjang busur'));
  });

  it('sempurna: tetap ada bagian yang bisa ditingkatkan, tanpa kontradiksi', () => {
    const p = buildReflection(
      summary({ busur: 137.5, juring: 162.5, acts: [act('guided', 100), act('independent', 100), act('literacy', 100)] }),
      T,
    );
    expect(p).toContain('300 dari 300 poin (100%)');
    expect(p).toContain('menjelaskan alasan setiap langkah');
    expect(p).not.toMatch(/perlu dikuatkan|belum terjawab/);
  });

  it('tanpa Uji Awal: kalimat uji dilewati, tidak error', () => {
    const p = buildReflection(summary({ busur: 50, juring: 50, acts: [act('guided', 40)], pre: null }), T);
    expect(p).not.toContain('Uji Literasimu');
    expect(sentences(p).at(-1)).toBe(T.paragraph.motivation.low);
    expect(words(p)).toBeGreaterThan(30);
  });
});
