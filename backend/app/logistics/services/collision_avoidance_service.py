from __future__ import annotations

from sqlalchemy.orm import Session

from backend.app.core.exceptions import DomainError
from backend.app.logistics.schemas.collision import CollisionAvoidanceRequest
from backend.app.logistics.services.collision_service import calculate_cpa_tcpa
from backend.app.logistics.services.model_loader import artifact_status
from backend.app.logistics.services.persistence import persist_result


RISK_RANK = {"LOW": 0, "MEDIUM": 1, "HIGH": 2, "CRITICAL": 3}


def evaluate_avoidance(payload: CollisionAvoidanceRequest, db: Session) -> dict:
    if not payload.course_changes_degrees or not payload.speed_factors:
        raise DomainError("At least one course and speed alternative is required")
    original = calculate_cpa_tcpa(payload.own_ship, payload.target_ship)
    alternatives: list[dict] = []
    for course_change in payload.course_changes_degrees:
        for speed_factor in payload.speed_factors:
            speed = payload.own_ship.sog_knots * speed_factor
            if not 0 <= speed <= 80:
                continue
            candidate_ship = payload.own_ship.model_copy(update={
                "cog_degrees": (payload.own_ship.cog_degrees + course_change) % 360,
                "sog_knots": speed,
            })
            assessment = calculate_cpa_tcpa(candidate_ship, payload.target_ship)
            alternatives.append({
                "course_change_degrees": course_change,
                "candidate_course_degrees": candidate_ship.cog_degrees,
                "speed_factor": speed_factor,
                "candidate_speed_knots": speed,
                "post_maneuver_cpa_nm": assessment["cpa_nm"],
                "post_maneuver_tcpa_minutes": assessment["tcpa_minutes"],
                "risk_category": assessment["risk_category"],
                "encounter_state": assessment["encounter_state"],
            })
    if not alternatives:
        raise DomainError("No valid maneuver alternatives could be generated")
    alternatives.sort(key=lambda item: (
        RISK_RANK[item["risk_category"]],
        -item["post_maneuver_cpa_nm"],
        abs(item["course_change_degrees"]),
        abs(item["speed_factor"] - 1),
    ))
    recommended = alternatives[0]
    result = {
        "original_course_degrees": payload.own_ship.cog_degrees,
        "original_speed_knots": payload.own_ship.sog_knots,
        "original_cpa_nm": original["cpa_nm"],
        "original_tcpa_minutes": original["tcpa_minutes"],
        "original_risk": original["risk_category"],
        "recommended_course_degrees": recommended["candidate_course_degrees"],
        "recommended_speed_knots": recommended["candidate_speed_knots"],
        "new_cpa_nm": recommended["post_maneuver_cpa_nm"],
        "new_tcpa_minutes": recommended["post_maneuver_tcpa_minutes"],
        "new_risk": recommended["risk_category"],
        "recommended_maneuver": recommended,
        "alternatives": alternatives,
        "explanation": "Candidates were recomputed with CPA/TCPA and ranked by risk, CPA margin, and maneuver size. Navigational approval remains required.",
        "method": "course_speed_candidate_evaluator",
        "safety_authority": "deterministic_cpa_tcpa",
        "ml_artifact": artifact_status("collision_risk"),
    }
    result["record_id"] = persist_result(
        db, task="collision_avoidance", subject_id=payload.own_ship.vessel_id,
        method=result["method"], version="1", inputs=payload.model_dump(mode="json"), result=result,
        validation={"candidate_count": len(alternatives), "evaluation_type": "SOLUTION_VALIDATION"},
    )
    return result
