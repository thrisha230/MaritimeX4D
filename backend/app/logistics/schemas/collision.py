from typing import Literal

from pydantic import Field

from backend.app.logistics.schemas.common import StrictModel, VesselState


class CollisionAssessmentRequest(StrictModel):
    own_ship: VesselState
    target_ship: VesselState


class CollisionAvoidanceRequest(CollisionAssessmentRequest):
    course_changes_degrees: list[float] = [-60, -45, -30, -15, 15, 30, 45, 60]
    speed_factors: list[float] = [0.5, 0.75, 1.0, 1.15]


class CollisionAssessmentResponse(StrictModel):
    own_vessel_id: str
    target_vessel_id: str
    separation_nm: float
    cpa_nm: float
    tcpa_minutes: float | None
    relative_speed_knots: float
    relative_bearing_degrees: float | None = None
    relative_course_degrees: float | None = None
    closing_ratio: float | None = None
    cpa_separation_ratio: float | None = None
    risk_category: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    encounter_state: Literal["ZERO_RELATIVE_VELOCITY", "DIVERGING", "CONVERGING"]
    method: str = "deterministic_cpa_tcpa"
    safety_authority: str = "deterministic_cpa_tcpa"
    ml_artifact: dict = Field(default_factory=dict)
    ml_risk_category: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] | None = None
    ml_confidence: float | None = None
    ml_agrees_with_rule: bool | None = None
    ml_model_version: str | None = None
    record_id: str | None = None


class CollisionAvoidanceResponse(StrictModel):
    original_course_degrees: float
    original_speed_knots: float
    original_cpa_nm: float
    original_tcpa_minutes: float | None
    original_risk: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    recommended_course_degrees: float
    recommended_speed_knots: float
    new_cpa_nm: float
    new_tcpa_minutes: float | None
    new_risk: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    recommended_maneuver: dict
    alternatives: list[dict]
    explanation: str
    method: str = "course_speed_candidate_evaluator"
    safety_authority: str = "deterministic_cpa_tcpa"
    ml_artifact: dict = Field(default_factory=dict)
    record_id: str
