// Bantuan bertahap setelah jawaban salah (F10; GL03, EL04; agents.md G7): kalimat ramah, umpan balik
// spesifik (miskonsepsi/satuan) bila dikenali, lalu satu petunjuk khusus soal ini — tanpa jawaban akhir.
import practice from '@content/practice.json';
import { fill } from '../../ui/format.js';
import styles from './RetryHint.module.css';

const T = practice.retry;

/**
 * @param {{ guidance: { level: number, max: number, hint: string }, detail?: string | null,
 *   showIntro: boolean }} props showIntro: kalimat pembuka hanya tepat setelah menekan Cek jawaban
 */
export default function RetryHint({ guidance, detail, showIntro }) {
  const intro = T.intro[Math.min(guidance.level, T.intro.length) - 1];
  return (
    <section className={styles.box} aria-label={fill(T.title, guidance)}>
      {showIntro && (
        <p role="status" className={styles.intro}>
          <span aria-hidden="true">↻ </span>
          {intro}
        </p>
      )}
      {showIntro && detail && <p className={styles.detail}>{detail}</p>}
      <p className={styles.hint}>
        <span className={styles.label}>
          <span aria-hidden="true">💡 </span>
          {fill(T.title, guidance)}
        </span>
        {guidance.hint}
      </p>
      {showIntro && <p className={styles.check}>{T.check}</p>}
    </section>
  );
}
