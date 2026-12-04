// Klien HTTP ke backend FastAPI (backend/app/main.py). Token sesi dikirim di header Authorization.
import { clearSession, getToken } from '../data/session.js';

// Produksi: VITE_API_URL berisi URL backend (Vercel → Environment Variables).
// Pengembangan: biarkan kosong → request relatif `/api/...` diteruskan oleh proxy Vite (vite.config.js)
// ke backend di laptop. Tidak ada IP yang di-hardcode, jadi tetap jalan walau IP Wi-Fi berganti.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/** Dikirim ke window saat server menolak sesi (401). AuthProvider mendengarkan event ini. */
export const UNAUTHORIZED_EVENT = 'literasy:unauthorized';

const MESSAGES = {
  invalid_credentials: 'Username atau password salah.',
  too_many_attempts: 'Terlalu banyak percobaan masuk. Tunggu sekitar 15 menit, lalu coba lagi.',
  session_replaced: 'Akunmu baru saja masuk di perangkat lain, jadi kamu dikeluarkan dari perangkat ini.',
  session_expired: 'Sesi masukmu sudah habis. Silakan masuk lagi.',
  session_revoked: 'Password akunmu sudah diganti. Silakan masuk dengan password baru.',
  account_disabled: 'Akun ini dinonaktifkan. Tanyakan kepada gurumu.',
  not_authenticated: 'Silakan masuk terlebih dahulu.',
  invalid_token: 'Silakan masuk lagi.',
};

const SECTION_MESSAGES = {
  section_locked: 'Bagian ini masih terkunci. Selesaikan bagian sebelumnya dulu, lalu coba lagi.',
  incomplete: 'Masih ada soal yang belum dijawab. Jawab semua soal dulu, lalu kirim lagi.',
};

// Asisten belajar AI (backend/app/routers/tutor.py). Pesan server tidak dipakai agar teks tetap konsisten.
const TUTOR_MESSAGES = {
  tutor_not_configured: 'Asisten belum diaktifkan. Kamu tetap bisa memakai petunjuk di soal.',
  tutor_disabled_here: 'Asisten tidak tersedia di bagian ini. Kerjakan dengan kemampuanmu sendiri, ya.',
  tutor_bad_context: 'Asisten belum bisa membaca soal ini. Muat ulang halaman, lalu coba lagi.',
  tutor_rate_limited: 'Kamu sudah banyak bertanya. Coba pikirkan dulu sebentar, lalu tanya lagi.',
  tutor_timeout: 'Asisten terlalu lama menjawab. Coba kirim lagi.',
  tutor_busy: 'Asisten sedang sibuk. Tunggu sebentar, lalu coba lagi.',
  tutor_unavailable: 'Asisten sedang tidak bisa dihubungi. Coba lagi nanti.',
};

/** Pesan untuk kode error dari server (detail.code). */
export const messageFor = (code) => MESSAGES[code] ?? MESSAGES.invalid_token;

export class ApiError extends Error {
  /** @param {string} message @param {number} status @param {string} [code] */
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function handleUnauthorized(code) {
  clearSession();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT, { detail: { code } }));
  }
}

/**
 * @param {string} method @param {string} path @param {unknown} [body]
 * @param {{ auth?: boolean, notifyUnauthorized?: boolean }} [opts]
 */
async function request(method, path, body, { auth = true, notifyUnauthorized = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Tidak tersambung ke server. Periksa internet, lalu coba lagi.', 0);
  }
  if (res.status === 204) return null;
  if (res.ok) return res.json();

  const detail = await res
    .json()
    .then((b) => b?.detail)
    .catch(() => null);
  const code = detail && typeof detail === 'object' ? detail.code : undefined;

  if (res.status === 401) {
    // 401 pada endpoint ber-token = sesi tidak berlaku lagi → keluar dan arahkan ke halaman masuk
    if (auth && notifyUnauthorized) handleUnauthorized(code);
    throw new ApiError(messageFor(code), 401, code);
  }
  if (code && TUTOR_MESSAGES[code]) throw new ApiError(TUTOR_MESSAGES[code], res.status, code);
  if (res.status === 409) throw new ApiError(typeof detail === 'string' ? detail : 'Data ini sudah ada.', 409);
  if (res.status === 429) throw new ApiError(messageFor('too_many_attempts'), 429, code);
  // Pembukaan bertahap: bagian masih terkunci / ada soal yang belum dijawab
  if (res.status === 403 && code === 'section_locked') throw new ApiError(SECTION_MESSAGES.section_locked, 403, code);
  if (res.status === 422 && code === 'incomplete') throw new ApiError(SECTION_MESSAGES.incomplete, 422, code);
  if (res.status === 422) throw new ApiError('Format data belum benar.', 422);
  throw new ApiError('Server sedang bermasalah. Coba lagi sebentar.', res.status);
}

// --- Login ---------------------------------------------------------------

/** @returns {Promise<{ token: string, expires_at: string, student: { code: string, class_code: string, username: string } }>} */
export const login = (username, password) =>
  request('POST', '/api/auth/login', { username, password }, { auth: false });

/** Cabut sesi di server. 401 di sini tidak perlu memicu pesan "dikeluarkan". */
export const logout = () => request('POST', '/api/auth/logout', undefined, { notifyUnauthorized: false });

export const me = () => request('GET', '/api/auth/me');

// --- Data belajar ----------------------------------------------------------

export const postRecords = (payload) => request('POST', '/api/records', payload);

/** Soal Uji Literasi (tanpa kunci jawaban). */
export const getMlTest = () => request('GET', '/api/mltest', undefined, { auth: false });

export const getMlTestStatus = () => request('GET', '/api/mltest/status');

export const submitMlTest = (submissionId, kind, answers) =>
  request('POST', '/api/mltest/submit', { submission_id: submissionId, kind, answers });

/** Progres & skor per bagian milik siswa yang masuk. */
export const getProgress = () => request('GET', '/api/progress');

/** Rekap nilai per materi untuk halaman Hasil Akhir Belajar (ADR-025). */
export const getSummary = () => request('GET', '/api/progress/summary');

// --- Asisten belajar AI -------------------------------------------------------

/** @returns {Promise<{ enabled: boolean, disabled_kinds: string[] }>} */
export const getTutorStatus = () => request('GET', '/api/tutor/status');

/**
 * @param {{ section_id: string, item_id?: string|null, wrong_attempts?: number, hints_opened?: number,
 *   last_answer?: { value?: string, unit?: string, correct?: boolean, misconception_id?: string|null } | null }} context
 * @param {{ role: 'user'|'assistant', content: string }[]} messages
 * @returns {Promise<{ reply: string, stage: string | null }>}
 */
export const tutorChat = (context, messages) => request('POST', '/api/tutor/chat', { context, messages });
