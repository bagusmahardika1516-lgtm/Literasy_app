# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan [Semantic Versioning](https://semver.org/).

Rencana versi: `0.1` dokumen → `0.5` prototipe untuk validasi ahli → `0.6` revisi ahli → `0.9` setelah uji kelompok
kecil → `1.0` setelah uji lapangan & evaluasi.

## [Unreleased]

### Ditambahkan
- **Bantuan bertahap setelah jawaban salah** (ADR-027, F10 · GL03) — pesan umum "Belum tepat. Periksa langkahmu…"
  diganti kalimat ramah + petunjuk khusus soal (`retryHints` di `content/problems.json`, 3 tingkat): salah ke-1 →
  periksa data, ke-2 → pertanyaan pancingan (mis. "60° bagian berapa dari 360°?"), ke-3 → strategi tanpa jawaban
  akhir. Miskonsepsi/satuan yang dikenali tetap disebut. Hanya Latihan Terbimbing & Soal Kehidupan Nyata (Latihan
  Mandiri tetap satu kali menjawab; Uji Awal/Akhir tetap tanpa umpan balik). Divalidasi di kedua content check.
- **Tiga pilihan musik latar** (ADR-027): Soft Lo-fi, Calm Piano, Chill Instrumental + "Tanpa musik". Semuanya
  komposisi orisinal yang disintesis di perangkat; pilihan lagu diingat di HP; hanya satu lagu berbunyi (ganti lagu =
  memudar silang). Desis piringan hitam dihapus dari Soft Lo-fi agar tidak terdengar seperti hujan.
- Layar soal dipisah menjadi panel: Soal · Petunjuk · Jawaban (dengan bantuan) · Navigasi; Uji Awal/Akhir
  menampilkan "Langkah n dari m" di panel tersendiri.

### Diubah
- Panel "Pengaturan suara" kini dibuka dengan fokus di judul (tidak langsung bergulir ke tombol Selesai di HP).

- **Tema baru putih & biru langit** (ADR-026) di semua halaman — tetap terang walau HP memakai mode gelap.
  Tombol biru langit, kartu biru muda, jalur belajar berupa kartu terpisah, kepala layar dengan bilah kemajuan,
  pilihan jawaban sebagai kartu terpisah, tabel Hasil Akhir lebih rapi, nilai akhir ditonjolkan.
- **Musik lo-fi & bunyi klik opsional** (ADR-026) — komposisi orisinal yang disintesis di browser (tanpa file
  audio pihak ketiga). Musik dimulai dari tombol "Putar Musik" di beranda (volume awal 20%), bunyi klik mati secara
  bawaan; panel "Pengaturan suara" (musik ON/OFF, volume, klik ON/OFF) di beranda dan kepala setiap layar.
- **Halaman Hasil Akhir Belajar** (`/hasil-akhir`) — ADR-025. Muncul setelah semua bagian wajib selesai (tombol di
  beranda dan setelah Uji Akhir): rekap nilai Materi Busur, Materi Juring, keseluruhan (diperoleh/maksimal +
  persentase), Uji Awal & Akhir terpisah, dan satu paragraf refleksi yang disusun dari nilai sebenarnya.
  Endpoint baca-saja `GET /api/progress/summary`.
- Label materi `topic` (busur/juring) untuk setiap soal latihan; divalidasi di `content_check` dan `content.test.js`.
- **Asisten belajar AI (DeepSeek)** — ADR-023. Tombol "Tanya Asisten" di layar bagian (kecuali Uji Awal/Akhir dan
  Cek Prasyarat), panel percakapan dengan rumus (KaTeX), indikator proses, percakapan baru, coba kirim lagi.
  Membimbing per tahap (pemahaman awal → informasi → konsep → strategi → hitung → periksa) dengan aturan beban
  kognitif dari `content/tutor.json`. Konteks soal, jawaban terakhir, miskonsepsi, dan jumlah percobaan dipakai;
  identitas siswa tidak dikirim ke DeepSeek. Endpoint `GET /api/tutor/status`, `POST /api/tutor/chat`.
- **Deployment satu proyek Vercel** — ADR-024. [vercel.json](vercel.json) + [api/index.py](api/index.py) di root
  repo: PWA dan API FastAPI di satu domain HTTPS, `content/` ikut terbundel, region `sin1` dekat Supabase.
  Panduan langkah demi langkah: [deploy.md](deploy.md). Skrip uji online `backend/scripts/e2e_check.py`.

