// Panel "Pengaturan suara": Musik lo-fi ON/OFF, volume musik, Bunyi klik ON/OFF — terpisah (ADR-026).
import { useEffect, useId, useRef } from 'react';
import Button from '../ui/Button.jsx';
import styles from './Audio.module.css';
import { useAudio } from './AudioProvider.jsx';

/** @param {{ label: string, on: boolean, onChange: (on: boolean) => void, disabled?: boolean, hint?: string }} p */
function Switch({ label, on, onChange, disabled = false, hint }) {
  const id = useId();
  return (
    <div className={styles.row}>
      <span className={styles.rowText}>
        <span id={id} className={styles.rowLabel}>
          {label}
        </span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        disabled={disabled}
        className={`${styles.switch} ${on ? styles.switchOn : ''}`}
        onClick={() => onChange(!on)}
      >
        <span className={styles.knob} aria-hidden="true" />
        <span className={styles.switchText}>{on ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  );
}

/** @param {{ onClose: () => void }} props */
export default function AudioPanel({ onClose }) {
  const audio = useAudio();
  const titleId = useId();
  const volumeId = useId();
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!audio) return null;
  const { settings, status, supported, setMusic, setClick, setVolume } = audio;
  const percent = Math.round(settings.musicVolume * 100);

  return (
    <div className={styles.backdrop} onClick={(e) => e.target === e.currentTarget && onClose()} role="presentation">
      <div className={styles.panel} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId} className={styles.title}>
          Pengaturan suara
        </h2>
        {!supported && <p className={styles.hint}>Browser ini belum mendukung suara.</p>}
        <Switch
          label="Musik lo-fi"
          on={settings.musicOn}
          onChange={setMusic}
          disabled={!supported}
          hint={status === 'loading' ? 'Menyiapkan musik…' : status === 'error' ? 'Musik gagal diputar.' : undefined}
        />
        <div className={styles.volume}>
          <span className={styles.volumeHead}>
            <span id={volumeId}>Volume musik</span>
            <strong className="num">{percent}%</strong>
          </span>
          <input
            type="range"
            aria-labelledby={volumeId}
            aria-valuetext={`${percent}%`}
            min="0"
            max="100"
            step="5"
            value={percent}
            disabled={!supported}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            className={styles.range}
            style={{ '--pct': `${percent}%` }}
          />
        </div>
        <Switch label="Bunyi klik" on={settings.clickOn} onChange={setClick} disabled={!supported} />
        <p className={styles.credit}>Musik &amp; bunyi: komposisi orisinal Literasy, dibuat langsung di HP-mu.</p>
        <Button ref={closeRef} variant="primary" block onClick={onClose}>
          Selesai
        </Button>
      </div>
    </div>
  );
}
