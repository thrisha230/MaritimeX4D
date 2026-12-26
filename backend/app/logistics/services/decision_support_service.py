from __future__ import annotations

from datetime import datetime, timezone
from typing import Callable
from uuid import uuid4

from sqlalchemy.orm import Session

from backend.app.core.exceptions import DomainError
from backend.app.logistics.schemas.berth import BerthAllocationRequest, BerthCandidate
from backend.app.logistics.schemas.congestion import CongestionRequest
from backend.app.logistics.schemas.decision_support import DecisionSupportRequest, OperationalPlanRequest
from backend.app.logistics.schemas.delay_action import DelayActionRequest
from backend.app.logistics.schemas.eta import ETARequest
from backend.app.logistics.schemas.historical_delay import HistoricalDelayRequest
from backend.app.logistics.schemas.routing import RouteOptimizationRequest
from backend.app.logistics.services.berth_service import allocate_berth
from backend.app.logistics.services.congestion_service import predict_congestion
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.delay_action_service import evaluate_delay_action
from backend.app.logistics.services.eta_service import predict_eta
from backend.app.logistics.services.historical_delay_service import predict_historical_delay
from backend.app.logistics.services.persistence import persist_result
from backend.app.logistics.services.route_service import optimize_routes


def _component(call: Callable[[], dict]) -> dict:
    try:
        return call()
    except DomainError as exc:
        return {"status": "UNAVAILABLE", "reason": exc.message, "code": exc.code}


def build_decision_support(payload: DecisionSupportRequest, db: Session) -> dict:
    vessel = data_service.vessel_record(payload.mmsi)
    delay = evaluate_delay_action(DelayActionRequest(vessel_id=payload.mmsi), db)
    eta = _component(lambda: predict_eta(ETARequest(vessel_id=payload.mmsi), db))
    historical = _component(lambda: predict_historical_delay(HistoricalDelayRequest(vessel_id=payload.mmsi), db))
    congestion = _component(lambda: predict_congestion(CongestionRequest(port_id=payload.port_id), db))

    berths = payload.berths
    if not berths:
        details = data_service.port_details(payload.port_id)
        berths = [
            BerthCandidate(
                berth_id=item["id"], capacity=max(item["capacity"], 1),
                occupancy_pct=item["occupancy_pct"], queue_wait_hours=item["queue_wait_hours"],
                channel_depth_m=max(item["channel_depth_m"], 0.1),
            ) for item in details["berth_status"]
        ]
    if berths:
        berth = allocate_berth(BerthAllocationRequest(
            port_id=payload.port_id,
            vessel_length_m=float(vessel.get("Length", vessel.get("vessel_length_m", 1))),
            vessel_draft_m=float(vessel.get("Draft", vessel.get("vessel_draft_m", 1))),
            cargo_requirement_mt=float(vessel.get("cargo_handling_required_mt", 0)),
            berths=berths,
        ), db)
    else:
        berth = {"status": "UNAVAILABLE", "reason": "No berth records are available", "code": "BLOCKED_BY_DATA"}
    routes = _component(lambda: optimize_routes(RouteOptimizationRequest(
        origin=payload.origin, destination=payload.destination, objective="all", vessel_id=payload.mmsi,
        edges=payload.route_edges,
    ), db))
    recommendations = [delay["recommended_operational_action"]]
    if congestion.get("recommended_action"):
        recommendations.append(congestion["recommended_action"])
    if not berth.get("feasible", False):
        recommendations.append("Escalate berth planning because no supplied candidate is feasible.")
    result = {
        "vessel": {"vessel_id": payload.mmsi},
        "eta": eta,
        "historical_delay": historical,
        "delay": delay,
        "congestion": congestion,
        "berth_allocation": berth,
        "routes": routes,
        "recommendations": recommendations,
        "created_at": datetime.now(timezone.utc),
        "method": "component_orchestration",
    }
    result["record_id"] = persist_result(
        db, task="decision_support", subject_id=payload.mmsi, method=result["method"], version="1",
        inputs=payload.model_dump(), result=result,
        validation={"unavailable_components": [name for name, value in (("eta", eta), ("historical_delay", historical), ("congestion", congestion), ("routes", routes)) if value.get("status") == "UNAVAILABLE"]},
    )
    return result


def record_operational_plan(payload: OperationalPlanRequest, db: Session) -> dict:
    """Record a frontend-approved operational plan without presenting it as ML output."""
    submitted_at = payload.timestamp or datetime.now(timezone.utc)
    inputs = payload.model_dump(mode="json")
    plan_id = f"PLAN-{uuid4()}"
    result = {
        "plan_id": plan_id,
        "decision_status": "RECORDED",
        "timestamp": submitted_at,
        "method": "human_in_the_loop_operational_plan",
    }
    record_id = persist_result(
        db,
        task="operational_plan",
        subject_id=payload.vessel_id or payload.caseId,
        method=result["method"],
        version="1",
        inputs=inputs,
        result=result,
        validation={"evaluation_type": "HUMAN_AUTHORIZATION_AUDIT"},
    )
    result["record_id"] = record_id
    return result
