// Latihan soal per bagian (guided / independent / literacy) — content/sequence.json.
// Nilai bagian: engine/scoring.js (ADR-025). Hasil per soal disimpan di tingkat layar ini, sehingga tombol
// Ulangi (↺) atau Kembali tidak menghapus kesalahan yang sudah terjadi, dan jawaban Latihan Mandiri tidak
// bisa direvisi.
import data from '@content/problems.json';
import { useState } from 'react';
import { scoreSection } from '../../engine/scoring.js';
import ScreenHeader from '../../ui/ScreenHeader.jsx';
import ProblemView from './ProblemView.jsx';

const BY_ID = Object.fromEntries(data.problems.map((p) => [p.id, p]));

/** @param {{ section: { id: string, title: string, support: string, items: string[] },
 *   onBack: () => void, onDone: () => void }} props */
export default function PracticeScreen({ section, onBack, onDone }) {
  const [i, setI] = useState(0);
  const [streakNoHint, setStreak] = useState(0); // untuk pemudaran petunjuk (F10)
  const [attemptKey, setAttemptKey] = useState(0);
  // {P01: { correct, mistake, hints, final }} — final: jawaban Latihan Mandiri sudah terkunci
  const [outcomes, setOutcomes] = useState({});
  const problem = BY_ID[section.items[i]];
  const independent = section.support === 'independent';
  const current = outcomes[problem.id];

  function mistake() {
    setOutcomes((o) => ({ ...o, [problem.id]: { ...o[problem.id], mistake: true } }));
  }

  /** @param {{ hintsUsed: number, correct: boolean } | null} res null = soal yang sudah terkunci, cukup lanjut */
  function solved(res) {
    let next = outcomes;
    if (res) {
      setStreak((s) => (res.correct && res.hintsUsed === 0 ? s + 1 : 0));
      const prev = outcomes[problem.id] ?? {};
      next = {
        ...outcomes,
        [problem.id]: {
          correct: Boolean(prev.correct || res.correct),
          mistake: Boolean(prev.mistake || !res.correct),
          hints: Math.max(prev.hints ?? 0, res.hintsUsed),
          final: independent,
        },
      };
      setOutcomes(next);
    }
    if (i < section.items.length - 1) {
      setI(i + 1);
      return;
    }
    onDone(scoreSection(section, next, BY_ID));
  }

  return (
    <main>
      <ScreenHeader
        title={section.title}
        progress={`Soal ${i + 1}/${section.items.length}`}
        fraction={(i + 1) / section.items.length}
        onBack={i === 0 ? onBack : () => setI(i - 1)}
        onRestart={() => setAttemptKey((k) => k + 1)}
      />
      <ProblemView
        key={`${problem.id}-${attemptKey}`}
        problem={problem}
        sectionId={section.id}
        support={section.support}
        streakNoHint={streakNoHint}
        locked={independent && current?.final ? current : null}
        onMistake={mistake}
        onSolved={solved}
      />
    </main>
  );
}
