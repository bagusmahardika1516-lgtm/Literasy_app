// Kartu musik di beranda (ADR-026, ADR-027): menampilkan musik yang dipilih, tombol Putar/Hentikan, dan
// "Pilih musik" (panel). Musik tidak pernah berbunyi sendiri; siswa yang memilih.
import Button from '../ui/Button.jsx';
import styles from './Audio.module.css';
import AudioButton, { NoteIcon } from './AudioButton.jsx';
import { useAudio } from './AudioProvider.jsx';
import { getTrack } from './tracks.js';

export default function MusicCard() {
  const audio = useAudio();
  if (!audio || !audio.supported) return null;
  const { settings, status, setMusic } = audio;
  const on = settings.musicOn;
  const title = getTrack(settings.track).title;
  return (
    <section className={styles.card} aria-label="Musik belajar">
      <span className={styles.cardIcon} aria-hidden="true">
        <NoteIcon size={22} />
      </span>
      <span className={styles.cardText}>
        <strong>Musik belajar: {title}</strong>
        <span className={styles.hint}>
          {status === 'loading'
            ? 'Menyiapkan musik…'
            : status === 'error'
              ? 'Musik gagal diputar. Coba lagi.'
              : on
                ? 'Sedang diputar pelan. Ganti lewat "Pilih musik".'
                : 'Tekan Putar Musik bila ingin ditemani musik.'}
        </span>
      </span>
      <span className={styles.cardActions}>
        <Button onClick={() => setMusic(!on)} aria-pressed={on}>
          {on ? 'Hentikan' : 'Putar Musik'}
        </Button>
        <AudioButton text="Pilih musik" />
      </span>
    </section>
  );
}
