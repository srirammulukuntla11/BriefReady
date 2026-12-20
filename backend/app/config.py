"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for BriefReady backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-3.5-flash-lite", alias="GEMINI_MODEL")
    gemini_fallback_models_raw: str = Field(
        default="gemini-3.1-flash-lite,gemini-flash-lite-latest",
        alias="GEMINI_FALLBACK_MODELS",
    )
    allowed_origins_raw: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="ALLOWED_ORIGINS",
    )
    request_timeout_seconds: float = Field(default=30.0, alias="REQUEST_TIMEOUT_SECONDS")
    max_output_tokens: int = Field(default=4096, alias="MAX_OUTPUT_TOKENS")

    @property
    def fallback_models(self) -> List[str]:
        """Parse optional comma-separated fallback Gemini models used on 503 spikes."""
        return [
            m.strip()
            for m in self.gemini_fallback_models_raw.split(",")
            if m.strip() and m.strip() != self.gemini_model.strip()
        ]

    @property
    def allowed_origins(self) -> List[str]:
        """Parse comma-separated CORS origins, ignoring empty values."""
        return [
            origin.strip().rstrip("/")
            for origin in self.allowed_origins_raw.split(",")
            if origin.strip()
        ]

    @property
    def ai_configured(self) -> bool:
        """Return True when a non-empty Gemini API key is configured."""
        return bool(self.gemini_api_key and self.gemini_api_key.strip())


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
