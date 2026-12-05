import AudioButton from '../audio/AudioButton.jsx';
import { useAudio } from '../audio/AudioProvider.jsx';
import Button from './Button.jsx';
import styles from './ScreenHeader.module.css';

/**
 * Kepala layar materi: tombol Kembali dan Ulangi selalu ada (agents.md G6, EL04).
 * `fraction` (0–1, opsional) menampilkan bilah kemajuan tipis — mis. posisi soal di halaman uji.
 * @param {{ title: string, onBack: () => void, onRestart?: () => void, progress?: string, fraction?: number }} props
 */
export default function ScreenHeader({ title, onBack, onRestart, progress, fraction }) {
  const hasAudio = Boolean(useAudio());
  return (
    <header className={styles.header}>
      <Button variant="ghost" onClick={onBack} aria-label="Kembali">
        ←
      </Button>
      <div className={styles.center}>
        <h1 className={styles.title}>{title}</h1>
        {progress && <span className={`num ${styles.progress}`}>{progress}</span>}
        {fraction !== undefined && (
          <span className={styles.bar} aria-hidden="true">
            <span style={{ width: `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%` }} />
          </span>
        )}
      </div>
      <AudioButton />
      {onRestart ? (
        <Button variant="ghost" onClick={onRestart} aria-label="Ulangi dari awal">
          ↺
        </Button>
      ) : hasAudio ? null : (
        <span className={styles.spacer} />
      )}
    </header>
  );
}
