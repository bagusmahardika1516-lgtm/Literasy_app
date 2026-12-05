# Decision Log — Jejak Keputusan Desain (ADDIE)

Format ADR ringkas. Setiap keputusan mencantumkan bukti temuan, rasional teori, alternatif, perilaku pengguna yang
diharapkan, dan indikator uji (pedoman wawancara bagian H). Status: **Diusulkan · Diterima · Diganti · Ditolak**.

| ID | Tanggal | Keputusan | Status |
|---|---|---|---|
| ADR-001 | 12-11-2026 | Stack React + Vite + TS sebagai **PWA** (Capacitor ditunda) | Diterima (direvisi setelah wawancara Android) |
| ADR-002 | 12-11-2026 | Three.js untuk ilustrasi 3D terbatas + fallback SVG | Diterima |
| ADR-003 | 12-11-2026 | ~~Offline-first~~ → Online dengan buffer lokal Dexie | Diganti (wawancara Android) |
| ADR-004 | 12-11-2026 | ~~Supabase diakses langsung dari frontend~~ | Diganti oleh ADR-017 |
| ADR-005 | 12-11-2026 | Kode warna tetap busur/juring/sudut | Diterima |
| ADR-006 | 12-11-2026 | Step Solver 6 langkah | Diterima |
| ADR-007 | 12-11-2026 | Petunjuk 3 tingkat dengan pemudaran | Diterima |
| ADR-008 | 12-11-2026 | Tanpa auto-play, timer, dan animasi dekoratif | Diterima |
| ADR-009 | 12-11-2026 | Soal cerita per kalimat + Tandai Info Penting | Diterima |
| ADR-010 | 12-11-2026 | Tanpa gamifikasi poin/leaderboard | Diterima |
| ADR-011 | 12-11-2026 | ~~Masuk dengan kode pseudonim, tanpa kata sandi~~ | Diganti oleh ADR-022 |
| ADR-012 | 12-11-2026 | Konten dalam JSON terpisah dari kode | Diterima |
| ADR-013 | 12-11-2026 | Target HP kelas menengah, pemakaian di kelas didampingi guru | Diterima |
| ADR-014 | 12-11-2026 | Hosting PWA di Vercel | Diterima |
| ADR-015 | 12-11-2026 | ~~Rekap guru sederhana (F15)~~ | Ditunda (target: hanya untuk siswa) |
| ADR-016 | 12-11-2026 | Tanpa narasi audio | Diterima (direvisi sebagian oleh ADR-026: musik & klik opsional) |
| ADR-017 | 12-11-2026 | Backend Python FastAPI + PostgreSQL | Diterima |
| ADR-022 | 14-11-2026 | Login username + password, sesi token, satu perangkat aktif | Diterima |
| ADR-018 | 12-11-2026 | Frontend JavaScript (bukan TypeScript) | Diterima |
| ADR-019 | 12-11-2026 | Engine rumus ganda (Python & JS) diuji dengan konten yang sama | Diterima |
| ADR-020 | 12-11-2026 | Soal Tabel 2 docx = Uji Literasi pre/post, diskor per tahap di server | Diterima (rubrik T1/T3 menunggu konfirmasi) |
| ADR-021 | 12-11-2026 | Permainan "Busur atau Juring?" tanpa poin/timer | Diterima |
| ADR-025 | 04-12-2026 | Penilaian latihan 0–100 per aktivitas, rekap Busur/Juring, halaman Hasil Akhir Belajar | Diterima |
| ADR-026 | 05-12-2026 | Tema tetap putih & biru langit; musik lo-fi & bunyi klik opsional (orisinal, disintesis di browser) | Diterima |
| ADR-027 | 05-12-2026 | Tiga pilihan musik latar orisinal; bantuan bertahap khusus soal setelah jawaban salah | Diusulkan (menunggu persetujuan pemilik produk sebelum rilis) |

---

### ADR-001 — Stack React + Vite + TypeScript sebagai PWA
- **Konteks:** pengembang tunggal (vibe coding), wajib Android, wajib Three.js.
- **Keputusan awal:** web app dibungkus Capacitor menjadi APK.
- **Revisi (wawancara Android sesi 1):** distribusi lewat **tautan PWA**; siswa membuka di Chrome Android dan dapat
  menambahkannya ke layar utama. Capacitor ditunda ke P2.
- **Alasan revisi:** tanpa instalasi APK/izin "sumber tidak dikenal", pembaruan instan untuk semua siswa, cocok untuk
  pemakaian di kelas yang selalu online.
