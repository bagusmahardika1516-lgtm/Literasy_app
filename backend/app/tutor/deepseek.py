"""Klien API DeepSeek (format chat completions, kompatibel OpenAI).

Keamanan:
- Kunci hanya dibaca dari Settings.deepseek_api_key (variabel lingkungan DEEPSEEK_API_KEY / backend/.env).
- Kunci tidak pernah dicatat di log, tidak pernah masuk pesan error, dan tidak pernah dikirim ke frontend.
- Isi respons error dari DeepSeek tidak diteruskan ke siswa; hanya kode error umum.
"""

from __future__ import annotations

import logging
from typing import Any

import httpx

from ..config import Settings

log = logging.getLogger("literasy.tutor")

ERROR_MESSAGES = {
    "tutor_not_configured": "Asisten belum diaktifkan oleh pengelola aplikasi.",
    "tutor_timeout": "Asisten terlalu lama menjawab. Coba kirim lagi.",
    "tutor_busy": "Asisten sedang sibuk. Tunggu sebentar, lalu coba lagi.",
    "tutor_unavailable": "Asisten sedang tidak bisa dihubungi. Coba lagi nanti.",
}


class TutorError(Exception):
    def __init__(self, code: str, status_code: int) -> None:
        super().__init__(code)
        self.code = code
        self.status_code = status_code
        self.message = ERROR_MESSAGES[code]


def complete(
    messages: list[dict[str, str]], settings: Settings, transport: httpx.BaseTransport | None = None
) -> str:
    """Kirim percakapan ke DeepSeek dan kembalikan teks balasan. Gagal → TutorError."""
    if not settings.tutor_enabled or settings.deepseek_api_key is None:
        raise TutorError("tutor_not_configured", 503)

    payload: dict[str, Any] = {
        "model": settings.deepseek_model,
        "messages": messages,
        "max_tokens": settings.deepseek_max_tokens,
        "temperature": settings.deepseek_temperature,
        "stream": False,
    }
    headers = {"Authorization": f"Bearer {settings.deepseek_api_key.get_secret_value().strip()}"}
    url = settings.deepseek_base_url.rstrip("/") + "/chat/completions"
    timeout = httpx.Timeout(settings.deepseek_timeout_seconds, connect=min(10.0, settings.deepseek_timeout_seconds))

    try:
        with httpx.Client(timeout=timeout, transport=transport) as client:
            res = client.post(url, json=payload, headers=headers)
    except httpx.TimeoutException:
        log.warning("DeepSeek timeout setelah %.0f detik", settings.deepseek_timeout_seconds)
        raise TutorError("tutor_timeout", 504) from None
    except httpx.HTTPError as exc:
        log.warning("DeepSeek tidak bisa dihubungi (%s)", type(exc).__name__)
        raise TutorError("tutor_unavailable", 502) from None

    if res.status_code in (429, 503):
        log.warning("DeepSeek sibuk / membatasi (status %s)", res.status_code)
        raise TutorError("tutor_busy", 503)
    if res.status_code in (401, 403):
        log.error("DeepSeek menolak kunci API (status %s). Periksa DEEPSEEK_API_KEY.", res.status_code)
        raise TutorError("tutor_unavailable", 502)
    if res.status_code == 402:
        log.error("Saldo akun DeepSeek tidak cukup (status 402).")
        raise TutorError("tutor_unavailable", 502)
    if not res.is_success:
        log.warning("DeepSeek error (status %s)", res.status_code)
        raise TutorError("tutor_unavailable", 502)

    try:
        content = res.json()["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError):
        log.warning("Respons DeepSeek tidak sesuai format")
        raise TutorError("tutor_unavailable", 502) from None
    if not isinstance(content, str) or not content.strip():
        raise TutorError("tutor_unavailable", 502)
    return content
