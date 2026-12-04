"""Asisten belajar AI (DeepSeek) yang membimbing siswa bertahap, bukan memberi jawaban langsung.

- prompt.py    : prompt sistem dari content/tutor.json (tahapan pendampingan + prinsip beban kognitif)
- context.py   : konteks belajar yang diambil server dari content/ dan database (hanya baca)
- deepseek.py  : klien HTTP ke API DeepSeek; kunci hanya dari variabel lingkungan
- ratelimit.py : pembatasan pemakaian per siswa

Asisten tidak pernah menulis ke database: skor, status selesai, dan pembukaan bagian tidak berubah.
"""