- **Alternatif:** Flutter + WebView; React Native + expo-three; APK Capacitor.
- **Konsekuensi:** bergantung pada browser; perlu uji Chrome & Samsung Internet; tidak ada akses API native (tidak
  dibutuhkan).
- **Indikator:** interaktif ≤ 3 s di 4G, 3D ≥ 45 FPS (NFR-02, NFR-04), Lighthouse PWA lulus.

### ADR-002 — Three.js untuk 3D terbatas + fallback SVG
- **Bukti:** EL02, GL01 (gambar lingkaran berwarna membantu); EL03, DS03 (animasi berlebihan mengganggu).
- **Rasional:** visual dinamis membantu melihat hubungan θ ↔ bagian lingkaran; *coherence principle* membatasi pemakaian.
- **Keputusan:** 3D hanya di Eksplorasi, scene Angkat Juring, Luruskan Busur, dan konteks literasi; layar lain SVG 2D.
- **Alternatif:** semua 2D (lebih ringan, kurang menarik); semua 3D (berisiko beban extraneous).
- **Perilaku yang diharapkan:** siswa menggeser θ dan menjelaskan "90° = ¼ lingkaran".
- **Indikator:** siswa dapat menjelaskan hubungan besaran setelah Eksplorasi; uji kecil 3D vs SVG pada skala Paas.

### ADR-003 — Online dengan buffer lokal (menggantikan offline-first)
- **Konteks awal:** asumsi kuota terbatas → offline-first.
- **Temuan wawancara Android:** siswa selalu online saat pemakaian.
- **Keputusan:** Supabase menjadi penyimpanan utama; Dexie tetap dipakai sebagai *write-behind buffer* agar data tidak
  hilang saat Wi-Fi kelas putus sesaat; service worker meng-cache materi agar dibuka ulang dengan cepat.
- **Keuntungan:** progres dapat dilanjutkan di HP lain; rekap guru (F15) mendapat data segera.
- **Indikator:** 0 data hilang pada uji putus-sambung jaringan ([testing.md](testing.md) §7).

### ADR-004 — Supabase insert-only untuk data penelitian
- **Konteks:** tahap Evaluation memerlukan data log, skala usaha, hasil tes.
- **Keputusan:** RLS anon hanya `insert`; peneliti membaca via role terpisah.
- **Alternatif:** ekspor CSV manual saja (tanpa server) — tetap disediakan sebagai cadangan.
- **Risiko:** konfigurasi RLS salah → kebocoran; mitigasi uji RLS di [testing.md](testing.md).

### ADR-005 — Kode warna tetap
- **Bukti:** EL02 ("busur dan juringnya diberi warna berbeda"), IL01, K03 (tertukar).
- **Rasional:** *signaling*; asosiasi warna–konsep yang konsisten mengurangi pencarian visual.
- **Keputusan:** busur oranye `#E69F00`, juring biru `#0072B2`, sudut hijau `#009E73` (Okabe–Ito, aman buta warna).
- **Indikator:** ≥ 80% benar pada item "pilih rumus" (G3).

### ADR-006 — Step Solver 6 langkah
- **Bukti:** IL02 (r, θ, yang ditanya sekaligus), IL05 (salah pilih rumus, urutan).
- **Rasional:** *segmenting* menurunkan interaktivitas unsur; langkah "ditanya" didahulukan agar pemilihan rumus terarah.
- **Indikator:** persentase langkah benar tanpa petunjuk meningkat antarsoal.

### ADR-007 — Petunjuk 3 tingkat dengan pemudaran
- **Bukti:** GL03 ("sedikit demi sedikit, jangan langsung jawabannya").
- **Rasional:** *guidance fading*, *expertise reversal effect*.
- **Keputusan:** isyarat → strategi → langkah parsial; tersedia tingkat berkurang setelah 2 benar beruntun tanpa petunjuk.
- **Indikator:** rata-rata petunjuk per soal menurun dari bagian terbimbing ke mandiri (G4).

### ADR-008 — Tanpa auto-play, timer, animasi dekoratif
- **Bukti:** EL03, EL04, DS03.
- **Rasional:** *coherence* & *learner pacing*.
- **Indikator:** skor item EL rendah; frekuensi tombol Ulangi dicatat.

### ADR-009 — Soal cerita per kalimat + Tandai Info Penting
- **Bukti:** EL01, EL05, IL04.
- **Rasional:** mengurangi beban membaca; melatih proses *formulate* literasi.
- **Indikator:** siswa menandai data relevan tanpa petunjuk; akurasi soal L2.

