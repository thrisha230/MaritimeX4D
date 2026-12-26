from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(PROJECT_ROOT / "backend" / ".env", PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8", extra="ignore", case_sensitive=False,
    )
    project_name: str = "MaritimeX 4D"
    app_version: str = "1.0.0"
    environment: str = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str | None = None
    jwt_secret_key: str = Field(default="", repr=False)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(default=30, ge=1, le=1440)
    local_development_auth_bypass: bool = False
    development_permissive_gmail_login: bool = False
    local_development_auth_username: str = ""
    local_development_default_role: str = "CAPTAIN"
    frontend_origins: Annotated[list[str], NoDecode] = [
        "http://localhost:3000", "http://127.0.0.1:3000",
        "http://localhost:5173", "http://127.0.0.1:5173",
        "https://maritime-x4-d-eight.vercel.app",
    ]
    model_artifact_root: Path = PROJECT_ROOT / "backend" / "model_artifacts"
    data_root: Path = PROJECT_ROOT / "backend" / "data"
    passenger_safety_storage_root: Path = PROJECT_ROOT / "backend" / "data" / "passenger_safety"
    passenger_safety_max_upload_mb: int = Field(default=500, ge=1, le=5000)
    # Hosted inference is billed per request. Sampling every frame can burn
    # through a Roboflow allowance before even a short clip finishes; at the
    # default 15-frame interval a 30 FPS video is analysed about twice/second.
    passenger_safety_frame_stride: int = Field(default=15, ge=1, le=120)
    fire_smoke_frame_stride: int = Field(default=30, ge=1, le=240)
    # Limit inference payloads and annotated preview frame rate. The source is
    # still scanned at its native FPS, so timestamps and clip duration remain
    # accurate while model transfer and double-encoding work are much smaller.
    passenger_safety_inference_max_dimension: int = Field(default=480, ge=320, le=3840)
    passenger_safety_output_fps: float = Field(default=10.0, ge=1, le=60)
    passenger_safety_detection_confidence: float = Field(default=0.35, ge=0, le=1)
    passenger_safety_track_activation_threshold: float = Field(default=0.25, ge=0, le=1)
    passenger_safety_lost_track_buffer: int = Field(default=30, ge=1, le=600)
    life_jacket_smoothing_window: int = Field(default=7, ge=1, le=120)
    life_jacket_smoothing_min_observations: int = Field(default=3, ge=1, le=120)
    life_jacket_smoothing_consensus_ratio: float = Field(default=0.6, ge=0.5, le=1)
    fire_smoke_temporal_frames: int = Field(default=3, ge=1, le=120)
    roboflow_api_key: str = Field(default="", repr=False)
    roboflow_fire_smoke_api_key: str = Field(default="", repr=False)
    roboflow_inference_url: str = "http://127.0.0.1:9001"
    roboflow_inference_mode: str = "local"
    life_jacket_model_id: str = ""
    fire_smoke_model_id: str = ""
    life_jacket_wearing_classes: Annotated[list[str], NoDecode] = [
        "wearing life jacket", "person wearing life jacket", "life_jacket",
    ]
    life_jacket_not_wearing_classes: Annotated[list[str], NoDecode] = [
        "not wearing life jacket", "person not wearing life jacket", "no_life_jacket",
    ]

    @field_validator("frontend_origins", mode="before")
    @classmethod
    def parse_origins(cls, value: object) -> object:
        if not isinstance(value, str):
            return value
        value = value.strip()
        return json.loads(value) if value.startswith("[") else [item.strip() for item in value.split(",") if item.strip()]

    @field_validator("life_jacket_wearing_classes", "life_jacket_not_wearing_classes", mode="before")
    @classmethod
    def parse_class_names(cls, value: object) -> object:
        if not isinstance(value, str):
            return value
        value = value.strip()
        return json.loads(value) if value.startswith("[") else [item.strip() for item in value.split(",") if item.strip()]

    @field_validator("database_url")
    @classmethod
    def require_postgresql(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        supported = ("postgresql://", "postgresql+psycopg://", "postgresql+psycopg2://", "sqlite://", "sqlite:///")
        if not value.startswith(supported):
            raise ValueError("DATABASE_URL must use PostgreSQL or SQLite")
        return value

    @field_validator("model_artifact_root", "data_root", "passenger_safety_storage_root", mode="before")
    @classmethod
    def resolve_path(cls, value: object) -> object:
        if isinstance(value, str):
            path = Path(value)
            return path if path.is_absolute() else PROJECT_ROOT / path
        return value

    @model_validator(mode="after")
    def validate_local_development_auth(self) -> "Settings":
        if self.life_jacket_smoothing_min_observations > self.life_jacket_smoothing_window:
            raise ValueError("LIFE_JACKET_SMOOTHING_MIN_OBSERVATIONS cannot exceed LIFE_JACKET_SMOOTHING_WINDOW")
        if not self.local_development_auth_bypass:
            return self
        if self.environment.casefold() != "development":
            raise ValueError("LOCAL_DEVELOPMENT_AUTH_BYPASS is allowed only in development")
        if not self.local_development_auth_username.strip():
            raise ValueError("LOCAL_DEVELOPMENT_AUTH_USERNAME is required when the local bypass is enabled")
        if not self.local_development_default_role.strip():
            raise ValueError("LOCAL_DEVELOPMENT_DEFAULT_ROLE is required when the local bypass is enabled")
        return self

    @property
    def jwt_configured(self) -> bool:
        return len(self.jwt_secret_key) >= 32


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
