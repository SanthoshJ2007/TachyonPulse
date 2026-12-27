"""Environment-backed application configuration."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables and an optional .env file."""

    app_name: str = "TachyonPulse API"
    app_env: str = "development"
    database_url: SecretStr = SecretStr(
        "mysql+pymysql://tachyonpulse:change-me@127.0.0.1:3306/tachyonpulse"
    )
    profiling_target_root: Path = Path(__file__).resolve().parents[2] / "workloads"
    profiling_output_root: Path = Path(__file__).resolve().parents[2] / "var" / "profiles"
    profiling_timeout_grace_seconds: int = Field(default=15, ge=1, le=120)

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return the process-wide settings instance."""

    return Settings()
