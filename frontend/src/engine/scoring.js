// Penilaian bagian latihan (ADR-025). JS murni — tanpa React/DOM (agents.md §3).
// Padanan rekap di server: backend/app/scoring.py (aturan kredit harus sama).
//
// Setiap bagian latihan bernilai maksimal 100; setiap soal berbobot 100/n (n = banyak soal bagian itu).
//  - guided, literacy : benar tanpa kesalahan → 1; benar setelah salah (berapa kali pun) → ½; tidak benar → 0
//  - independent      : benar → 1; salah → 0 (hanya satu kali menjawab, tanpa revisi)
// Kredit disimpan per soal; nilai dihitung dari jumlah kredit sekaligus (pembulatan hanya sekali di akhir),
// sehingga 6 soal benar = tepat 100, bukan 6 × 16,67 = 100,02.

export const MAX_SECTION_SCORE = 100;
export const TOPICS = /** @type {const} */ (['busur', 'juring']);
/** Versi aturan penilaian yang disimpan di details.scoring (catatan lama tidak memilikinya). */
export const SCORING_VERSION = 2;

/**
 * @typedef {{ correct: boolean, mistake: boolean, hints?: number }} ItemOutcome
 *   correct: akhirnya menjawab benar; mistake: pernah salah (jawaban atau langkah) pada soal ini
 */

/** Dibulatkan 2 angka di belakang koma (hanya untuk disimpan/ditampilkan). */
export const round2dp = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

/**
 * Kredit satu soal: 1, 0.5, atau 0.
 * @param {ItemOutcome} outcome
 * @param {'guided'|'independent'|'literacy'} support
 */
export function itemCredit(outcome, support) {
  if (!outcome?.correct) return 0;
  if (!outcome.mistake) return 1;
  return support === 'independent' ? 0 : 0.5;
}

/**
 * Nilai satu bagian latihan + detail per soal untuk disimpan (section_results.details).
 * Soal yang belum punya hasil dihitung 0.
 * @param {{ support: string, items: string[] }} section
 * @param {Record<string, ItemOutcome>} outcomes per ID soal
 * @param {Record<string, { topic?: string }>} problemsById
 * @returns {{ score: number, maxScore: number, details: object }}
 */
export function scoreSection(section, outcomes, problemsById) {
  const n = section.items.length;
  const items = {};
  let credits = 0;
  let hints = 0;
  for (const id of section.items) {
    const o = outcomes[id];
    const credit = itemCredit(o, section.support);
    credits += credit;
    hints += o?.hints ?? 0;
    items[id] = {
      topic: problemsById[id]?.topic ?? null,
      correct: Boolean(o?.correct),
      first_try: Boolean(o?.correct && !o.mistake), // nama lama dipertahankan untuk data penelitian
      hints: o?.hints ?? 0,
      credit,
    };
  }
  const tally = (c) => Object.values(items).filter((r) => r.credit === c).length;
  return {
    score: n ? round2dp((MAX_SECTION_SCORE * credits) / n) : 0,
    maxScore: MAX_SECTION_SCORE,
    details: {
      scoring: SCORING_VERSION,
      hints,
      full: tally(1),
      half: tally(0.5),
      zero: tally(0),
      items,
    },
  };
}
