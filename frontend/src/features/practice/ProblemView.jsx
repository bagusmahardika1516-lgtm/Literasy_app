// Satu soal latihan. Bantuan menyesuaikan bagian (support):
//  guided      → gambar + Step Solver + petunjuk penuh (memudar)
//  independent → tanpa gambar, jawab langsung, petunjuk ≤ 1, hanya SATU kali menjawab (ADR-025)
//  literacy    → Tandai Info Penting dulu (formulate), lalu jawab + keputusan (interpret)
import practice from '@content/practice.json';
import { useRef, useState } from 'react';
import { recordAttempt } from '../../data/records.js';
import { availableHintLevels, supportsStepSolver } from '../../engine/practice.js';
import SvgSector from '../../scenes/svg/SvgSector.jsx';
import Button from '../../ui/Button.jsx';
import card from '../../ui/Card.module.css';
import ChoiceList from '../../ui/ChoiceList.jsx';
import Feedback from '../../ui/Feedback.jsx';
import SelfExplain from '../reflection/SelfExplain.jsx';
import AnswerPanel from './AnswerPanel.jsx';
import HighlightStem from './HighlightStem.jsx';
import HintBox from './HintBox.jsx';
import StepSolver from './StepSolver.jsx';
import { useTutorFocus } from '../tutor/TutorProvider.jsx';

/**
 * @param {{ problem: object, sectionId: string, support: 'guided'|'independent'|'literacy',
 *   streakNoHint: number, locked?: { correct: boolean } | null, onMistake?: () => void,
 *   onSolved: (s: { hintsUsed: number, correct: boolean, firstTry: boolean } | null) => void }} props
 *   locked: soal Latihan Mandiri yang sudah dijawab → hanya tampil hasilnya, tidak bisa dijawab ulang.
 *   onMistake: dipanggil setiap jawaban/langkah salah (untuk penilaian ½ bobot).
 */
export default function ProblemView({ problem, sectionId, support, streakNoHint, locked, onMistake, onSolved }) {
  const [phase, setPhase] = useState(support === 'literacy' ? 'highlight' : 'answer');
  const [marked, setMarked] = useState([]);
  const [wrong, setWrong] = useState(0);
  const [hintsOpened, setHintsOpened] = useState(0);
  const [decision, setDecision] = useState(null);
  const started = useRef(Date.now());
  // Benar di percobaan pertama = tidak ada jawaban/langkah salah sebelum jawaban akhir benar
  const firstTry = useRef(null);
  const [lastAnswer, setLastAnswer] = useState(null); // untuk konteks asisten AI saja
  const [finalWrong, setFinalWrong] = useState(false); // Latihan Mandiri: jawaban salah terkunci
  const independent = support === 'independent';

  useTutorFocus({ itemId: problem.id, label: problem.stem.join(' '), wrongAttempts: wrong, hintsOpened, lastAnswer });

  const available = availableHintLevels({ support, streakNoHint, wrongOnCurrent: wrong });
  const useSolver = support === 'guided' && supportsStepSolver(problem);
  const solved = phase === 'decision' || phase === 'explain' || phase === 'done';

  function onAttempt(result, answer) {
    recordAttempt({
      problem_id: problem.id,
      section_id: sectionId,
      answer_value: String(answer.value).slice(0, 64),
      answer_unit: answer.unit,
      correct: result.correct,
      misconception_id: result.misconceptionId,
      hints_used: hintsOpened,
      duration_ms: Date.now() - started.current,
    });
    setLastAnswer({
      value: String(answer.value).slice(0, 64),
      unit: answer.unit ? String(answer.unit).slice(0, 8) : undefined,
      correct: result.correct,
      misconception_id: result.misconceptionId ?? null,
    });
    if (!result.correct) {
      setWrong((w) => w + 1);
      if (result.invalid) return; // bukan angka: belum dianggap jawaban
      onMistake?.();
      if (independent) {
        // Tanpa revisi: jawaban salah langsung terkunci, nilai soal ini 0
        firstTry.current = false;
        setFinalWrong(true);
        setPhase('done');
      }
      return;
    }
    if (firstTry.current === null) firstTry.current = wrong === 0;
    if (problem.decision) setPhase('decision');
    else if (problem.selfExplain) setPhase('explain');
    else setPhase('done');
  }

  function toggle(key) {
    setMarked((m) => (m.includes(key) ? m.filter((k) => k !== key) : [...m, key]));
  }

  const decisionOk = decision === problem.decision?.answer;

  if (locked) {
    return (
      <div>
        <div className={`${card.card} ${card.stem}`}>
          <HighlightStem stem={problem.stem} marked={[]} />
        </div>
        <Feedback correct={locked.correct}>
          {practice.independent.locked}{' '}
          {locked.correct ? practice.independent.lockedCorrect : practice.independent.lockedWrong}
        </Feedback>
        <Button variant="primary" block onClick={() => onSolved(null)}>
          {practice.correctNext} →
        </Button>
      </div>
    );
  }

  return (
    <div>
      {support === 'guided' && 'r' in problem.model && (
        <div className={card.visual}>
          <SvgSector
            angle={problem.model.theta}
            radius={problem.model.r}
            highlight="none"
            unit={problem.answer.unit?.replace('2', '')}
          />
        </div>
      )}

      <div className={`${card.card} ${card.stem}`}>
        <HighlightStem stem={problem.stem} marked={marked} onToggle={phase === 'highlight' ? toggle : undefined} />
      </div>

      {phase === 'highlight' ? (
        <Button variant="primary" block onClick={() => setPhase('answer')}>
          Lanjut menjawab →
        </Button>
      ) : (
        <>
          {independent && !solved && <p className={card.muted}>{practice.independent.note}</p>}
          {!solved && (
            <HintBox
              hints={problem.hints}
              available={available}
              opened={hintsOpened}
              onOpen={() => setHintsOpened((n) => n + 1)}
            />
          )}
          {useSolver ? (
            <StepSolver
              problem={problem}
              solved={solved}
              onWrong={() => {
                setWrong((w) => w + 1);
                onMistake?.();
              }}
              onAttempt={onAttempt}
            />
          ) : (
            <AnswerPanel problem={problem} solved={solved} onAttempt={onAttempt} />
          )}
        </>
      )}

      {phase === 'decision' && (
        <section className={card.card}>
          <p>
            <strong>{practice.decisionLabel}</strong> {problem.decision.question}
          </p>
          <ChoiceList
            label={problem.decision.question}
            options={['ya', 'tidak']}
            value={decision}
            onChange={setDecision}
          />
          {decision && (
            <Feedback correct={decisionOk}>
              {decisionOk ? 'Keputusanmu tepat.' : 'Bandingkan lagi hasil hitunganmu dengan angka di soal.'}
            </Feedback>
          )}
          {decisionOk && (
            <Button variant="primary" block onClick={() => setPhase(problem.selfExplain ? 'explain' : 'done')}>
              Lanjut →
            </Button>
          )}
        </section>
      )}

      {phase === 'explain' && <SelfExplain promptId={problem.selfExplain} onDone={() => setPhase('done')} />}

      {finalWrong && <Feedback correct={false}>{practice.independent.wrong}</Feedback>}

      {phase === 'done' && (
        <Button
          variant="primary"
          block
          onClick={() =>
            onSolved({ hintsUsed: hintsOpened, correct: !finalWrong, firstTry: firstTry.current === true })
          }
        >
          {practice.correctNext} →
        </Button>
      )}
    </div>
  );
}
