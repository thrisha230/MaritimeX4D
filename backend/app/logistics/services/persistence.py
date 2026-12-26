"""Transactional persistence for Logistics audit and query tables."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.app.core.exceptions import DependencyUnavailableError
from backend.app.core.serialization import json_safe
from backend.app.db.models import InferenceRecord
from backend.app.logistics.models.database import (
    BerthAllocation,
    CollisionAssessment,
    CollisionAvoidanceResult,
    CongestionPrediction,
    DecisionSupportResult,
    DelayAction,
    ETAPrediction,
    HistoricalDelayPrediction,
    RouteOptimization,
)


def _datetime(value: datetime | str) -> datetime:
    if isinstance(value, datetime):
        return value
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _task_detail(task: str, inference_id: str, inputs: dict, result: dict):
    """Build the normalized row for a supported task."""
    if task == "eta":
        return ETAPrediction(
            inference_id=inference_id,
            vessel_id=str(result["vessel_id"]),
            predicted_transit_hours=float(result["predicted_transit_hours"]),
            predicted_eta=_datetime(result["predicted_eta"]),
        )
    if task == "historical_delay":
        return HistoricalDelayPrediction(
            inference_id=inference_id,
            vessel_id=str(result["vessel_id"]),
            predicted_delay_hours=float(result["predicted_historical_delay_hours"]),
            interpretation=str(result["interpretation"]),
        )
    if task == "congestion":
        return CongestionPrediction(
            inference_id=inference_id,
            port_id=str(result["port_id"]),
            congestion_class=str(result["congestion_class"]),
            confidence=None if result.get("confidence") is None else float(result["confidence"]),
            vessels_waiting=float(result["vessels_waiting"]),
            occupancy_pct=float(result["occupancy"]),
            queue_pressure=float(result["queue_pressure"]),
            recommended_action=str(result["recommended_action"]),
        )
    if task == "delay_action":
        return DelayAction(
            inference_id=inference_id,
            vessel_id=result.get("vessel_id"),
            action_class=str(result["action_class"]),
            rule_score=int(result["rule_score"]),
            queue_pressure=float(result["queue_pressure"]),
            relevant_factors=json_safe(result.get("relevant_delay_factors", [])),
            recommended_action=str(result["recommended_operational_action"]),
        )
    if task == "berth_allocation":
        return BerthAllocation(
            inference_id=inference_id,
            port_id=str(result["port_id"]),
            feasible=bool(result["feasible"]),
            recommended_berth=result.get("recommended_berth"),
            alternatives=json_safe(result.get("alternatives", [])),
            constraint_checks=json_safe(result.get("constraint_checks", [])),
            explanation=str(result["explanation"]),
        )
    if task == "collision_assessment":
        return CollisionAssessment(
            inference_id=inference_id,
            own_vessel_id=str(result["own_vessel_id"]),
            target_vessel_id=str(result["target_vessel_id"]),
            separation_nm=float(result["separation_nm"]),
            cpa_nm=float(result["cpa_nm"]),
            tcpa_minutes=None if result.get("tcpa_minutes") is None else float(result["tcpa_minutes"]),
            relative_speed_knots=float(result["relative_speed_knots"]),
            risk_category=str(result["risk_category"]),
            encounter_state=str(result["encounter_state"]),
        )
    if task == "collision_avoidance":
        own_ship = inputs.get("own_ship", {})
        target_ship = inputs.get("target_ship", {})
        return CollisionAvoidanceResult(
            inference_id=inference_id,
            own_vessel_id=str(own_ship.get("vessel_id", "UNKNOWN")),
            target_vessel_id=str(target_ship.get("vessel_id", "UNKNOWN")),
            original_course_degrees=float(result["original_course_degrees"]),
            original_speed_knots=float(result["original_speed_knots"]),
            original_cpa_nm=float(result["original_cpa_nm"]),
            original_tcpa_minutes=None if result.get("original_tcpa_minutes") is None else float(result["original_tcpa_minutes"]),
            original_risk=str(result["original_risk"]),
            recommended_course_degrees=float(result["recommended_course_degrees"]),
            recommended_speed_knots=float(result["recommended_speed_knots"]),
            new_cpa_nm=float(result["new_cpa_nm"]),
            new_tcpa_minutes=None if result.get("new_tcpa_minutes") is None else float(result["new_tcpa_minutes"]),
            new_risk=str(result["new_risk"]),
            recommended_maneuver=json_safe(result["recommended_maneuver"]),
            alternatives=json_safe(result["alternatives"]),
            explanation=str(result["explanation"]),
        )
    if task == "route_optimization":
        return RouteOptimization(
            inference_id=inference_id,
            vessel_id=inputs.get("vessel_id"),
            origin=str(result["origin"]),
            destination=str(result["destination"]),
            routes=json_safe(result["routes"]),
            best_weights=json_safe(result["best_weights"]),
        )
    if task == "decision_support":
        component_names = ("eta", "historical_delay", "delay", "congestion", "berth_allocation", "routes")
        component_status = {
            name: result.get(name, {}).get("status", "AVAILABLE")
            if isinstance(result.get(name), dict) else "UNKNOWN"
            for name in component_names
        }
        return DecisionSupportResult(
            inference_id=inference_id,
            vessel_id=str(inputs["mmsi"]),
            port_id=str(inputs["port_id"]),
            origin=str(inputs["origin"]),
            destination=str(inputs["destination"]),
            recommendations=json_safe(result.get("recommendations", [])),
            component_status=component_status,
        )
    return None


def persist_result(
    db: Session,
    *,
    task: str,
    subject_id: str | None,
    method: str,
    version: str | None,
    inputs: dict,
    result: dict,
    validation: dict | None = None,
) -> str:
    """Persist an audit envelope and its task-specific row atomically."""
    record = InferenceRecord(
        task=task,
        subject_id=subject_id,
        model_or_method=method,
        model_version=version,
        input_snapshot=json_safe(inputs),
        result=json_safe(result),
        validation=json_safe(validation or {}),
    )
    try:
        db.add(record)
        db.flush()
        detail = _task_detail(task, record.id, inputs, result)
        if detail is not None:
            db.add(detail)
        db.commit()
        db.refresh(record)
    except SQLAlchemyError as exc:
        db.rollback()
        raise DependencyUnavailableError("Database persistence failed") from exc
    return record.id
