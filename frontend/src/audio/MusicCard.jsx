// Kartu musik di beranda: satu-satunya tempat musik pertama kali dinyalakan ("Putar Musik"), ADR-026.
// Musik tidak pernah berbunyi sendiri; siswa yang memilih.
import Button from '../ui/Button.jsx';
import styles from './Audio.module.css';
import AudioButton, { NoteIcon } from './AudioButton.jsx';
import { useAudio } from './AudioProvider.jsx';

export default function MusicCard() {
  const audio = useAudio();
  if (!audio || !audio.supported) return null;
  const { settings, status, setMusic } = audio;
  const on = settings.musicOn;
  return (
    <section className={styles.card} aria-label="Musik belajar">
      <span className={styles.cardIcon} aria-hidden="true">
        <NoteIcon size={22} />
      </span>
      <span className={styles.cardText}>
        <strong>Musik lo-fi</strong>
        <span className={styles.hint}>
          {status === 'loading'
            ? 'Menyiapkan musik…'
            : status === 'error'
              ? 'Musik gagal diputar. Coba lagi.'
              : on
                ? 'Sedang diputar pelan.'
                : 'Musik santai untuk menemani belajar.'}
        </span>
      </span>
      <span className={styles.cardActions}>
        <Button onClick={() => setMusic(!on)} aria-pressed={on}>
          {on ? 'Hentikan' : 'Putar Musik'}
        </Button>
        <AudioButton text="Atur suara" />
      </span>
    </section>
  );
}