### Diubah
- Eksplorasi memakai kepala layar bersama (Kembali, Ulangi, pengaturan suara) seperti layar lain.
- Slider interaktif: lintasan biru muda, isi tetap warna besaran (sudut hijau).
- **Penilaian latihan** — ADR-025: nilai maks. 100 per aktivitas, bobot 100/n per soal; Terbimbing & Kehidupan
  Nyata memberi ½ bobot bila benar setelah salah; Latihan Mandiri hanya satu kali menjawab (salah = 0). Kesalahan
  tidak hilang karena tombol Ulangi/Kembali. Hasil lama tetap terbaca.
- Urutan Latihan Terbimbing: P01, P03, P05 (busur) lalu P02, P04, P06 (juring).
- Koneksi database siap serverless/pooler Supabase (`prepare_threshold=None`, pool kecil, URL `postgresql://`
  diterima). Default CORS tanpa IP jaringan lokal.
- `frontend/vercel.json` dan `[tool.vercel]` di `backend/pyproject.toml` dihapus (digantikan `vercel.json` root).
- Dependensi Python dipindah ke `requirements.txt` root; `backend/requirements.txt` meneruskannya.

### Keamanan
- Batas percobaan login per-IP memakai IP asli siswa di Vercel (`X-Forwarded-For` dari proxy Vercel), bukan IP proxy.
- Semua respons `/api` diberi `Cache-Control: no-store`.

### Direncanakan
- Wawancara Android sesi 2 (jumlah siswa, browser, proyektor, format ekspor).
- Data informan S02 di [analysis.md](analysis.md).
- Sprint 0 pengembangan ([task.md](task.md)).

## [0.5.0] — 2026-11-14

### Ditambahkan
- **Skor akhir per bagian tersimpan di server**: tabel `section_results`, `results[]` di `POST /api/records`,
  `GET /api/progress`. Latihan = benar di percobaan pertama (+ jumlah petunjuk), diagnostik = jawaban benar,
  permainan = kartu tepat pada pilihan pertama, bagian materi = selesai.
- **Halaman hasil** setelah setiap bagian: cincin skor, petunjuk, waktu, status "Hasil tersimpan" / "terkirim
  otomatis saat tersambung", tombol Ulangi bagian.
- Uji Literasi: skor dikembalikan setelah dikirim dan ditampilkan saat dibuka lagi; kiriman kedua → 409.
- Beranda membaca progres dari server (cache untuk offline), menampilkan skor tiap bagian dan ringkasan
  Uji Awal vs Uji Akhir.

### Diubah
- Desain: token kedalaman/gerak (bayangan, radius, easing, tint turunan warna juring), tombol dengan efek tekan,
  kartu, beranda berbentuk kartu bernomor, halaman masuk berkartu, dialog konfirmasi keluar (pengganti
  `window.confirm`). Warna busur/juring/sudut tetap; mode gelap & `prefers-reduced-motion` dihormati.
- Antrean catatan dikirim bertahap (≤ 100 jawaban per kiriman) agar antrean panjang tidak ditolak server.

### Diperbaiki
- Build produksi gagal di Vite 8 (`manualChunks` bentuk objek) → bentuk fungsi.

## [0.4.0] — 2026-11-14

### Diubah (tidak kompatibel dengan 0.3)
- **Login username + password** menggantikan kode siswa + kode kelas (ADR-022). Password di-hash Argon2id; sesi
  berupa token Bearer (hanya hash-nya di database), berlaku 30 hari dan bergeser saat dipakai.
- **Satu akun = satu perangkat aktif**: login di perangkat baru mengeluarkan perangkat lama dengan pesan alasannya.
- Endpoint data (`/api/records`, `/api/mltest/status`, `/api/mltest/submit`) memakai identitas dari token;
  `code`/`class_code` tidak lagi dikirim di body. `/api/mltest/status` menjadi `GET`. `/api/students/verify` dihapus.
- Halaman Awal digabung ke halaman masuk (satu pintu masuk); `/masuk` tidak bisa dibuka saat sudah masuk.
- Antrean catatan, progres, dan draf uji disimpan per siswa; tidak dihapus saat keluar atau saat sesi berakhir.

