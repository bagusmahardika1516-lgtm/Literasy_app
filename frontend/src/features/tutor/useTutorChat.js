// Kirim pertanyaan ke asisten untuk bagian + soal yang sedang dibuka.
import { useCallback } from 'react';
import { tutorChat } from '../../api/client.js';
import { threadKey, toPayload } from './history.js';
import { EMPTY_THREAD, useTutor } from './TutorProvider.jsx';

/** Konteks yang dikirim ke server. Isi soal tidak dikirim: server membacanya dari folder content/. */
export function buildContext(sectionId, focus) {
  return {
    section_id: sectionId,
    item_id: focus?.itemId ?? null,
    wrong_attempts: Math.min(Math.max(focus?.wrongAttempts ?? 0, 0), 100),
    hints_opened: Math.min(Math.max(focus?.hintsOpened ?? 0, 0), 3),
    last_answer: focus?.lastAnswer ?? null,
  };
}

/** @param {string} sectionId */
export function useTutorChat(sectionId) {
  const { focus, threads, updateThread } = useTutor();
  const key = threadKey(sectionId, focus?.itemId);
  const thread = threads[key] ?? EMPTY_THREAD;

  const ask = useCallback(
    async (messages, gen) => {
      updateThread(key, (t) => ({ ...t, messages, pending: true, error: '' }));
      try {
        const res = await tutorChat(buildContext(sectionId, focus), toPayload(messages));
        updateThread(key, (t) =>
          t.gen !== gen
            ? t // percakapan sudah diulang saat menunggu jawaban
            : {
                ...t,
                pending: false,
                messages: [...t.messages, { role: 'assistant', content: res.reply, stage: res.stage }],
              },
        );
      } catch (e) {
        updateThread(key, (t) => (t.gen !== gen ? t : { ...t, pending: false, error: e.message }));
      }
    },
    [key, sectionId, focus, updateThread],
  );

  const send = useCallback(
    (text) => {
      const content = text.trim();
      if (!content || thread.pending) return;
      ask([...thread.messages, { role: 'user', content }], thread.gen);
    },
    [ask, thread],
  );

  /** Kirim ulang pertanyaan terakhir yang gagal (tanpa menggandakan pesan siswa). */
  const retry = useCallback(() => {
    if (!thread.pending && thread.messages.at(-1)?.role === 'user') ask(thread.messages, thread.gen);
  }, [ask, thread]);

  const reset = useCallback(() => updateThread(key, (t) => ({ ...EMPTY_THREAD, gen: t.gen + 1 })), [key, updateThread]);

  return { focus, thread, send, retry, reset };
}