### ADR-010 — Tanpa gamifikasi poin/leaderboard
- **Bukti:** DS03, EL03.
- **Rasional:** elemen kompetitif & animasi hadiah menambah beban extraneous dan kecemasan.
- **Catatan:** dapat ditinjau ulang bila uji coba menunjukkan motivasi rendah; ringkasan progres sederhana tetap ada.

### ADR-011 — Kode pseudonim
- **Dasar:** pedoman etika wawancara bagian C; data anak di bawah umur.
- **Keputusan:** login `S01` + kode kelas; tanpa nama/email/foto.

### ADR-012 — Konten JSON terpisah
- **Rasional:** guru/peneliti dapat merevisi materi setelah validasi ahli tanpa mengubah kode; kunci jawaban diverifikasi
  otomatis oleh `content:check`.

### ADR-013 — Target HP kelas menengah & pemakaian di kelas
- **Sumber:** wawancara Android sesi 1.
- **Keputusan:** target Android 11+, RAM 4–6 GB; 3D boleh memakai antialias, target ≥ 45 FPS; tetap ada fallback SVG.
  Sesi dirancang untuk 2–3 pertemuan × 40 menit; guru mendampingi.
- **Implikasi CLT:** guru dapat menjadi sumber bantuan tambahan, tetapi aplikasi tetap tidak bergantung pada
  penjelasan guru (petunjuk bertingkat tetap lengkap).

### ADR-014 — Hosting Vercel
- **Keputusan:** Vercel (HTTPS otomatis, wajib untuk PWA; deploy otomatis dari GitHub; preview URL per branch untuk
  validasi ahli).
- **Alternatif:** Netlify, GitHub Pages.

### ADR-015 — Rekap guru sederhana (F15)
- **Sumber:** wawancara Android (guru perlu melihat kemajuan) + ADR-013 (pemakaian di kelas).
- **Keputusan:** halaman `/guru` dengan login Supabase Auth; tabel per kode siswa; penanda "Perlu bantuan"; tanpa
  real-time.
- **Alternatif ditolak:** dasbor penuh real-time (ruang lingkup terlalu besar).
- **Indikator:** guru dapat menyebut siswa yang perlu bantuan dalam ≤ 1 menit.

### ADR-016 — Tanpa narasi audio
- **Sumber:** wawancara Android.
- **Alasan:** pemakaian di kelas (suara dari banyak HP mengganggu); mengurangi pekerjaan rekaman; teks pendek +
  visual sudah dirancang sesuai EL01/DS03.
- **Konsekuensi:** prinsip modalitas tidak dimanfaatkan; dicatat sebagai keterbatasan.

### ADR-017 — Backend Python FastAPI + PostgreSQL
- **Sumber:** permintaan pengembang: bahasa yang dipakai hanya Python dan JavaScript beserta framework-nya.
- **Keputusan:** FastAPI (Python) sebagai backend; SQLAlchemy 2; PostgreSQL di cloud (Supabase/Neon, sebagai database
  saja) untuk produksi, SQLite untuk pengembangan lokal. Frontend tidak lagi mengakses Supabase langsung.
- **Alternatif:** Django + DRF (admin siap pakai, tetapi lebih berat & sulit di-hosting di Vercel); Flask (lebih
  banyak dibuat manual).
- **Konsekuensi:** RLS Supabase digantikan oleh otorisasi di endpoint FastAPI; login guru (F15) dibuat di backend;
  dokumentasi API otomatis di `/docs`. Hosting backend (Vercel Python function atau Render/Railway) diputuskan saat
  Sprint 5.

### ADR-018 — Frontend JavaScript (bukan TypeScript)
- **Sumber:** sama dengan ADR-017.
- **Keputusan:** React + Vite dalam JavaScript ES modules; tipe didokumentasikan dengan JSDoc.
- **Konsekuensi:** kehilangan pemeriksaan tipe saat kompilasi; dimitigasi dengan unit test engine dan tes konten.

### ADR-019 — Engine rumus ganda diuji dengan konten yang sama
- **Konteks:** umpan balik di HP harus instan (JS), sedangkan validasi konten & verifikasi data penelitian di server
  (Python).
- **Keputusan:** `backend/app/engine/circle.py` dan `frontend/src/engine/circle.js` mengimplementasikan rumus yang
  sama; keduanya diuji terhadap seluruh kunci jawaban di `content/problems.json` dan tabel kasus yang sama.
  Pembulatan disamakan (half-up berbasis representasi desimal).
- **Risiko:** kedua implementasi menyimpang; mitigasi: tes kasus identik di kedua sisi wajib lulus sebelum rilis.

