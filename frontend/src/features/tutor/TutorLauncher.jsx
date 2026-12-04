// Tombol "Tanya Asisten" di layar bagian. Panel (dan KaTeX) baru diunduh saat dibuka pertama kali.
// Tidak tampil di Uji Awal/Akhir & Cek Prasyarat (content/tutor.json disabledKinds) atau bila asisten nonaktif.
import tutor from '@content/tutor.json';
import { lazy, Suspense, useCallback, useState } from 'react';
import styles from './TutorLauncher.module.css';
import { useTutor } from './TutorProvider.jsx';

const TutorPanel = lazy(() => import('./TutorPanel.jsx'));

/** @param {{ section: { id: string, kind: string, title: string } }} props */
export default function TutorLauncher({ section }) {
  const ctx = useTutor();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  if (!ctx) return null;
  const disabled = ctx.status?.disabled_kinds ?? tutor.disabledKinds;
  if (ctx.status?.enabled === false || disabled.includes(section.kind)) return null;

  return (
    <>
      {/* Ruang kosong agar tombol melayang tidak menutupi tombol terakhir di layar */}
      <div className={styles.spacer} aria-hidden="true" />
      {!open && (
        <button type="button" className={styles.fab} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span aria-hidden="true">?</span> {tutor.ui.openButton}
        </button>
      )}
      {open && (
        <Suspense
          fallback={
            <p role="status" className={styles.loading}>
              Memuat asisten…
            </p>
          }
        >
          <TutorPanel section={section} onClose={close} />
        </Suspense>
      )}
    </>
  );
}
