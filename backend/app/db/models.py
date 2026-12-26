from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, Float, ForeignKey, Index, String, Table, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from backend.app.db.base import Base


JSON_TYPE = JSON().with_variant(JSONB, "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


user_roles = Table(
    "mx_user_roles", Base.metadata,
    Column("user_id", String(36), ForeignKey("mx_users.id", ondelete="CASCADE"), primary_key=True),
    Column("role_id", String(36), ForeignKey("mx_roles.id", ondelete="CASCADE"), primary_key=True),
)


class User(Base):
    __tablename__ = "mx_users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    username: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    roles: Mapped[list["Role"]] = relationship(secondary=user_roles, back_populates="users", lazy="selectin")


class Role(Base):
    __tablename__ = "mx_roles"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    name: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    users: Mapped[list[User]] = relationship(secondary=user_roles, back_populates="roles")


class ModelRegistry(Base):
    __tablename__ = "mx_model_registry"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    domain: Mapped[str] = mapped_column(String(40), index=True)
    task: Mapped[str] = mapped_column(String(80), index=True)
    version: Mapped[str] = mapped_column(String(100))
    algorithm: Mapped[str] = mapped_column(String(100))
    artifact_sha256: Mapped[str] = mapped_column(String(64))
    metadata_json: Mapped[dict] = mapped_column(JSON_TYPE, default=dict)
    active: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (Index("ix_mx_model_registry_domain_task_active", "domain", "task", "active"),)


class InferenceRecord(Base):
    __tablename__ = "mx_logistics_inference_records"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    task: Mapped[str] = mapped_column(String(80), index=True)
    subject_id: Mapped[str | None] = mapped_column(String(100), index=True)
    model_or_method: Mapped[str] = mapped_column(String(100))
    model_version: Mapped[str | None] = mapped_column(String(100))
    input_snapshot: Mapped[dict] = mapped_column(JSON_TYPE)
    result: Mapped[dict] = mapped_column(JSON_TYPE)
    validation: Mapped[dict] = mapped_column(JSON_TYPE, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    __table_args__ = (Index("ix_mx_logistics_task_subject_created", "task", "subject_id", "created_at"),)


class SafetyEvent(Base):
    __tablename__ = "mx_safety_events"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    event_type: Mapped[str] = mapped_column(String(80), index=True)
    severity: Mapped[str | None] = mapped_column(String(30))
    camera_code: Mapped[str | None] = mapped_column(String(80), index=True)
    media_reference: Mapped[str | None] = mapped_column(Text)
    model_version: Mapped[str | None] = mapped_column(String(100))
    result: Mapped[dict] = mapped_column(JSON_TYPE)
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    __table_args__ = (
        CheckConstraint("severity IS NULL OR severity IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_mx_safety_severity"),
        Index("ix_mx_safety_event_type_created", "event_type", "created_at"),
    )
