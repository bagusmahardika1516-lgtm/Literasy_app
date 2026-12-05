// Langkah "Keputusan" soal literasi (interpret): ya/tidak berdasarkan hasil hitungan (F05).
import practice from '@content/practice.json';
import { useState } from 'react';
import Button from '../../ui/Button.jsx';
import card from '../../ui/Card.module.css';
import ChoiceList from '../../ui/ChoiceList.jsx';
import Feedback from '../../ui/Feedback.jsx';

/** @param {{ decision: { question: string, answer: string }, onDone: () => void }} props */
export default function DecisionStep({ decision, onDone }) {
  const [value, setValue] = useState(null);
  const ok = value === decision.answer;
  return (
    <section className={card.card}>
      <p>
        <strong>{practice.decisionLabel}</strong> {decision.question}
      </p>
      <ChoiceList label={decision.question} options={['ya', 'tidak']} value={value} onChange={setValue} />
      {value && (
        <Feedback correct={ok}>
          {ok ? 'Keputusanmu tepat.' : 'Bandingkan lagi hasil hitunganmu dengan angka di soal.'}
        </Feedback>
      )}
      {ok && (
        <Button variant="primary" block onClick={onDone}>
          Lanjut →
        </Button>
      )}
    </section>
  );
}
