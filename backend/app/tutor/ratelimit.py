"""Pembatasan pemakaian asisten per siswa (jendela bergeser 1 menit & 24 jam).

Disimpan di memori proses: tanpa tabel baru (tidak perlu migrasi). Konsekuensinya, di hosting serverless
setiap instance punya hitungan sendiri dan hitungan hilang saat restart — tetap cukup untuk mencegah
siswa mengirim terlalu banyak pesan beruntun. Batas biaya total sebaiknya juga dipasang di dasbor DeepSeek.
"""

from __future__ import annotations

import threading
import time
from collections import deque

_MINUTE = 60.0
_DAY = 86_400.0


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def hit(self, key: str, per_minute: int, per_day: int, now: float | None = None) -> int | None:
        """Catat satu permintaan. None = boleh; angka = detik sampai boleh mencoba lagi."""
        now = time.monotonic() if now is None else now
        with self._lock:
            q = self._hits.setdefault(key, deque())
            while q and now - q[0] >= _DAY:
                q.popleft()
            if len(q) >= per_day:
                return max(1, int(_DAY - (now - q[0])) + 1)
            recent = [t for t in q if now - t < _MINUTE]
            if len(recent) >= per_minute:
                return max(1, int(_MINUTE - (now - recent[0])) + 1)
            q.append(now)
            return None

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
