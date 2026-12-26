"""Add persistent Passenger Safety video, detection, alert, and evacuation tables."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "20261014_0004"
down_revision = "20261007_0003"
branch_labels = None
depends_on = None
JSONB = postgresql.JSONB(astext_type=sa.Text())


def upgrade() -> None:
    op.create_table(
        "ps_videos",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("original_filename", sa.String(255), nullable=False),
        sa.Column("stored_filename", sa.String(255), nullable=False, unique=True),
        sa.Column("input_path", sa.Text(), nullable=False),
        sa.Column("output_path", sa.Text()),
        sa.Column("content_type", sa.String(100), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("progress_pct", sa.Float(), nullable=False),
        sa.Column("error_message", sa.Text()),
        sa.Column("model_status", JSONB, nullable=False),
        sa.Column("summary", JSONB, nullable=False),
        sa.Column("uploaded_by", sa.String(100), nullable=False),
        sa.Column("camera_code", sa.String(80)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True)),
        sa.Column("completed_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("status IN ('PENDING','PROCESSING','COMPLETED','FAILED')", name="ck_ps_video_status"),
        sa.CheckConstraint("progress_pct >= 0 AND progress_pct <= 100", name="ck_ps_video_progress"),
    )
    for column in ("status", "uploaded_by", "camera_code", "created_at"):
        op.create_index(f"ix_ps_videos_{column}", "ps_videos", [column])

    op.create_table(
        "ps_detections",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("video_id", sa.String(36), sa.ForeignKey("ps_videos.id", ondelete="CASCADE"), nullable=False),
        sa.Column("detector", sa.String(30), nullable=False),
        sa.Column("class_name", sa.String(120), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("frame_number", sa.Integer(), nullable=False),
        sa.Column("timestamp_seconds", sa.Float(), nullable=False),
        sa.Column("bbox", JSONB, nullable=False),
        sa.Column("track_id", sa.Integer()),
        sa.CheckConstraint("confidence >= 0 AND confidence <= 1", name="ck_ps_detection_confidence"),
    )
    for column in ("video_id", "detector", "class_name", "timestamp_seconds", "track_id"):
        op.create_index(f"ix_ps_detections_{column}", "ps_detections", [column])

    op.create_table(
        "ps_person_tracks",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("video_id", sa.String(36), sa.ForeignKey("ps_videos.id", ondelete="CASCADE"), nullable=False),
        sa.Column("track_id", sa.Integer(), nullable=False),
        sa.Column("frame_number", sa.Integer(), nullable=False),
        sa.Column("timestamp_seconds", sa.Float(), nullable=False),
        sa.Column("bbox", JSONB, nullable=False),
        sa.Column("life_jacket_status", sa.String(30), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
    )
    op.create_index("ix_ps_person_tracks_video_id", "ps_person_tracks", ["video_id"])
    op.create_index("ix_ps_person_tracks_life_jacket_status", "ps_person_tracks", ["life_jacket_status"])
    op.create_index("ix_ps_track_video_track_frame", "ps_person_tracks", ["video_id", "track_id", "frame_number"], unique=True)

    op.create_table(
        "ps_incidents",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("video_id", sa.String(36), sa.ForeignKey("ps_videos.id", ondelete="SET NULL")),
        sa.Column("incident_type", sa.String(50), nullable=False),
        sa.Column("severity", sa.String(20), nullable=False),
        sa.Column("confidence", sa.Float()),
        sa.Column("timestamp_seconds", sa.Float()),
        sa.Column("camera_code", sa.String(80)),
        sa.Column("zone_code", sa.String(80)),
        sa.Column("status", sa.String(30), nullable=False),
        sa.Column("details", JSONB, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    for column in ("video_id", "incident_type", "severity", "camera_code", "zone_code", "status", "created_at"):
        op.create_index(f"ix_ps_incidents_{column}", "ps_incidents", [column])

    op.create_table(
        "ps_alerts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("incident_id", sa.String(36), sa.ForeignKey("ps_incidents.id", ondelete="SET NULL")),
        sa.Column("alert_type", sa.String(50), nullable=False),
        sa.Column("severity", sa.String(20), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("acknowledged", sa.Boolean(), nullable=False),
        sa.Column("acknowledged_by", sa.String(100)),
        sa.Column("acknowledged_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    for column in ("incident_id", "alert_type", "severity", "acknowledged", "created_at"):
        op.create_index(f"ix_ps_alerts_{column}", "ps_alerts", [column])

    op.create_table(
        "ps_vessel_layouts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("vessel_code", sa.String(100), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("deck_code", sa.String(80), nullable=False),
        sa.Column("graph", JSONB, nullable=False),
        sa.Column("camera_zones", JSONB, nullable=False),
        sa.Column("approved_procedure_reference", sa.Text()),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    for column in ("vessel_code", "deck_code", "active"):
        op.create_index(f"ix_ps_vessel_layouts_{column}", "ps_vessel_layouts", [column])

    op.create_table(
        "ps_evacuation_routes",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("layout_id", sa.String(36), sa.ForeignKey("ps_vessel_layouts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_node", sa.String(100), nullable=False),
        sa.Column("destination_node", sa.String(100), nullable=False),
        sa.Column("path", JSONB, nullable=False),
        sa.Column("distance", sa.Float(), nullable=False),
        sa.Column("blocked_nodes", JSONB, nullable=False),
        sa.Column("advisory_warning", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ps_evacuation_routes_layout_id", "ps_evacuation_routes", ["layout_id"])
    op.create_index("ix_ps_evacuation_routes_created_at", "ps_evacuation_routes", ["created_at"])

    op.create_table(
        "ps_evacuation_events",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("layout_id", sa.String(36), sa.ForeignKey("ps_vessel_layouts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("route_id", sa.String(36), sa.ForeignKey("ps_evacuation_routes.id", ondelete="SET NULL")),
        sa.Column("incident_id", sa.String(36), sa.ForeignKey("ps_incidents.id", ondelete="SET NULL")),
        sa.Column("requested_by", sa.String(100), nullable=False),
        sa.Column("hazard_nodes", JSONB, nullable=False),
        sa.Column("status", sa.String(30), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    for column in ("layout_id", "route_id", "incident_id", "created_at"):
        op.create_index(f"ix_ps_evacuation_events_{column}", "ps_evacuation_events", [column])


def downgrade() -> None:
    op.drop_table("ps_evacuation_events")
    op.drop_table("ps_evacuation_routes")
    op.drop_table("ps_vessel_layouts")
    op.drop_table("ps_alerts")
    op.drop_table("ps_incidents")
    op.drop_table("ps_person_tracks")
    op.drop_table("ps_detections")
    op.drop_table("ps_videos")