### Ditambahkan
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`; pembatasan percobaan login (429).
- `scripts/manage_accounts.py`: buat akun (CSV), reset password, nonaktifkan/aktifkan, daftar.
- Penanganan 401 di frontend: token dihapus, diarahkan ke halaman masuk dengan pesan sesuai alasan.
- Batas ukuran jawaban Uji Literasi; `DOCS_ENABLED=false` menutup `/docs` di produksi.

## [0.3.0] — 2026-11-12

### Ditambahkan
- **Halaman awal** (sebelum masuk) dan beranda dengan 12 bagian belajar.
- **Materi**: Cek Prasyarat D1–D6 + kartu remedial, kartu konsep C1–C6, Modul Kontras Busur–Juring, contoh
  terurai WE1–WE6 (langkah dibuka satu per ketukan), refleksi "Jelaskan ke Teman" SE1–SE5.
- **Permainan "Busur atau Juring?"**: 10 kartu, tanpa poin/timer; kartu yang salah diulang di akhir.
- **Fitur menjawab soal**: Step Solver 5 langkah + Cek Kewajaran (terbimbing P01–P06), jawab langsung dengan
  petunjuk ≤ 1 (mandiri P11–P14), Tandai Info Penting + keputusan ya/tidak (literasi P07–P10, P15–P18); pilihan
  satuan, petunjuk 3 tingkat yang memudar, umpan balik miskonsepsi.
- **Uji Literasi (pretest/posttest)** dari "Soal Mathematical literacy.docx" Tabel 2 (T1–T4, skor maks 24):
  dijawab per tahap tanpa petunjuk, draf tersimpan, diskor per tahap di server (`/api/mltest`).
- **Skala usaha mental (Paas 1–9)** di akhir bagian; antrean catatan belajar → `POST /api/records`.
- Tes komponen (Testing Library) untuk Step Solver, soal literasi, permainan, Uji Literasi; uji ujung-ke-ujung di
  Edge headless ukuran HP (360 × 760).

### Diubah
- Posisi jawaban benar pada pilihan Uji Literasi dan SE1–SE4 dibuat bervariasi (sebelumnya selalu pilihan pertama).
- Kamera & label scene 3D diperbaiki agar label tidak bertumpuk.

### Perlu konfirmasi pengembang
- Rubrik T1 dan T3 di dokumen asli tidak sesuai jumlah tahap; dipakai penyesuaian sementara (lihat ADR-020).

## [0.2.0] — 2026-11-12

### Ditambahkan
- **Backend Python (FastAPI)**: `/api/health`, `/api/students/verify`, `/api/practice/check`; model SQLAlchemy untuk
  semua tabel penelitian; skrip `seed.py` dan `content_check.py`; 99 tes pytest lulus.
- **Engine rumus ganda**: `backend/app/engine/circle.py` & `frontend/src/engine/circle.js` + pemeriksa jawaban
  dengan deteksi miskonsepsi (rumus tertukar, lupa pecahan sudut, diameter sebagai jari-jari, dll.).
- **Konten bersama** `content/`: 18 soal (P01–P18) dalam JSON dengan kunci jawaban terverifikasi otomatis.
- **Frontend JavaScript (React + Vite PWA)**: login kode siswa, beranda/jalur, layar Eksplorasi dengan scene
  Three.js (busur oranye, juring biru, sudut hijau, slider θ & r, toggle, tampak atas) dan fallback SVG 2D.
- Ikon PWA dibuat dengan `tools/make_icons.py`; `vercel.json`; `.gitignore`.

### Diubah
- Stack: hanya Python & JavaScript (ADR-017, ADR-018, ADR-019). TypeScript → JavaScript; akses Supabase langsung →
  backend FastAPI.

### Catatan
- Frontend belum dijalankan/dites karena Node.js belum terpasang di komputer pengembang.

## [0.1.1-docs] — 2026-11-12

### Diubah (hasil wawancara Android sesi 1)
- Platform: APK Capacitor → **PWA** di Vercel; Capacitor ditunda (ADR-001, ADR-014).
- Penyimpanan: offline-first → online dengan buffer lokal Dexie (ADR-003).
- Target perangkat: HP kelas menengah Android 11+, pemakaian di kelas didampingi guru (ADR-013); target FPS 3D ≥ 45.
- Rekap guru dinaikkan dari P2 ke P1 sebagai F15 (ADR-015): tabel `teacher_classes`, RPC `class_recap`.
- Narasi audio dihapus dari rencana (ADR-016).
- Dokumen terdampak: readme, prd, architecture, api, agents, task, testing, privacy, decision-log.

## [0.1.0-docs] — 2026-11-12

### Ditambahkan
- Dokumen perencanaan: `readme.md`, `prd.md`, `agents.md`, `architecture.md`, `task.md`, `design.md`, `api.md`.
- Dokumen tambahan: `content.md`, `glossary.md`, `analysis.md`, `decision-log.md`, `evaluation.md`, `testing.md`,
  `privacy.md`, `changelog.md`.
- Matriks keterlacakan temuan wawancara S01 → fitur F01–F14.
- Bank soal P01–P18, contoh terurai WE1–WE6, diagnostik D1–D6, prompt refleksi SE1–SE5.
- Keputusan desain ADR-001 s.d. ADR-012.
