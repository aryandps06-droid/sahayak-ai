from __future__ import annotations

import secrets
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"

SUPPORTED_GEMINI_MODELS = (
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash",
    "gemini-1.5-pro",
)


def _is_usable_api_key(value: str) -> bool:
    key = value.strip()
    if not key:
        return False
    upper = key.upper()
    if upper.startswith("YOUR_GEMINI_API_KEY") or upper in {
        "YOUR_API_KEY",
        "REPLACE_ME",
        "CHANGE_ME",
    }:
        return False
    return True


def _split_api_keys(raw: str) -> List[str]:
    if not raw:
        return []
    normalized = raw.replace("\n", ",").replace(";", ",")
    return [part.strip() for part in normalized.split(",") if part.strip()]


class Settings(BaseSettings):
    """Application settings loaded strictly from environment / backend/.env."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="allow",
    )

    gemini_api_key: str = ""
    gemini_api_keys: str = ""
    gemini_api_key_1: str = ""
    gemini_api_key_2: str = ""
    gemini_api_key_3: str = ""
    gemini_api_key_4: str = ""
    gemini_api_key_5: str = ""
    gemini_api_key_6: str = ""
    gemini_api_key_7: str = ""
    gemini_api_key_8: str = ""
    gemini_api_key_9: str = ""
    gemini_api_key_10: str = ""
    gemini_model: str = "gemini-2.5-flash"
    database_url: str = f"sqlite:///{(BASE_DIR / 'sahayak.db').as_posix()}"
    auth_secret: str = secrets.token_hex(32)
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174"
    cors_origin_regex: str = r"https://.*\.vercel\.app|https://.*\.github\.io"
    max_upload_bytes: int = 10 * 1024 * 1024  # 10 MB
    upload_dir: str = str(BASE_DIR / "uploads")
    rate_limit_requests: int = 40
    rate_limit_window_seconds: int = 60

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def gemini_api_key_list(self) -> List[str]:
        raw_candidates: List[str] = []
        raw_candidates.extend(_split_api_keys(self.gemini_api_key))
        raw_candidates.extend(_split_api_keys(self.gemini_api_keys))

        numbered_slots: dict[int, str] = {}
        for idx in range(1, 11):
            val = getattr(self, f"gemini_api_key_{idx}", "")
            if isinstance(val, str):
                numbered_slots[idx] = val

        extra_fields = self.model_extra or {}
        for field_name, val in extra_fields.items():
            lower_name = str(field_name).lower()
            if lower_name.startswith("gemini_api_key_"):
                suffix = lower_name[len("gemini_api_key_"):]
                if suffix.isdigit():
                    numbered_slots[int(suffix)] = str(val or "")

        for idx in sorted(numbered_slots):
            raw_candidates.extend(_split_api_keys(numbered_slots[idx]))

        seen = set()
        keys: List[str] = []
        for candidate in raw_candidates:
            if _is_usable_api_key(candidate) and candidate not in seen:
                seen.add(candidate)
                keys.append(candidate)
        return keys

    @property
    def has_valid_gemini_key(self) -> bool:
        return bool(self.gemini_api_key_list)

    @property
    def is_model_supported(self) -> bool:
        model = self.gemini_model.strip()
        if not model or model == "YOUR_SUPPORTED_GEMINI_MODEL":
            return False
        return model in SUPPORTED_GEMINI_MODELS or model.startswith("gemini-")


settings = Settings()
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
