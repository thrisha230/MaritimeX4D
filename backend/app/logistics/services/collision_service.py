from __future__ import annotations

import math

import numpy as np

from sqlalchemy.orm import Session

from backend.app.logistics.schemas.collision import CollisionAssessmentRequest
from backend.app.logistics.schemas.common import VesselState
from backend.app.core.exceptions import ArtifactUnavailableError
from backend.app.logistics.services.feature_engineering import build_feature_frame
from backend.app.logistics.services.model_loader import artifact_status, load_artifact
from backend.app.logistics.services.persistence import persist_result


COLLISION_METHOD = "deterministic_cpa_tcpa"


def _velocity(vessel: VesselState) -> tuple[float, float]:
    speed_nm_minute = vessel.sog_knots / 60.0
    angle = math.radians(vessel.cog_degrees)
    return speed_nm_minute * math.sin(angle), speed_nm_minute * math.cos(angle)


def risk_category(cpa_nm: float, tcpa_minutes: float | None) -> str:
    if tcpa_minutes is None or tcpa_minutes < 0:
        return "LOW"
    if cpa_nm < 0.5 and tcpa_minutes < 30:
        return "CRITICAL"
    if cpa_nm < 1 and tcpa_minutes < 60:
        return "HIGH"
    if cpa_nm < 2 and tcpa_minutes < 120:
        return "MEDIUM"
    return "LOW"


def calculate_cpa_tcpa(own: VesselState, target: VesselState) -> dict:
    mean_latitude = math.radians((own.latitude + target.latitude) / 2.0)
    relative_x = (target.longitude - own.longitude) * 60.0 * math.cos(mean_latitude)
    relative_y = (target.latitude - own.latitude) * 60.0
    separation = math.hypot(relative_x, relative_y)
    absolute_bearing = (math.degrees(math.atan2(relative_x, relative_y)) + 360.0) % 360.0
    relative_bearing = ((absolute_bearing - own.cog_degrees + 180.0) % 360.0) - 180.0
    relative_course = abs(((own.cog_degrees - target.cog_degrees + 180.0) % 360.0) - 180.0)
    own_vx, own_vy = _velocity(own)
    target_vx, target_vy = _velocity(target)
    relative_vx, relative_vy = target_vx - own_vx, target_vy - own_vy
    relative_speed = math.hypot(relative_vx, relative_vy)
    velocity_squared = relative_vx**2 + relative_vy**2
    if velocity_squared <= 1e-12:
        tcpa = None
        cpa = separation
        encounter_state = "ZERO_RELATIVE_VELOCITY"
    else:
        tcpa = -(relative_x * relative_vx + relative_y * relative_vy) / velocity_squared
        if tcpa < 0:
            cpa = separation
            encounter_state = "DIVERGING"
        else:
            cpa = math.hypot(relative_x + relative_vx * tcpa, relative_y + relative_vy * tcpa)
            encounter_state = "CONVERGING"
    return {
        "separation_nm": 0.0 if separation == 0 else separation,
        "cpa_nm": 0.0 if cpa == 0 else cpa,
        "tcpa_minutes": None if tcpa is None else (0.0 if tcpa == 0 else tcpa),
        "relative_speed_knots": relative_speed * 60.0,
        "relative_bearing_degrees": _clean_angle(relative_bearing),
        "relative_course_degrees": _clean_angle(relative_course),
        "closing_ratio": _clean_ratio(relative_speed * 60.0, separation),
        "cpa_separation_ratio": _clean_ratio(cpa, separation),
        "risk_category": risk_category(cpa, tcpa),
        "encounter_state": encounter_state,
        "method": COLLISION_METHOD,
    }


def _clean_angle(value: float) -> float:
    return 0.0 if value == 0 else float(value)


def _clean_ratio(numerator: float, denominator: float) -> float:
    if denominator <= 1e-12:
        return 0.0
    value = numerator / denominator
    return 0.0 if value == 0 else float(value)


def assess_collision(payload: CollisionAssessmentRequest, db: Session) -> dict:
    result = {
        "own_vessel_id": payload.own_ship.vessel_id,
        "target_vessel_id": payload.target_ship.vessel_id,
        **calculate_cpa_tcpa(payload.own_ship, payload.target_ship),
        "safety_authority": "deterministic_cpa_tcpa",
        "ml_artifact": artifact_status("collision_risk"),
    }
    try:
        artifact = load_artifact("collision_risk")
        feature_record = {
            "own_sog": payload.own_ship.sog_knots,
            "target_sog": payload.target_ship.sog_knots,
            "own_cog": payload.own_ship.cog_degrees,
            "target_cog": payload.target_ship.cog_degrees,
            "course_difference": result["relative_course_degrees"],
            "separation_nm": result["separation_nm"],
            "own_draft": payload.own_ship.draft_m,
            "target_draft": payload.target_ship.draft_m,
            "relative_speed_knots": result["relative_speed_knots"],
            "relative_bearing_degrees": result["relative_bearing_degrees"],
            "relative_course_degrees": result["relative_course_degrees"],
            "closing_ratio": result["closing_ratio"],
            "cpa_nm": result["cpa_nm"],
            "tcpa_minutes": -1.0 if result["tcpa_minutes"] is None else result["tcpa_minutes"],
            "cpa_separation_ratio": result["cpa_separation_ratio"],
        }
        frame = build_feature_frame(feature_record, artifact.feature_order)
        ml_risk = str(np.asarray(artifact.model.predict(frame)).reshape(-1)[0]).upper()
        probability = artifact.model.predict_proba(frame)[0] if hasattr(artifact.model, "predict_proba") else None
        result.update({
            "ml_risk_category": ml_risk,
            "ml_confidence": None if probability is None else float(np.max(probability)),
            "ml_agrees_with_rule": ml_risk == result["risk_category"],
            "ml_model_version": str(artifact.metadata["version"]),
        })
    except ArtifactUnavailableError:
        result.update({
            "ml_risk_category": None, "ml_confidence": None,
            "ml_agrees_with_rule": None, "ml_model_version": None,
        })
    result["record_id"] = persist_result(
        db, task="collision_assessment", subject_id=payload.own_ship.vessel_id,
        method=COLLISION_METHOD, version="1", inputs=payload.model_dump(mode="json"), result=result,
        validation={"evaluation_type": "RULE_VALIDATION"},
    )
    return result
