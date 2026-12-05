// Tombol kecil "Pengaturan suara" (ikon not musik) untuk kepala layar & beranda.
import { useCallback, useState } from 'react';
import styles from './Audio.module.css';
import AudioPanel from './AudioPanel.jsx';
import { useAudio } from './AudioProvider.jsx';

export function NoteIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M9 18V6l11-2v12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="18" r="2.5" fill="currentColor" />
      <circle cx="17.5" cy="16" r="2.5" fill="currentColor" />
    </svg>
  );
}

/**
 * Tidak tampil di luar <AudioProvider> (mis. halaman masuk / tes komponen).
 * @param {{ text?: string }} props `text` → tombol teks (kartu musik beranda), selain itu ikon bulat.
 */
export default function AudioButton({ text }) {
  const audio = useAudio();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  if (!audio) return null;
  const on = audio.settings.musicOn;
  return (
    <>
      {text ? (
        <button type="button" className={styles.textBtn} onClick={() => setOpen(true)} aria-haspopup="dialog">
          {text}
        </button>
      ) : (
        <button
          type="button"
          className={`${styles.iconBtn} ${on ? styles.iconOn : ''}`}
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={on ? 'Pengaturan suara (musik menyala)' : 'Pengaturan suara'}
        >
          <NoteIcon />
        </button>
      )}
      {open && <AudioPanel onClose={close} />}
    </>
  );
}
