// Panel percakapan asisten belajar (lembar bawah). Dibuka hanya atas permintaan siswa (G12).
// Tanpa animasi dekoratif; indikator proses berupa teks (G3).
import tutor from '@content/tutor.json';
import { useEffect, useId, useRef, useState } from 'react';
import Button from '../../ui/Button.jsx';
import { MAX_USER_CHARS } from './history.js';
import RichText from './RichText.jsx';
import styles from './TutorPanel.module.css';
import { useTutorChat } from './useTutorChat.js';

const { ui } = tutor;
const STAGE_LABELS = Object.fromEntries(tutor.stages.map((s) => [s.id, s.label]));

/** @param {{ section: { id: string, title: string }, onClose: () => void }} props */
export default function TutorPanel({ section, onClose }) {
  const titleId = useId();
  const { focus, thread, send, retry, reset } = useTutorChat(section.id);
  const [draft, setDraft] = useState('');
  const inputRef = useRef(null);
  const logRef = useRef(null);
  const canRetry = Boolean(thread.error) && thread.messages.at(-1)?.role === 'user';

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread.messages.length, thread.pending, thread.error]);

  function submit(e) {
    e?.preventDefault();
    if (!draft.trim() || thread.pending) return;
    send(draft);
    setDraft('');
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) submit(e); // Shift+Enter = baris baru
  }

  return (
    <div className={styles.backdrop} onClick={(e) => e.target === e.currentTarget && onClose()} role="presentation">
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {ui.title}
          </h2>
          <Button variant="ghost" onClick={reset} disabled={!thread.messages.length && !thread.error}>
            {ui.newChat}
          </Button>
          <Button variant="ghost" onClick={onClose} aria-label={ui.close}>
            ✕
          </Button>
        </header>

        <p className={styles.context}>
          {ui.contextLabel}: <strong>{section.title}</strong>
          {focus?.label ? ` — ${focus.label}` : ''}
        </p>

        <div ref={logRef} className={styles.log} role="log" aria-live="polite" aria-label="Percakapan">
          <div className={`${styles.msg} ${styles.assistant}`}>{ui.intro}</div>
          {thread.messages.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className={`${styles.msg} ${styles.user}`}>
                <span className="visually-hidden">Kamu: </span>
                {m.content}
              </div>
            ) : (
              <div key={i} className={`${styles.msg} ${styles.assistant}`}>
                {m.stage && STAGE_LABELS[m.stage] && (
                  <span className={styles.stage}>
                    {ui.stageLabel}: {STAGE_LABELS[m.stage]}
                  </span>
                )}
                <RichText text={m.content} />
              </div>
            ),
          )}
          {thread.pending && (
            <p className={styles.thinking} role="status">
              {ui.thinking}
            </p>
          )}
          {thread.error && (
            <div className={styles.error} role="alert">
              <p>{thread.error}</p>
              {canRetry && <Button onClick={retry}>{ui.retry}</Button>}
            </div>
          )}
        </div>

        {!thread.messages.length && (
          <div className={styles.suggestions}>
            {ui.suggestions.map((s) => (
              <button key={s} type="button" className={styles.chip} onClick={() => send(s)} disabled={thread.pending}>
                {s}
              </button>
            ))}
          </div>
        )}

        <form className={styles.form} onSubmit={submit}>
          <label htmlFor={`${titleId}-input`} className="visually-hidden">
            {ui.placeholder}
          </label>
          <textarea
            id={`${titleId}-input`}
            ref={inputRef}
            className={styles.input}
            rows={2}
            maxLength={MAX_USER_CHARS}
            placeholder={ui.placeholder}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <Button type="submit" variant="primary" disabled={!draft.trim() || thread.pending}>
            {ui.send}
          </Button>
        </form>
        <p className={styles.disclaimer}>{ui.disclaimer}</p>
      </div>
    </div>
  );
}
