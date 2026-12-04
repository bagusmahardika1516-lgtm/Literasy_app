// Status asisten AI + percakapan (di memori, per bagian & soal) + konteks soal yang sedang dibuka.
// Percakapan hilang saat aplikasi ditutup atau akun keluar — tidak disimpan di HP maupun server.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getTutorStatus } from '../../api/client.js';
import { useAuth } from '../auth/AuthProvider.jsx';

const TutorContext = createContext(null);

/**
 * @typedef {{ itemId?: string|null, label?: string, wrongAttempts?: number, hintsOpened?: number,
 *   lastAnswer?: { value?: string, unit?: string, correct?: boolean, misconception_id?: string|null } | null }} TutorFocus
 * @typedef {{ role: 'user'|'assistant', content: string, stage?: string|null }} TutorMessage
 * @typedef {{ messages: TutorMessage[], pending: boolean, error: string, gen: number }} TutorThread
 */

export const EMPTY_THREAD = Object.freeze({ messages: [], pending: false, error: '', gen: 0 });

export function TutorProvider({ children }) {
  const { student } = useAuth();
  const code = student?.code ?? null;
  // null = belum diketahui (mis. offline) → tombol tetap tampil, error ditangani di panel
  const [status, setStatus] = useState(null);
  const [focus, setFocus] = useState(/** @type {TutorFocus|null} */ (null));
  const [threads, setThreads] = useState(/** @type {Record<string, TutorThread>} */ ({}));

  useEffect(() => {
    setThreads({}); // ganti akun / keluar → percakapan sebelumnya dibuang
    setStatus(null);
    if (!code) return undefined;
    let alive = true;
    getTutorStatus()
      .then((s) => alive && setStatus(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [code]);

  /** @param {string} key @param {(t: TutorThread) => TutorThread} fn */
  const updateThread = useCallback(
    (key, fn) => setThreads((all) => ({ ...all, [key]: fn(all[key] ?? EMPTY_THREAD) })),
    [],
  );

  const value = useMemo(
    () => ({ status, focus, setFocus, threads, updateThread }),
    [status, focus, threads, updateThread],
  );
  return <TutorContext.Provider value={value}>{children}</TutorContext.Provider>;
}

/** null bila tidak ada provider (mis. di tes komponen) — fitur asisten otomatis tidak tampil. */
export const useTutor = () => useContext(TutorContext);

/**
 * Layar soal memberi tahu asisten soal yang sedang dikerjakan (tanpa provider: tidak melakukan apa-apa).
 * @param {TutorFocus} focus
 */
export function useTutorFocus(focus) {
  const setFocus = useContext(TutorContext)?.setFocus;
  const key = JSON.stringify(focus);
  useEffect(() => {
    setFocus?.(JSON.parse(key));
  }, [setFocus, key]);
  useEffect(() => () => setFocus?.(null), [setFocus]);
}
