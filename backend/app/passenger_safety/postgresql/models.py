"""Passenger Safety models stored in the shared Supabase PostgreSQL database."""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, CheckConstraint, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db.base import Base
from backend.app.db.models import JSON_TYPE, SafetyEvent, utcnow


def new_id() -> str:
    return str(uuid4())


class SafetyVideo(Base):
    __tablename__ = "ps_videos"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    original_filename: Mapped[str] = mapped_column(String(255))
    stored_filename: Mapped[str] = mapped_column(String(255), unique=True)
    input_path: Mapped[str] = mapped_column(Text)
    output_path: Mapped[str | None] = mapped_column(Text)
    content_type: Mapped[str] = mapped_column(String(100))
    size_bytes: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="PENDING", index=True)
    progress_pct: Mapped[float] = mapped_column(Float, default=0)
    error_message: Mapped[str | None] = mapped_column(Text)
    model_status: Mapped[dict] = mapped_column(JSON_TYPE, default=dict)
    summary: Mapped[dict] = mapped_column(JSON_TYPE, default=dict)
    uploaded_by: Mapped[str] = mapped_column(String(100), index=True)
    camera_code: Mapped[str | None] = mapped_column(String(80), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    detections: Mapped[list["SafetyDetection"]] = relationship(cascade="all, delete-orphan", back_populates="video")
    tracks: Mapped[list["PersonTrack"]] = relationship(cascade="all, delete-orphan", back_populates="video")
    __table_args__ = (
        CheckConstraint("status IN ('PENDING','PROCESSING','COMPLETED','FAILED')", name="ck_ps_video_status"),
        CheckConstraint("progress_pct >= 0 AND progress_pct <= 100", name="ck_ps_video_progress"),
    )


class SafetyDetection(Base):
    __tablename__ = "ps_detections"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    video_id: Mapped[str] = mapped_column(ForeignKey("ps_videos.id", ondelete="CASCADE"), index=True)
    detector: Mapped[str] = mapped_column(String(30), index=True)
    class_name: Mapped[str] = mapped_column(String(120), index=True)
    confidence: Mapped[float] = mapped_column(Float)
    frame_number: Mapped[int] = mapped_column(Integer)
    timestamp_seconds: Mapped[float] = mapped_column(Float, index=True)
    bbox: Mapped[dict] = mapped_column(JSON_TYPE)
    track_id: Mapped[int | None] = mapped_column(Integer, index=True)
    video: Mapped[SafetyVideo] = relationship(back_populates="detections")
    __table_args__ = (CheckConstraint("confidence >= 0 AND confidence <= 1", name="ck_ps_detection_confidence"),)


class PersonTrack(Base):
    __tablename__ = "ps_person_tracks"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    video_id: Mapped[str] = mapped_column(ForeignKey("ps_videos.id", ondelete="CASCADE"), index=True)
    track_id: Mapped[int] = mapped_column(Integer)
    frame_number: Mapped[int] = mapped_column(Integer)
    timestamp_seconds: Mapped[float] = mapped_column(Float)
    bbox: Mapped[dict] = mapped_column(JSON_TYPE)
    life_jacket_status: Mapped[str] = mapped_column(String(30), index=True)
    confidence: Mapped[float] = mapped_column(Float)
    video: Mapped[SafetyVideo] = relationship(back_populates="tracks")
    __table_args__ = (Index("ix_ps_track_video_track_frame", "video_id", "track_id", "frame_number", unique=True),)


class SafetyIncident(Base):
    __tablename__ = "ps_incidents"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    video_id: Mapped[str | None] = mapped_column(ForeignKey("ps_videos.id", ondelete="SET NULL"), index=True)
    incident_type: Mapped[str] = mapped_column(String(50), index=True)
    severity: Mapped[str] = mapped_column(String(20), index=True)
    confidence: Mapped[float | None] = mapped_column(Float)
    timestamp_seconds: Mapped[float | None] = mapped_column(Float)
    camera_code: Mapped[str | None] = mapped_column(String(80), index=True)
    zone_code: Mapped[str | None] = mapped_column(String(80), index=True)
    status: Mapped[str] = mapped_column(String(30), default="AI_DETECTED", index=True)
    details: Mapped[dict] = mapped_column(JSON_TYPE, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class SafetyAlert(Base):
    __tablename__ = "ps_alerts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    incident_id: Mapped[str | None] = mapped_column(ForeignKey("ps_incidents.id", ondelete="SET NULL"), index=True)
    alert_type: Mapped[str] = mapped_column(String(50), index=True)
    severity: Mapped[str] = mapped_column(String(20), index=True)
    message: Mapped[str] = mapped_column(Text)
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    acknowledged_by: Mapped[str | None] = mapped_column(String(100))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class VesselLayout(Base):
    __tablename__ = "ps_vessel_layouts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    vessel_code: Mapped[str] = mapped_column(String(100), index=True)
    name: Mapped[str] = mapped_column(String(160))
    deck_code: Mapped[str] = mapped_column(String(80), index=True)
    graph: Mapped[dict] = mapped_column(JSON_TYPE)
    camera_zones: Mapped[dict] = mapped_column(JSON_TYPE, default=dict)
    approved_procedure_reference: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class EvacuationRoute(Base):
    __tablename__ = "ps_evacuation_routes"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    layout_id: Mapped[str] = mapped_column(ForeignKey("ps_vessel_layouts.id", ondelete="CASCADE"), index=True)
    source_node: Mapped[str] = mapped_column(String(100))
    destination_node: Mapped[str] = mapped_column(String(100))
    path: Mapped[list] = mapped_column(JSON_TYPE)
    distance: Mapped[float] = mapped_column(Float)
    blocked_nodes: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    advisory_warning: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class EvacuationEvent(Base):
    __tablename__ = "ps_evacuation_events"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    layout_id: Mapped[str] = mapped_column(ForeignKey("ps_vessel_layouts.id", ondelete="CASCADE"), index=True)
    route_id: Mapped[str | None] = mapped_column(ForeignKey("ps_evacuation_routes.id", ondelete="SET NULL"), index=True)
    incident_id: Mapped[str | None] = mapped_column(ForeignKey("ps_incidents.id", ondelete="SET NULL"), index=True)
    requested_by: Mapped[str] = mapped_column(String(100))
    hazard_nodes: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    status: Mapped[str] = mapped_column(String(30), default="ADVISORY")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


# Existing normalized event-detail tables retained for compatibility with the
# original image-inference and audit contracts.
class PersonDetectionEvent(Base):
    __tablename__ = "mx_person_detection_events"
    event_id: Mapped[str] = mapped_column(ForeignKey("mx_safety_events.id", ondelete="CASCADE"), primary_key=True)
    detection_count: Mapped[int] = mapped_column(Integer)
    image_width: Mapped[int] = mapped_column(Integer)
    image_height: Mapped[int] = mapped_column(Integer)
    confidence_threshold: Mapped[float] = mapped_column(Float)
    detections: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    event: Mapped[SafetyEvent] = relationship()


class FireSmokeEvent(Base):
    __tablename__ = "mx_fire_smoke_events"
    event_id: Mapped[str] = mapped_column(ForeignKey("mx_safety_events.id", ondelete="CASCADE"), primary_key=True)
    hazard_detected: Mapped[bool] = mapped_column(Boolean)
    detection_count: Mapped[int] = mapped_column(Integer)
    image_width: Mapped[int] = mapped_column(Integer)
    image_height: Mapped[int] = mapped_column(Integer)
    confidence_threshold: Mapped[float] = mapped_column(Float)
    detections: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    event: Mapped[SafetyEvent] = relationship()


class LifeJacketEvent(Base):
    __tablename__ = "mx_life_jacket_events"
    event_id: Mapped[str] = mapped_column(ForeignKey("mx_safety_events.id", ondelete="CASCADE"), primary_key=True)
    detection_count: Mapped[int] = mapped_column(Integer)
    compliant_count: Mapped[int] = mapped_column(Integer)
    noncompliant_count: Mapped[int] = mapped_column(Integer)
    image_width: Mapped[int] = mapped_column(Integer)
    image_height: Mapped[int] = mapped_column(Integer)
    confidence_threshold: Mapped[float] = mapped_column(Float)
    detections: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    event: Mapped[SafetyEvent] = relationship()


class SafetyRiskAssessment(Base):
    __tablename__ = "mx_safety_risk_assessments"
    event_id: Mapped[str] = mapped_column(ForeignKey("mx_safety_events.id", ondelete="CASCADE"), primary_key=True)
    task_type: Mapped[str] = mapped_column(String(30), index=True)
    risk_class: Mapped[str | None] = mapped_column(String(80), index=True)
    risk_score: Mapped[float | None] = mapped_column(Float)
    confidence: Mapped[float | None] = mapped_column(Float)
    feature_order: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    input_features: Mapped[dict] = mapped_column(JSON_TYPE, default=dict)
    event: Mapped[SafetyEvent] = relationship()


__all__ = [
    "EvacuationEvent", "EvacuationRoute", "FireSmokeEvent", "LifeJacketEvent",
    "PersonDetectionEvent", "PersonTrack", "SafetyAlert", "SafetyDetection",
    "SafetyIncident", "SafetyRiskAssessment", "SafetyVideo", "VesselLayout",
]
