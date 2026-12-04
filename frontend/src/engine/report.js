// Paragraf refleksi hasil akhir belajar (ADR-025). JS murni — tanpa React/DOM (agents.md §3).
// Satu paragraf utuh: hasil (nilai aktual) → kesimpulan → evaluasi → motivasi (selalu kalimat terakhir).
// Teks dari content/summary.json; isi dipilih berdasarkan nilai sebenarnya dari GET /api/progress/summary.

/**
 * @typedef {{ score: number, max_score: number, full?: number, half?: number, zero?: number }} Part
 * @typedef {{ section_id: string, title: string, support: string, done: boolean, score: number,
 *   max_score: number, topics: Record<string, Part> }} Activity
 * @typedef {{ complete: boolean, missing: string[], activities: Activity[], topics: Record<string, Part>,
 *   total: Part, tests: { pre: Part | null, post: Part | null } }} Summary
 */

/** Format angka gaya Indonesia, maks. 2 angka di belakang koma. */
const num = (x) => Number(x).toLocaleString('id-ID', { maximumFractionDigits: 2 });

/** Persentase capaian (0–100) atau null bila nilai maksimum 0. */
export const percent = (part) => (part && part.max_score > 0 ? (100 * part.score) / part.max_score : null);

/** @returns {'high'|'mid'|'low'} */
export function level(pct) {
  if (pct >= 80) return 'high';
  if (pct >= 60) return 'mid';
  return 'low';
}

const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

function testSentence(tests, P) {
  const { pre, post } = tests ?? {};
  if (!pre || !post) return null;
  const vars = { post: num(post.score), max: num(post.max_score), pre: num(pre.score) };
  if (post.score > pre.score) return fill(P.testUp, vars);
  if (post.score === pre.score) return fill(P.testSame, vars);
  return fill(P.testDown, vars);
}

/**
 * Susun paragraf refleksi dari rekap nilai.
 * @param {Summary} s
 * @param {object} T content/summary.json
 * @returns {string}
 */
export function buildReflection(s, T) {
  const P = T.paragraph;
  const pb = percent(s.topics.busur) ?? 0;
  const pj = percent(s.topics.juring) ?? 0;
  const pt = percent(s.total) ?? 0;
  const strongTopic = pb >= pj ? 'busur' : 'juring';
  const weakTopic = strongTopic === 'busur' ? 'juring' : 'busur';

  // 1) Hasil belajar berdasarkan nilai aktual
  const sentences = [
    fill(P.result, {
      total: num(s.total.score),
      totalMax: num(s.total.max_score),
      totalPct: num(pt),
      busur: num(s.topics.busur.score),
      busurMax: num(s.topics.busur.max_score),
      juring: num(s.topics.juring.score),
      juringMax: num(s.topics.juring.max_score),
    }),
  ];
  const test = testSentence(s.tests, P);
  if (test) sentences.push(test);

  // 2) Kesimpulan pemahaman busur & juring
  const lb = level(pb);
  const lj = level(pj);
  if (lb === lj) {
    sentences.push(P.conclusion[{ high: 'bothHigh', mid: 'bothMid', low: 'bothLow' }[lb]]);
  } else {
    sentences.push(fill(P.conclusion.split, { strong: T.topicName[strongTopic], weak: T.topicName[weakTopic] }));
  }

  // 3) Evaluasi: yang sudah dikuasai dan yang perlu ditingkatkan
  const done = s.activities.filter((a) => a.done && a.max_score > 0);
  const ranked = [...done].sort((a, b) => percent(b) - percent(a));
  const half = done.reduce((n, a) => n + (a.half ?? 0), 0);
  const zero = done.reduce((n, a) => n + (a.zero ?? 0), 0);
  // Materi tempat kesalahan itu benar-benar terjadi (rekap per materi dari server)
  const topicOf = (key) => {
    const b = s.topics.busur?.[key] ?? 0;
    const j = s.topics.juring?.[key] ?? 0;
    if (b === j) return b > 0 ? `${T.topicName.busur} dan ${T.topicName.juring}` : T.topicName[weakTopic];
    return T.topicName[b > j ? 'busur' : 'juring'];
  };
  const evaluation = [];
  if (pt >= 100) {
    evaluation.push(P.evaluation.perfect);
  } else {
    const best = ranked[0];
    const weak = ranked[ranked.length - 1];
    const vars = {
      bestFocus: T.activityFocus[best?.support] ?? best?.title ?? '',
      bestPct: num(percent(best) ?? 0),
      weakFocus: T.activityFocus[weak?.support] ?? weak?.title ?? '',
      weakPct: num(percent(weak) ?? 0),
    };
    evaluation.push(fill(best && percent(best) !== percent(weak) ? P.evaluation.spread : P.evaluation.even, vars));
    if (zero > 0) evaluation.push(fill(P.evaluation.missed, { zero, topic: topicOf('zero') }));
    else if (half > 0) evaluation.push(fill(P.evaluation.revised, { half, topic: topicOf('half') }));
  }
  sentences.push(...evaluation);

  // 4) Motivasi — selalu kalimat terakhir
  const improved = Boolean(s.tests?.pre && s.tests?.post && s.tests.post.score > s.tests.pre.score);
  const overall = level(pt);
  const M = P.motivation;
  let motivation;
  if (overall === 'high') motivation = improved ? M.highUp : M.high;
  else if (overall === 'mid') motivation = fill(M.mid, { weakTopic: T.topicName[weakTopic] });
  else motivation = improved ? M.lowUp : M.low;
  sentences.push(motivation);

  return sentences.join(' ');
}
