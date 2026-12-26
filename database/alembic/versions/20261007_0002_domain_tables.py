"""Add normalized Logistics and Passenger Safety domain tables.

Revision ID: 20261007_0002
Revises: 20261007_0001
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "20261007_0002"
down_revision = "20261007_0001"
branch_labels = None
depends_on = None


JSONB = postgresql.JSONB(astext_type=sa.Text())


def upgrade() -> None:
    op.create_table(
        "mx_eta_predictions",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("vessel_id", sa.String(100), nullable=False),
        sa.Column("predicted_transit_hours", sa.Float(), nullable=False),
        sa.Column("predicted_eta", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("predicted_transit_hours >= 0", name="ck_mx_eta_transit_nonnegative"),
    )
    op.create_index("ix_mx_eta_predictions_vessel_id", "mx_eta_predictions", ["vessel_id"])
    op.create_index("ix_mx_eta_predictions_predicted_eta", "mx_eta_predictions", ["predicted_eta"])

    op.create_table(
        "mx_historical_delay_predictions",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("vessel_id", sa.String(100), nullable=False),
        sa.Column("predicted_delay_hours", sa.Float(), nullable=False),
        sa.Column("interpretation", sa.Text(), nullable=False),
        sa.CheckConstraint("predicted_delay_hours >= 0", name="ck_mx_historical_delay_nonnegative"),
    )
    op.create_index("ix_mx_historical_delay_predictions_vessel_id", "mx_historical_delay_predictions", ["vessel_id"])

    op.create_table(
        "mx_congestion_predictions",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("port_id", sa.String(100), nullable=False),
        sa.Column("congestion_class", sa.String(50), nullable=False),
        sa.Column("confidence", sa.Float()),
        sa.Column("vessels_waiting", sa.Float(), nullable=False),
        sa.Column("occupancy_pct", sa.Float(), nullable=False),
        sa.Column("queue_pressure", sa.Float(), nullable=False),
        sa.Column("recommended_action", sa.Text(), nullable=False),
        sa.CheckConstraint("confidence IS NULL OR (confidence >= 0 AND confidence <= 1)", name="ck_mx_congestion_confidence"),
        sa.CheckConstraint("occupancy_pct >= 0 AND occupancy_pct <= 100", name="ck_mx_congestion_occupancy"),
    )
    op.create_index("ix_mx_congestion_predictions_port_id", "mx_congestion_predictions", ["port_id"])
    op.create_index("ix_mx_congestion_predictions_congestion_class", "mx_congestion_predictions", ["congestion_class"])

    op.create_table(
        "mx_delay_actions",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("vessel_id", sa.String(100)),
        sa.Column("action_class", sa.String(30), nullable=False),
        sa.Column("rule_score", sa.Integer(), nullable=False),
        sa.Column("queue_pressure", sa.Float(), nullable=False),
        sa.Column("relevant_factors", JSONB, nullable=False),
        sa.Column("recommended_action", sa.Text(), nullable=False),
        sa.CheckConstraint("rule_score >= 0", name="ck_mx_delay_action_score_nonnegative"),
    )
    op.create_index("ix_mx_delay_actions_vessel_id", "mx_delay_actions", ["vessel_id"])
    op.create_index("ix_mx_delay_actions_action_class", "mx_delay_actions", ["action_class"])

    op.create_table(
        "mx_berth_allocations",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("port_id", sa.String(100), nullable=False),
        sa.Column("feasible", sa.Boolean(), nullable=False),
        sa.Column("recommended_berth", sa.String(100)),
        sa.Column("alternatives", JSONB, nullable=False),
        sa.Column("constraint_checks", JSONB, nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
    )
    op.create_index("ix_mx_berth_allocations_port_id", "mx_berth_allocations", ["port_id"])
    op.create_index("ix_mx_berth_allocations_feasible", "mx_berth_allocations", ["feasible"])
    op.create_index("ix_mx_berth_allocations_recommended_berth", "mx_berth_allocations", ["recommended_berth"])

    op.create_table(
        "mx_collision_assessments",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("own_vessel_id", sa.String(100), nullable=False),
        sa.Column("target_vessel_id", sa.String(100), nullable=False),
        sa.Column("separation_nm", sa.Float(), nullable=False),
        sa.Column("cpa_nm", sa.Float(), nullable=False),
        sa.Column("tcpa_minutes", sa.Float()),
        sa.Column("relative_speed_knots", sa.Float(), nullable=False),
        sa.Column("risk_category", sa.String(20), nullable=False),
        sa.Column("encounter_state", sa.String(40), nullable=False),
        sa.CheckConstraint("separation_nm >= 0", name="ck_mx_collision_separation_nonnegative"),
        sa.CheckConstraint("cpa_nm >= 0", name="ck_mx_collision_cpa_nonnegative"),
        sa.CheckConstraint("risk_category IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_mx_collision_risk"),
    )
    op.create_index("ix_mx_collision_assessments_own_vessel_id", "mx_collision_assessments", ["own_vessel_id"])
    op.create_index("ix_mx_collision_assessments_target_vessel_id", "mx_collision_assessments", ["target_vessel_id"])
    op.create_index("ix_mx_collision_assessments_cpa_nm", "mx_collision_assessments", ["cpa_nm"])
    op.create_index("ix_mx_collision_assessments_risk_category", "mx_collision_assessments", ["risk_category"])

    op.create_table(
        "mx_collision_avoidance_results",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("own_vessel_id", sa.String(100), nullable=False),
        sa.Column("target_vessel_id", sa.String(100), nullable=False),
        sa.Column("original_course_degrees", sa.Float(), nullable=False),
        sa.Column("original_speed_knots", sa.Float(), nullable=False),
        sa.Column("original_cpa_nm", sa.Float(), nullable=False),
        sa.Column("original_tcpa_minutes", sa.Float()),
        sa.Column("original_risk", sa.String(20), nullable=False),
        sa.Column("recommended_course_degrees", sa.Float(), nullable=False),
        sa.Column("recommended_speed_knots", sa.Float(), nullable=False),
        sa.Column("new_cpa_nm", sa.Float(), nullable=False),
        sa.Column("new_tcpa_minutes", sa.Float()),
        sa.Column("new_risk", sa.String(20), nullable=False),
        sa.Column("recommended_maneuver", JSONB, nullable=False),
        sa.Column("alternatives", JSONB, nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.CheckConstraint("original_cpa_nm >= 0 AND new_cpa_nm >= 0", name="ck_mx_avoidance_cpa_nonnegative"),
        sa.CheckConstraint("original_risk IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_mx_avoidance_original_risk"),
        sa.CheckConstraint("new_risk IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_mx_avoidance_new_risk"),
    )
    op.create_index("ix_mx_collision_avoidance_results_own_vessel_id", "mx_collision_avoidance_results", ["own_vessel_id"])
    op.create_index("ix_mx_collision_avoidance_results_target_vessel_id", "mx_collision_avoidance_results", ["target_vessel_id"])
    op.create_index("ix_mx_collision_avoidance_results_new_risk", "mx_collision_avoidance_results", ["new_risk"])

    op.create_table(
        "mx_route_optimizations",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("vessel_id", sa.String(100)),
        sa.Column("origin", sa.String(100), nullable=False),
        sa.Column("destination", sa.String(100), nullable=False),
        sa.Column("routes", JSONB, nullable=False),
        sa.Column("best_weights", JSONB, nullable=False),
    )
    op.create_index("ix_mx_route_optimizations_vessel_id", "mx_route_optimizations", ["vessel_id"])
    op.create_index("ix_mx_route_optimizations_origin", "mx_route_optimizations", ["origin"])
    op.create_index("ix_mx_route_optimizations_destination", "mx_route_optimizations", ["destination"])

    op.create_table(
        "mx_decision_support_results",
        sa.Column("inference_id", sa.String(36), sa.ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("vessel_id", sa.String(100), nullable=False),
        sa.Column("port_id", sa.String(100), nullable=False),
        sa.Column("origin", sa.String(100), nullable=False),
        sa.Column("destination", sa.String(100), nullable=False),
        sa.Column("recommendations", JSONB, nullable=False),
        sa.Column("component_status", JSONB, nullable=False),
    )
    op.create_index("ix_mx_decision_support_results_vessel_id", "mx_decision_support_results", ["vessel_id"])
    op.create_index("ix_mx_decision_support_results_port_id", "mx_decision_support_results", ["port_id"])

    op.create_table(
        "mx_person_detection_events",
        sa.Column("event_id", sa.String(36), sa.ForeignKey("mx_safety_events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("detection_count", sa.Integer(), nullable=False),
        sa.Column("image_width", sa.Integer(), nullable=False),
        sa.Column("image_height", sa.Integer(), nullable=False),
        sa.Column("confidence_threshold", sa.Float(), nullable=False),
        sa.Column("detections", JSONB, nullable=False),
        sa.CheckConstraint("detection_count >= 0", name="ck_mx_person_detection_count"),
        sa.CheckConstraint("image_width > 0 AND image_height > 0", name="ck_mx_person_image_size"),
        sa.CheckConstraint("confidence_threshold >= 0 AND confidence_threshold <= 1", name="ck_mx_person_confidence"),
    )

    op.create_table(
        "mx_fire_smoke_events",
        sa.Column("event_id", sa.String(36), sa.ForeignKey("mx_safety_events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("hazard_detected", sa.Boolean(), nullable=False),
        sa.Column("detection_count", sa.Integer(), nullable=False),
        sa.Column("image_width", sa.Integer(), nullable=False),
        sa.Column("image_height", sa.Integer(), nullable=False),
        sa.Column("confidence_threshold", sa.Float(), nullable=False),
        sa.Column("detections", JSONB, nullable=False),
        sa.CheckConstraint("detection_count >= 0", name="ck_mx_fire_smoke_detection_count"),
        sa.CheckConstraint("image_width > 0 AND image_height > 0", name="ck_mx_fire_smoke_image_size"),
        sa.CheckConstraint("confidence_threshold >= 0 AND confidence_threshold <= 1", name="ck_mx_fire_smoke_confidence"),
    )
    op.create_index("ix_mx_fire_smoke_events_hazard_detected", "mx_fire_smoke_events", ["hazard_detected"])

    op.create_table(
        "mx_life_jacket_events",
        sa.Column("event_id", sa.String(36), sa.ForeignKey("mx_safety_events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("detection_count", sa.Integer(), nullable=False),
        sa.Column("compliant_count", sa.Integer(), nullable=False),
        sa.Column("noncompliant_count", sa.Integer(), nullable=False),
        sa.Column("image_width", sa.Integer(), nullable=False),
        sa.Column("image_height", sa.Integer(), nullable=False),
        sa.Column("confidence_threshold", sa.Float(), nullable=False),
        sa.Column("detections", JSONB, nullable=False),
        sa.CheckConstraint("detection_count >= 0 AND compliant_count >= 0 AND noncompliant_count >= 0", name="ck_mx_life_jacket_counts"),
        sa.CheckConstraint("image_width > 0 AND image_height > 0", name="ck_mx_life_jacket_image_size"),
        sa.CheckConstraint("confidence_threshold >= 0 AND confidence_threshold <= 1", name="ck_mx_life_jacket_confidence"),
    )

    op.create_table(
        "mx_safety_risk_assessments",
        sa.Column("event_id", sa.String(36), sa.ForeignKey("mx_safety_events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("task_type", sa.String(30), nullable=False),
        sa.Column("risk_class", sa.String(80)),
        sa.Column("risk_score", sa.Float()),
        sa.Column("confidence", sa.Float()),
        sa.Column("feature_order", JSONB, nullable=False),
        sa.Column("input_features", JSONB, nullable=False),
        sa.CheckConstraint("task_type IN ('classification','regression')", name="ck_mx_safety_risk_task_type"),
        sa.CheckConstraint("confidence IS NULL OR (confidence >= 0 AND confidence <= 1)", name="ck_mx_safety_risk_confidence"),
    )
    op.create_index("ix_mx_safety_risk_assessments_task_type", "mx_safety_risk_assessments", ["task_type"])
    op.create_index("ix_mx_safety_risk_assessments_risk_class", "mx_safety_risk_assessments", ["risk_class"])


def downgrade() -> None:
    op.drop_table("mx_safety_risk_assessments")
    op.drop_table("mx_life_jacket_events")
    op.drop_table("mx_fire_smoke_events")
    op.drop_table("mx_person_detection_events")
    op.drop_table("mx_decision_support_results")
    op.drop_table("mx_route_optimizations")
    op.drop_table("mx_collision_avoidance_results")
    op.drop_table("mx_collision_assessments")
    op.drop_table("mx_berth_allocations")
    op.drop_table("mx_delay_actions")
    op.drop_table("mx_congestion_predictions")
    op.drop_table("mx_historical_delay_predictions")
    op.drop_table("mx_eta_predictions")
