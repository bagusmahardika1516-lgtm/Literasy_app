// Riwayat percakapan asisten: hanya di memori HP selama aplikasi terbuka (tidak disimpan di server).
// Batas di sini sama dengan backend/app/schemas.py (TUTOR_MAX_*).

export const MAX_MESSAGES = 20;
export const MAX_USER_CHARS = 800;
export const MAX_ASSISTANT_CHARS = 4000;
export const MAX_TOTAL_CHARS = 16000;

/** Satu percakapan per bagian + soal: ganti soal = percakapan baru. */
export const threadKey = (sectionId, itemId) => `${sectionId}:${itemId ?? ''}`;

/**
 * Pesan yang dikirim ke server: terbaru dulu dipertahankan, dimulai dari pesan siswa, dalam batas server.
 * @param {{ role: 'user'|'assistant', content: string }[]} messages
 * @returns {{ role: 'user'|'assistant', content: string }[]}
 */
export function toPayload(messages) {
  const clipped = messages.map((m) => ({
    role: m.role,
    content: m.content.slice(0, m.role === 'user' ? MAX_USER_CHARS : MAX_ASSISTANT_CHARS),
  }));
  const out = [];
  let total = 0;
  for (let i = clipped.length - 1; i >= 0 && out.length < MAX_MESSAGES; i -= 1) {
    total += clipped[i].content.length;
    if (total > MAX_TOTAL_CHARS) break;
    out.unshift(clipped[i]);
  }
  while (out.length > 1 && out[0].role !== 'user') out.shift();
  return out;
}
