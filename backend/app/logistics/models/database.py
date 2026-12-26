"""Relational models for persisted Maritime Logistics decisions.

Every task-specific row is linked one-to-one to ``InferenceRecord``.  The
generic record keeps the complete input/result audit trail while these tables
make operational fields queryable without extracting values from JSON.
"""

from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db.base import Base
from backend.app.db.models import InferenceRecord, JSON_TYPE


class ETAPrediction(Base):
    __tablename__ = "mx_eta_predictions"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    vessel_id: Mapped[str] = mapped_column(String(100), index=True)
    predicted_transit_hours: Mapped[float] = mapped_column(Float)
    predicted_eta: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    inference: Mapped[InferenceRecord] = relationship()

    __table_args__ = (
        CheckConstraint("predicted_transit_hours >= 0", name="ck_mx_eta_transit_nonnegative"),
    )


class HistoricalDelayPrediction(Base):
    __tablename__ = "mx_historical_delay_predictions"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    vessel_id: Mapped[str] = mapped_column(String(100), index=True)
    predicted_delay_hours: Mapped[float] = mapped_column(Float)
    interpretation: Mapped[str] = mapped_column(Text)
    inference: Mapped[InferenceRecord] = relationship()

    __table_args__ = (
        CheckConstraint("predicted_delay_hours >= 0", name="ck_mx_historical_delay_nonnegative"),
    )


class CongestionPrediction(Base):
    __tablename__ = "mx_congestion_predictions"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    port_id: Mapped[str] = mapped_column(String(100), index=True)
    congestion_class: Mapped[str] = mapped_column(String(50), index=True)
    confidence: Mapped[float | None] = mapped_column(Float)
    vessels_waiting: Mapped[float] = mapped_column(Float)
    occupancy_pct: Mapped[float] = mapped_column(Float)
    queue_pressure: Mapped[float] = mapped_column(Float)
    recommended_action: Mapped[str] = mapped_column(Text)
    inference: Mapped[InferenceRecord] = relationship()

    __table_args__ = (
        CheckConstraint("confidence IS NULL OR (confidence >= 0 AND confidence <= 1)", name="ck_mx_congestion_confidence"),
        CheckConstraint("occupancy_pct >= 0 AND occupancy_pct <= 100", name="ck_mx_congestion_occupancy"),
    )


class DelayAction(Base):
    __tablename__ = "mx_delay_actions"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    vessel_id: Mapped[str | None] = mapped_column(String(100), index=True)
    action_class: Mapped[str] = mapped_column(String(30), index=True)
    rule_score: Mapped[int] = mapped_column(Integer)
    queue_pressure: Mapped[float] = mapped_column(Float)
    relevant_factors: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    recommended_action: Mapped[str] = mapped_column(Text)
    inference: Mapped[InferenceRecord] = relationship()

    __table_args__ = (
        CheckConstraint("rule_score >= 0", name="ck_mx_delay_action_score_nonnegative"),
    )


class BerthAllocation(Base):
    __tablename__ = "mx_berth_allocations"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    port_id: Mapped[str] = mapped_column(String(100), index=True)
    feasible: Mapped[bool] = mapped_column(Boolean, index=True)
    recommended_berth: Mapped[str | None] = mapped_column(String(100), index=True)
    alternatives: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    constraint_checks: Mapped[list] = mapped_column(JSON_TYPE, default=list)
    explanation: Mapped[str] = mapped_column(Text)
    inference: Mapped[InferenceRecord] = relationship()


class CollisionAssessment(Base):
    __tablename__ = "mx_collision_assessments"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    own_vessel_id: Mapped[str] = mapped_column(String(100), index=True)
    target_vessel_id: Mapped[str] = mapped_column(String(100), index=True)
    separation_nm: Mapped[float] = mapped_column(Float)
    cpa_nm: Mapped[float] = mapped_column(Float, index=True)
    tcpa_minutes: Mapped[float | None] = mapped_column(Float)
    relative_speed_knots: Mapped[float] = mapped_column(Float)
    risk_category: Mapped[str] = mapped_column(String(20), index=True)
    encounter_state: Mapped[str] = mapped_column(String(40))
    inference: Mapped[InferenceRecord] = relationship()

    __table_args__ = (
        CheckConstraint("separation_nm >= 0", name="ck_mx_collision_separation_nonnegative"),
        CheckConstraint("cpa_nm >= 0", name="ck_mx_collision_cpa_nonnegative"),
        CheckConstraint("risk_category IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_mx_collision_risk"),
    )


class CollisionAvoidanceResult(Base):
    __tablename__ = "mx_collision_avoidance_results"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    own_vessel_id: Mapped[str] = mapped_column(String(100), index=True)
    target_vessel_id: Mapped[str] = mapped_column(String(100), index=True)
    original_course_degrees: Mapped[float] = mapped_column(Float)
    original_speed_knots: Mapped[float] = mapped_column(Float)
    original_cpa_nm: Mapped[float] = mapped_column(Float)
    original_tcpa_minutes: Mapped[float | None] = mapped_column(Float)
    original_risk: Mapped[str] = mapped_column(String(20))
    recommended_course_degrees: Mapped[float] = mapped_column(Float)
    recommended_speed_knots: Mapped[float] = mapped_column(Float)
    new_cpa_nm: Mapped[float] = mapped_column(Float)
    new_tcpa_minutes: Mapped[float | None] = mapped_column(Float)
    new_risk: Mapped[str] = mapped_column(String(20), index=True)
    recommended_maneuver: Mapped[dict] = mapped_column(JSON_TYPE)
    alternatives: Mapped[list] = mapped_column(JSON_TYPE)
    explanation: Mapped[str] = mapped_column(Text)
    inference: Mapped[InferenceRecord] = relationship()

    __table_args__ = (
        CheckConstraint("original_cpa_nm >= 0 AND new_cpa_nm >= 0", name="ck_mx_avoidance_cpa_nonnegative"),
        CheckConstraint("original_risk IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_mx_avoidance_original_risk"),
        CheckConstraint("new_risk IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_mx_avoidance_new_risk"),
    )


class RouteOptimization(Base):
    __tablename__ = "mx_route_optimizations"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    vessel_id: Mapped[str | None] = mapped_column(String(100), index=True)
    origin: Mapped[str] = mapped_column(String(100), index=True)
    destination: Mapped[str] = mapped_column(String(100), index=True)
    routes: Mapped[dict] = mapped_column(JSON_TYPE)
    best_weights: Mapped[dict] = mapped_column(JSON_TYPE)
    inference: Mapped[InferenceRecord] = relationship()


class DecisionSupportResult(Base):
    __tablename__ = "mx_decision_support_results"

    inference_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("mx_logistics_inference_records.id", ondelete="CASCADE"), primary_key=True
    )
    vessel_id: Mapped[str] = mapped_column(String(100), index=True)
    port_id: Mapped[str] = mapped_column(String(100), index=True)
    origin: Mapped[str] = mapped_column(String(100))
    destination: Mapped[str] = mapped_column(String(100))
    recommendations: Mapped[list] = mapped_column(JSON_TYPE)
    component_status: Mapped[dict] = mapped_column(JSON_TYPE)
    inference: Mapped[InferenceRecord] = relationship()


__all__ = [
    "BerthAllocation",
    "CollisionAssessment",
    "CollisionAvoidanceResult",
    "CongestionPrediction",
    "DecisionSupportResult",
    "DelayAction",
    "ETAPrediction",
    "HistoricalDelayPrediction",
    "RouteOptimization",
]