### ADR-020 — Uji Literasi dari "Soal Mathematical literacy.docx"
- **Sumber:** Tabel 2 dokumen pengembang (4 soal busur/juring, 4 indikator, skor 6 per soal, total 24).
- **Keputusan (dipilih pengembang):** keempat soal menjadi **pretest & posttest** di aplikasi, bukan latihan, agar
  tetap valid sebagai instrumen; latihan memakai bank P01–P18.
- **Bentuk:** setiap tahap kisi-kisi menjadi isian terstruktur (pilihan, angka, isian diketahui, atau teks alasan).
  Skor parsial per tahap sesuai pedoman penskoran ("tahap awal benar tetap diberi skor"). Isian teks disimpan untuk
  dinilai manual. Kunci tidak dikirim ke HP (`GET /api/mltest`); penskoran di server.
- **Penyesuaian sementara rubrik (menunggu konfirmasi):**
  - T1: dokumen memberi skor tahap 1–5 padahal ada 6 tahap → tahap 5 dan 6 masing-masing 0,5.
  - T3: skor tahap (1+2+2+1) tampaknya tersalin dari contoh Tabel 1 → dipakai 1/1/2/1/1/0 (tahap 6 = kesimpulan,
    dinilai manual).
- **Validitas:** posisi jawaban benar pada pilihan dibuat bervariasi (uji ujung-ke-ujung menunjukkan pola "selalu
  pilih pertama" turun dari 14/24 menjadi 1,5/24).

### ADR-021 — Permainan "Busur atau Juring?" tanpa poin
- **Sumber:** permintaan pengembang ("permainan"), dibatasi G3/G10 dan DS03/EL03.
- **Keputusan:** kartu klasifikasi busur vs juring dengan alasan setiap jawaban; kartu yang salah diulang di akhir;
  hanya ditampilkan "x/10 kartu tepat" — tanpa poin, timer, papan peringkat, animasi hadiah.
- **Indikator:** jumlah kartu yang perlu diulang menurun; ≥ 80% benar item "pilih rumus" (G3).

### ADR-022 — Login username + password, sesi token, satu perangkat aktif
- **Tanggal / status:** 14-11-2026 / Diterima. Menggantikan ADR-011 (bagian "tanpa kata sandi").
- **Bukti temuan:** audit 14-11-2026 (AUDIT_LITERASY.md temuan #4–#5): kode `S01` mudah ditebak dan kode kelas
  dibagikan ke seluruh kelas, sehingga siapa pun bisa menulis data atas nama siswa lain; `/masuk` bisa dibuka saat
  sudah masuk.
- **Keputusan:**
  - Username pseudonim (`<kelas>-<kode>`, mis. `8a-2026-s01`) + password acak 10 karakter dari skrip
    `scripts/manage_accounts.py`. Tetap tanpa nama/email/foto.
  - Password di-hash **Argon2id** (`argon2-cffi`); token sesi 32 byte acak, database hanya menyimpan SHA-256-nya.
  - Token dikirim lewat header `Authorization: Bearer` (bukan cookie: frontend dan backend beda domain), disimpan di
    localStorage sehingga siswa tetap masuk setelah browser ditutup. Masa berlaku 30 hari, bergeser saat dipakai.
  - **Satu perangkat aktif:** login baru mencabut sesi lain akun itu; perangkat lama menerima 401
    `session_replaced` dan menampilkan alasannya.
  - Pembatasan percobaan: 5 gagal per username / 30 per IP dalam 15 menit → 429.
  - Antrean catatan & draf uji disimpan per siswa dan tidak dihapus saat keluar atau sesi berakhir.
- **Alternatif:** cookie httpOnly (ditolak: cookie pihak ketiga sering diblokir lintas domain); JWT tanpa tabel
  sesi (ditolak: tidak bisa dicabut untuk aturan satu perangkat).
- **Konsekuensi/risiko:** lupa password hanya bisa direset lewat skrip oleh peneliti; token di localStorage rentan
  bila ada XSS (aplikasi tidak memakai `innerHTML`).

### ADR-023 — Asisten belajar AI (DeepSeek) yang membimbing bertahap
- **Tanggal / status:** 2026-11-27 / diterima (menunggu `DEEPSEEK_API_KEY` dan dokumen RMT untuk penyelarasan tahap)
- **Rasional:** siswa butuh bantuan saat petunjuk bertingkat belum cukup, tetapi bantuan tidak boleh mengambil alih
  proses berpikir (GL03, G7).
- **Keputusan:**
  - Endpoint `POST /api/tutor/chat` di backend; kunci DeepSeek hanya di variabel lingkungan backend. Frontend tidak
    pernah memanggil DeepSeek langsung.
  - Perilaku diatur di `content/tutor.json`: 6 tahap pendampingan (dari brief pengembang, **belum** diverifikasi dengan
    dokumen Rigorous Mathematical Thinking), aturan intrinsic/extraneous/germane, istilah glosarium, teks UI.
  - Jawaban akhir tidak boleh disebut sebelum siswa salah ≥ 2 kali atau sudah pernah menjawab benar
    (`finalAnswerAfterWrongAttempts`). Asisten tetap boleh mengonfirmasi jawaban yang diajukan siswa.
  - **Tidak tersedia** di Uji Awal/Akhir dan Cek Prasyarat agar data penelitian tetap mengukur kemampuan mandiri.
  - Hanya membaca: asisten tidak menulis skor, status selesai, atau pembukaan bagian. Pemakaian asisten **tidak**
    dihitung sebagai petunjuk (perhitungan skor tidak diubah).
  - Percakapan tidak disimpan (hanya di memori HP selama aplikasi terbuka); tanpa tabel baru, tanpa migrasi.
  - Pembatasan per siswa di memori proses (6/menit, 80/hari, dapat diatur).
  - Dependensi baru: `httpx` (runtime backend; sebelumnya hanya dev) dan `katex@0.16` (frontend, dimuat lazy bersama
    panel asisten; font KaTeX tidak di-precache PWA).
- **Alternatif:** panggilan dari browser (ditolak: kunci bocor); simpan percakapan di database (ditolak: belum ada
  persetujuan desain & privasi); MathJax (ditolak: lebih besar dari KaTeX).
- **Indikator uji:** `backend/tests/test_tutor.py`, `frontend/src/features/tutor/*.test.*`.
- **Konsekuensi/risiko:** siswa dapat mencoba membujuk AI memberi jawaban (dikurangi oleh aturan prompt, bukan
  dijamin); batas pemakaian per instance serverless tidak global — pasang juga batas biaya di dasbor DeepSeek; jawaban
  AI bisa keliru (disclaimer di panel).

### ADR-024 — Satu proyek Vercel: frontend + FastAPI satu domain, database Supabase
- **Tanggal / status:** 2026-12-04 / diterima.
- **Masalah:** dua konfigurasi terpisah (`frontend/vercel.json` dengan Root Directory `frontend`, dan
  `[tool.vercel]` di `backend/pyproject.toml` dengan Root Directory `backend`). Backend membaca `../content`, yang
  tidak ikut terbundel bila Root Directory = `backend`. Dua domain juga butuh CORS + `VITE_API_URL` yang mudah salah.
- **Keputusan:** satu proyek Vercel dengan Root Directory = root repo ([vercel.json](vercel.json)).
  - Frontend: `npm ci/build --prefix frontend`, keluaran `frontend/dist`, rewrite SPA ke `index.html`.
  - Backend: Python Function [api/index.py](api/index.py) yang mengimpor `backend/app/main.py` tanpa menduplikasi
    kode; `/api/*` diteruskan ke fungsi itu. `content/` dan `backend/app/` dibundel lewat `includeFiles` — satu
    sumber konten untuk frontend dan backend.
  - Satu domain: tanpa CORS lintas domain, `VITE_API_URL` dibiarkan kosong (request relatif `/api`).
  - Region fungsi `sin1` (Singapura), sama dengan Supabase `ap-southeast-1`, agar setiap query tidak menyeberang benua.
  - Dependensi Python di `requirements.txt` root (dibaca Vercel); `backend/requirements.txt` meneruskannya.
  - Database: Supabase PostgreSQL lewat pooler; `prepare_threshold=None` (aman untuk mode transaksi 6543), pool kecil
    per instance, URL `postgresql://` dari dasbor otomatis diarahkan ke driver psycopg 3.
  - IP klien untuk batas percobaan login diambil dari `X-Forwarded-For` hanya di Vercel (`TRUST_PROXY_HEADERS`),
    karena tanpa itu semua siswa terlihat ber-IP sama (proxy Vercel) dan bisa terkunci bersamaan.
  - Semua respons API `Cache-Control: no-store` (data siswa & token tidak tersimpan di cache/CDN).
- **Alternatif:** dua proyek Vercel (ditolak: CORS, dua URL, `content/` di luar Root Directory); Render (ditolak:
  pengguna meminta tanpa Render; free tier tidur); menyalin `content/` ke `backend/` (ditolak: dua sumber konten).
- **Indikator uji:** `backend/tests/test_deploy.py`; `python -m scripts.e2e_check <url> [--full]` (smoke tanpa
  menulis data; `--full` = perjalanan 12 bagian dengan akun uji).
- **Konsekuensi/risiko:** cold start fungsi Python (~1–3 dtk pada request pertama setelah lama tidak dipakai);
  pembatasan asisten AI tetap per instance; `CREATE_TABLES_ON_STARTUP=false` di produksi (tabel sudah ada; perubahan
  skema berikutnya perlu migrasi manual/Alembic yang disetujui).

### ADR-025 — Penilaian latihan, rekap per materi, dan Hasil Akhir Belajar
- **Tanggal / status:** 2026-12-04 / diterima (keputusan pengembang; pilihan dikonfirmasi pengguna di sesi ini).
- **Masalah:** skor latihan lama = banyak soal benar di percobaan pertama (mis. 4/6); tidak ada nilai parsial,
  Latihan Mandiri boleh diulang sampai benar, dan tidak ada rekap per materi atau halaman akhir pembelajaran.
- **Keputusan:**
  - Setiap aktivitas latihan bernilai maks. **100**, setiap soal berbobot **100/n**. Terbimbing & Kehidupan Nyata:
    benar langsung = penuh, benar setelah salah (berapa kali pun) = ½, tidak benar = 0. Mandiri: **satu kali
    menjawab**, benar = penuh, salah = 0 (isian bukan angka belum dihitung sebagai jawaban). Kesalahan dicatat di
    tingkat layar bagian, sehingga tombol Ulangi/Kembali tidak menghapusnya.
  - Nilai dihitung dari jumlah kredit sekaligus (JS) dan dengan `Fraction` (Python); pembulatan 2 desimal hanya
    saat disimpan/ditampilkan, sehingga 6 × 100/6 = tepat 100.
  - Setiap soal punya `topic` (`busur`/`juring`) di `content/problems.json`; Latihan Terbimbing disusun ulang
    menjadi P01, P03, P05 (busur) lalu P02, P04, P06 (juring). Soal & jumlahnya tidak berubah.
  - **Ketidaksesuaian dengan rancangan 150/150:** Latihan Mandiri berisi 4 soal (bukan 6) dan Soal Kehidupan Nyata
    8 soal (3 busur, 5 juring). Dengan bobot 100/n, maksimal **Busur 137,5 · Juring 162,5 · total 300**. Angka
    150/150 tidak dipaksakan (pilihan "bobot sama 100/n" dikonfirmasi pengguna).
  - Rekap memakai **pengerjaan terakhir** tiap aktivitas (sama dengan beranda). Uji Awal/Akhir ditampilkan
    terpisah, tidak dijumlahkan.
  - Halaman `/hasil-akhir`: judul → rekap Busur → rekap Juring → rekap keseluruhan → Uji Awal & Akhir → satu
    paragraf refleksi (hasil, kesimpulan, evaluasi, motivasi di kalimat terakhir) yang disusun dari nilai aktual
    oleh `frontend/src/engine/report.js` dengan teks `content/summary.json` (tanpa AI, deterministik).
  - Data lama tetap terbaca: `details.items` lama ({first_try, hints}) dihitung dengan aturan baru; catatan tanpa
    rincian per soal memakai rasio skor tersimpan (`legacy`). Tidak ada perubahan tabel atau migrasi.
- **Alternatif:** paksa 150/150 (bobot soal tidak sama di Kehidupan Nyata) — ditolak; nilai terbaik — ditolak
  (beda dengan beranda); paragraf dari asisten AI — ditolak (tidak deterministik, bisa bertentangan dengan nilai).
- **Kaitan guardrail:** nilai 0–100 adalah hasil penilaian, bukan poin gamifikasi (G10/ADR-010: tanpa peringkat,
  badge, atau animasi). Paragraf refleksi > 40 kata (G1) — pengecualian sadar karena berada di halaman ringkasan
  setelah pembelajaran selesai, bukan kartu materi.
- **Fitur & temuan:** F04 (tangga latihan, IL04), F10 (petunjuk, GL03), F13 (alur tetap, DS01/DS02), F14 (data).
- **Indikator uji:** `frontend/src/engine/scoring.test.js`, `report.test.js`, `PracticeScreen.test.jsx`,
  `FinalReportScreen.test.jsx`; `backend/tests/test_summary.py`; `scripts.e2e_check --full` (rekap 300/300).

### ADR-026 — Tema tetap putih & biru langit; musik lo-fi & bunyi klik opsional
- **Tanggal / status:** 05-12-2026 · Diterima (permintaan pemilik produk; dikonfirmasi eksplisit sebelum dikerjakan).
- **Konteks:** pemilik produk ingin tampilan lebih modern, nyaman, dan tidak menegangkan saat belajar/mengerjakan uji,
  dengan tema yang **sama** di HP mode gelap maupun terang, serta musik latar santai.
- **Keputusan — tema:**
  - Tema terang tetap: blok `prefers-color-scheme: dark` dihapus; `color-scheme: only light` (CSS + `<meta>`) agar
    Chrome tidak menggelapkan halaman otomatis. Kriteria DoD "dicek di mode gelap" kini berarti: tampilan tetap putih.
  - Token **antarmuka** baru `--c-primary*` (biru langit) untuk tombol, kartu, penanda, cincin kemajuan. Ini **bukan**
    warna semantik matematika (G2): busur/juring/sudut tetap `--c-arc`/`--c-sector`/`--c-angle`. Tombol memakai biru
    langit muda + teks biru tua, sengaja dibedakan dari biru juring `#0072b2` agar tombol tidak terbaca sebagai juring.
    Semua pasangan teks/latar ≥ 4,5:1 (WCAG AA).
  - Jalur belajar: setiap bagian = kartu biru muda tersendiri dengan jarak 12 px; bagian terkunci tetap bergaris putus
    + ikon gembok + label "Terkunci". Kepala layar soal/materi menampilkan bilah kemajuan tipis (posisi, bukan timer).
- **Keputusan — suara (merevisi ADR-016 & G3/G11 sebagian):**
  - Narasi audio tetap **tidak** ada. Yang ditambahkan hanya musik latar lo-fi & bunyi klik, keduanya **opsional**.
  - Musik **tidak pernah berbunyi sendiri**: baru diputar setelah siswa menekan "Putar Musik" di beranda; volume awal
    20%; tidak diputar di halaman masuk; berhenti saat keluar akun; status ON tidak disimpan (muat ulang = mati).
    Tetap berjalan saat pindah halaman (satu AudioContext di luar router); dijeda saat layar disembunyikan.
  - Bunyi klik **mati secara bawaan**; ON/OFF terpisah dari musik; klik rapat (< 70 ms) diabaikan sehingga tidak
    bertumpuk. Dipasang sebagai satu pendengar global — fungsi tombol tidak berubah.
  - Pengaturan: tombol ikon not di kepala setiap layar materi/soal + kartu musik di beranda → panel "Pengaturan
    suara" (Musik lo-fi ON/OFF, volume, Bunyi klik ON/OFF).
- **Sumber & lisensi musik:** tidak memakai rekaman pihak ketiga. Pencarian musik CC0 (OpenGameArt/Freesound) tidak
  dapat diverifikasi secara otomatis (halaman lisensi menolak akses alat), maka musik dibuat sebagai **komposisi
  orisinal Literasy** (`frontend/src/audio/composition.js`: progresi akor umum ii–V–I–vi yang tidak berhak cipta,
  melodi & ritme ditulis khusus) dan **disintesis di browser** (`render.js`, Web Audio API). Bunyi klik juga
  disintesis. Tidak ada file audio, tautan luar, atau lisensi pihak ketiga; tidak menambah dependensi.
- **Kinerja:** satu putaran 16 birama (≈ 55 detik, 70 BPM) dirender sekali per birama secara paralel lalu digabung;
  ± 2 detik pada CPU yang diperlambat 4× (perkiraan HP kelas menengah); memori ± 5 MB (mono 22,05 kHz).
- **Alternatif:** file MP3 berlisensi CC0/Pixabay — ditunda (lisensi belum bisa diverifikasi); musik otomatis saat
  masuk — ditolak (autoplay browser & kelas dengan banyak HP); klik ON bawaan — ditolak (kebisingan kelas).
- **Risiko & mitigasi:** suara di kelas mengganggu → semua opsional, volume rendah, sarankan earphone; distraksi saat
  uji → musik bisa dimatikan dari kepala layar uji tanpa meninggalkan soal (G12 tetap: tidak ada prompt yang menyela).
- **Fitur & temuan:** F13 (alur tetap & navigasi jelas, DS01/DS02), EL03/EL04 (tampilan tenang, kendali di tangan
  siswa). Tanpa perubahan isi materi, soal, kunci, penilaian, login, maupun database.
- **Indikator uji:** `frontend/src/audio/audio.test.js`, `AudioProvider.test.jsx`; uji peramban lokal (Chrome,
  360×760 & 1280×860, emulasi mode gelap/terang): latar putih di semua halaman, tanpa scroll horizontal, musik mulai
  hanya setelah tombol, bertahan saat pindah halaman, berhenti saat keluar, klik tidak bertumpuk.

---

## Templat entri baru

```
### ADR-0XX — <judul>
- Tanggal / status:
- Bukti temuan (kode kutipan/observasi):
- Rasional teori:
- Keputusan:
- Alternatif yang dipertimbangkan:
- Perilaku pengguna yang diharapkan:
- Indikator uji:
- Konsekuensi/risiko:
```

### ADR-027 — Tiga pilihan musik latar; bantuan bertahap setelah jawaban salah
- **Tanggal / status:** 05-12-2026 · Diusulkan (permintaan pemilik produk; rilis menunggu persetujuan eksplisit).
- **Konteks:** siswa ingin memilih sendiri musik latar; pesan salah yang umum ("Belum tepat. Periksa langkahmu satu
  per satu, atau buka petunjuk.") tidak membantu siswa yang bingung harus memeriksa apa (GL03, EL04).
- **Keputusan — musik:**
  - Tiga lagu + "Tanpa musik": **Soft Lo-fi** (komposisi ADR-026, 70 BPM), **Calm Piano** (piano tunggal, 64 BPM,
    tanpa drum), **Chill Instrumental** (pad, petikan, bas, ketukan ringan, 84 BPM). Semua **komposisi orisinal**
    (`frontend/src/audio/composition.js`, `piano.js`, `chill.js`) — progresi akor diatonik umum yang tidak berhak cipta,
    melodi & ritme ditulis khusus — dan **disintesis di perangkat** (`render.js`). Tidak ada file/rekaman pihak ketiga,
    tidak ada audio dari siaran Lofi Girl, tidak ada sumber eksternal. Desis/letupan piringan hitam dihapus (bisa
    terdengar seperti hujan); tidak ada suara hujan, petir, ombak, angin, atau suasana lingkungan.
  - Aturan ADR-026 tetap: musik **tidak pernah berbunyi sendiri** (tidak di halaman masuk, tidak otomatis setelah
    masuk) — mulai dari tekanan siswa ("Putar Musik", sakelar Musik, atau memilih lagu). Status ON tidak disimpan;
    pilihan lagu, volume, dan klik disimpan di HP (preferensi perangkat, bukan data siswa).
  - Hanya satu sumber musik: ganti lagu = lagu lama memudar (0,3 s) lalu berhenti, lagu baru masuk (0,8 s); ganti
    cepat selama lagu disiapkan → hanya pilihan terakhir yang diputar. Kekerasan antarlagu disamakan (RMS ± 0,175).
  - Hasil render per lagu disimpan selama sesi (± 4–5 MB per lagu, mono 22,05 kHz).
- **Keputusan — bantuan setelah salah (F10):**
  - Setiap soal Latihan Terbimbing & Soal Kehidupan Nyata punya `retryHints` (3 tingkat, khusus soal): 1 = periksa
    data/besaran yang dipakai, 2 = pertanyaan pancingan tentang bagian dari 360°, 3 = strategi (perbandingan sudut ×
    keliling/luas lingkaran) **tanpa jawaban akhir** (G7). Salah ke-n menampilkan tingkat min(n, 3).
  - Kalimat ramah bertingkat menggantikan pesan umum; umpan balik miskonsepsi/satuan dari pemeriksa tetap tampil.
    Isian bukan angka tidak menaikkan tingkat. Petunjuk tetap terlihat saat siswa memperbaiki jawaban.
  - **Tidak berubah:** kunci jawaban, pemeriksa (`checker.js`/`checker.py`), rumus, penilaian (ADR-025), petunjuk
    manual 💡 dan pemudarannya, pencatatan `hints_used`. Latihan Mandiri (satu kali menjawab) dan Uji Awal/Akhir
    (tanpa umpan balik) tidak mendapat bantuan ini.
  - Validasi: `content_check.py` & `content.test.js` — tepat 3, istilah baku (G8), tidak memuat angka jawaban akhir,
    wajib ada untuk bagian yang boleh mencoba lagi.
- **Alternatif:** file MP3 berlisensi (Pixabay/CC0) — ditolak karena lisensi tidak dapat diverifikasi otomatis;
  musik otomatis setelah login — ditunda (bertentangan dengan G3/ADR-026; perlu keputusan pemilik produk);
  petunjuk salah dari templat umum — ditolak (sama untuk semua soal).
- **Fitur & temuan:** F10 (GL03), F13 (EL03, EL04, DS01). **Indikator uji:** `audio.test.js`, `player.test.js`,
  `AudioProvider.test.jsx`, `practice.test.js`, `ProblemView.test.jsx`, `content.test.js`, `test_content.py`.

