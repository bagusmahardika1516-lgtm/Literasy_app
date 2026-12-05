// Pemilih musik latar (ADR-027): tiga lagu orisinal + "Tanpa musik". Memilih lagu = langsung memutarnya
// (tekanan siswa sendiri, sesuai kebijakan autoplay); "Tanpa musik" = musik berhenti.
import { useRef } from 'react';
import styles from './Audio.module.css';
import { useAudio } from './AudioProvider.jsx';
import { TRACKS } from './tracks.js';

const NONE = { id: 'none', title: 'Tanpa musik', description: 'Belajar dalam suasana hening.' };
const OPTIONS = [...TRACKS, NONE];

/** @param {{ labelId: string }} props */
export default function TrackPicker({ labelId }) {
  const audio = useAudio();
  const refs = useRef([]);
  if (!audio) return null;
  const { settings, status, supported, chooseTrack } = audio;
  const selected = settings.musicOn ? settings.track : 'none';

  // Panah atas/bawah berpindah pilihan (pola radiogroup ARIA)
  function onKey(e, i) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + OPTIONS.length) % OPTIONS.length;
    refs.current[next]?.focus();
    chooseTrack(OPTIONS[next].id);
  }

  return (
    <div role="radiogroup" aria-labelledby={labelId} className={styles.tracks}>
      {OPTIONS.map((t, i) => {
        const on = selected === t.id;
        const playing = on && t.id !== 'none';
        return (
          <button
            key={t.id}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            disabled={!supported}
            className={`${styles.track} ${on ? styles.trackOn : ''}`}
            onClick={() => chooseTrack(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            <span className={styles.trackMark} aria-hidden="true" />
            <span className={styles.trackText}>
              <span className={styles.trackTitle}>{t.title}</span>
              <span className={styles.hint}>
                {playing ? (status === 'loading' ? 'Menyiapkan musik…' : 'Sedang diputar') : t.description}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
