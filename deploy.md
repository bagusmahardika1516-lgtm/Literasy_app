# deploy.md — Menjalankan Literasy online (Vercel + Supabase)

Arsitektur (ADR-024): **satu proyek Vercel, satu URL HTTPS**.

```
HP / laptop siswa ──HTTPS──▶ Vercel (region sin1)
                              ├─ /            → PWA React (frontend/dist)
                              └─ /api/*       → Python Function api/index.py → FastAPI (backend/app)
                                                   └─▶ Supabase PostgreSQL (ap-southeast-1, pooler)
```

- Folder `content/` dibundel ke fungsi lewat `includeFiles` di [vercel.json](vercel.json): satu sumber konten.
- Frontend memanggil `/api/...` relatif (domain sama) → tanpa CORS, tanpa `VITE_API_URL`.
- Kunci DeepSeek dan kredensial database **hanya** ada di Environment Variables Vercel (sisi server).

## 1. Pengaturan proyek Vercel (sekali)

Pakai proyek Vercel yang sudah terhubung ke repo `Literasy_app` (tidak perlu proyek baru).

| Pengaturan (Settings → Build and Deployment) | Nilai |
|---|---|
| Root Directory | **kosong** (root repo). Bukan `frontend`, bukan `backend` |
| Framework Preset | Other (dikunci oleh `"framework": null` di vercel.json) |
| Build / Output / Install Command | biarkan default — diambil dari vercel.json |
| Node.js Version | 22.x |
| Production Branch | `main` |

Python 3.12 dipilih dari [.python-version](.python-version); dependensi dari [requirements.txt](requirements.txt).

## 2. Environment Variables (Settings → Environment Variables, environment **Production**)

| Nama | Nilai | Catatan |
|---|---|---|
| `DATABASE_URL` | URI **Transaction pooler** Supabase (port 6543) | Supabase → Connect → Transaction pooler. Tandai *Sensitive* |
| `CREATE_TABLES_ON_STARTUP` | `false` | Tabel sudah ada; fungsi tidak mengubah skema |
| `DOCS_ENABLED` | `false` | Tutup `/docs` untuk publik |
| `DEEPSEEK_API_KEY` | kunci DeepSeek (opsional) | Kosong = asisten nonaktif, fitur lain tetap jalan. *Sensitive* |

Hapus `VITE_API_URL` bila masih ada dari konfigurasi lama. `CORS_ORIGINS` tidak perlu diisi.
Setelah mengubah variabel, lakukan **Redeploy** agar nilainya terbaca.

Bila `DATABASE_URL` kosong/bukan PostgreSQL, fungsi API sengaja gagal dengan pesan jelas di Vercel → Logs
(tidak diam-diam memakai SQLite). Deployment *Preview* tanpa `DATABASE_URL` hanya menampilkan halaman, API-nya gagal.

## 3. Supabase

Tidak ada yang perlu diubah: 12 tabel sudah sesuai model, RLS aktif tanpa policy (akses lewat API publik Supabase
tertutup; backend memakai peran `postgres`). Jangan menjalankan `migrate_to_supabase.py` lagi (data sudah ada).

## 4. Memeriksa setelah deploy

```bash
# dari folder backend/  — mode smoke TIDAK menulis data
.venv/Scripts/python -m scripts.e2e_check https://<domain-vercel>
```

Mode `--full` menjalankan 12 bagian dan **menulis data** — hanya dengan dua akun uji khusus (bukan akun siswa).

## 5. Memasang di HP Android

1. Buka `https://<domain-vercel>` di **Chrome**.
2. Masuk dengan username & password dari guru.
3. Menu ⋮ → **Tambahkan ke layar utama** / **Instal aplikasi**.
4. Buka Literasy dari ikon di layar utama. Pembaruan aplikasi ditawarkan di beranda ("Muat ulang").
