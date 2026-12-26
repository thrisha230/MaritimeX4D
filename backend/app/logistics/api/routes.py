from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from backend.app.auth.rbac import require_permission
from backend.app.core.serialization import json_safe
from backend.app.db.models import InferenceRecord, User
from backend.app.db.session import get_db
from backend.app.logistics.schemas import (
    BerthAllocationRequest, BerthAllocationResponse, BerthSimulationRequest, BerthSimulationResponse,
    CollisionAssessmentRequest, CollisionAssessmentResponse, CollisionAvoidanceRequest,
    CollisionAvoidanceResponse, CongestionRequest, CongestionResponse, DecisionSupportRequest,
    DecisionSupportResponse, DelayActionRequest, DelayActionResponse, ETARequest, ETAResponse,
    HistoricalDelayRequest, HistoricalDelayResponse, ModelMetricsResponse, OperationalPlanRequest,
    OperationalPlanResponse, PortDetailsResponse, RouteOptimizationRequest, RouteOptimizationResponse,
    WeatherRiskRequest, WeatherRiskResponse,
)
from backend.app.logistics.services.berth_service import allocate_berth
from backend.app.logistics.services.berth_simulation_service import simulate_berth_schedule
from backend.app.logistics.services.collision_avoidance_service import evaluate_avoidance
from backend.app.logistics.services.collision_service import assess_collision
from backend.app.logistics.services.congestion_service import predict_congestion
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.decision_support_service import build_decision_support, record_operational_plan
from backend.app.logistics.services.delay_action_service import evaluate_delay_action
from backend.app.logistics.services.eta_service import predict_eta
from backend.app.logistics.services.historical_delay_service import predict_historical_delay
from backend.app.logistics.services.model_loader import artifact_status
from backend.app.logistics.services.operational_evaluation_service import collision_evaluation_status, route_evaluation_status
from backend.app.logistics.services.route_service import optimize_routes
from backend.app.logistics.services.weather_risk_service import predict_weather_risk


PROTECTED_RESPONSES: dict[int | str, dict[str, Any]] = {
    401: {
        "description": "Missing, invalid, or expired bearer token. Use Swagger Authorize first.",
        "content": {
            "application/json": {
                "example": {
                    "detail": "Bearer token required",
                    "code": "AUTHENTICATION_FAILED",
                    "details": {},
                }
            }
        },
    },
    403: {
        "description": "The authenticated database role does not have the required permission.",
        "content": {
            "application/json": {
                "example": {
                    "detail": "Permission required: logistics:operate",
                    "code": "FORBIDDEN",
                    "details": {},
                }
            }
        },
    },
}


router = APIRouter(tags=["maritime logistics"], responses=PROTECTED_RESPONSES)
operate = require_permission("logistics:operate")
read = require_permission("read")


@router.post("/eta/predict", response_model=ETAResponse)
def eta(payload: ETARequest, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return json_safe(predict_eta(payload, db))


@router.post("/historical-delay/predict", response_model=HistoricalDelayResponse)
def historical_delay(payload: HistoricalDelayRequest, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return json_safe(predict_historical_delay(payload, db))


@router.post("/congestion/predict", response_model=CongestionResponse)
def congestion(payload: CongestionRequest, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return json_safe(predict_congestion(payload, db))


@router.post("/weather-risk/predict", response_model=WeatherRiskResponse)
def weather_risk(payload: WeatherRiskRequest, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return json_safe(predict_weather_risk(payload, db))


@router.post("/delay/predict", response_model=DelayActionResponse)
def delay_action(payload: DelayActionRequest, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return json_safe(evaluate_delay_action(payload, db))


@router.post("/berths/allocate", response_model=BerthAllocationResponse)
def berth(payload: BerthAllocationRequest, db: Session = Depends(get_db), _: User = Depends(operate)) -> dict:
    return json_safe(allocate_berth(payload, db))


@router.post("/berths/simulate", response_model=BerthSimulationResponse)
def berth_simulation(payload: BerthSimulationRequest, db: Session = Depends(get_db), _: User = Depends(operate)) -> dict:
    return json_safe(simulate_berth_schedule(payload, db))


@router.post("/collision/assess", response_model=CollisionAssessmentResponse)
def collision(payload: CollisionAssessmentRequest, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return json_safe(assess_collision(payload, db))


@router.post("/collision/avoidance", response_model=CollisionAvoidanceResponse)
def collision_avoidance(payload: CollisionAvoidanceRequest, db: Session = Depends(get_db), _: User = Depends(operate)) -> dict:
    return json_safe(evaluate_avoidance(payload, db))


@router.get("/collision-risk", response_model=list[CollisionAssessmentResponse])
def collision_history(
    all_pairs: bool = Query(default=False),
    db: Session = Depends(get_db),
    _: User = Depends(read),
) -> list[dict]:
    limit = 500 if all_pairs else 50
    records = db.scalars(
        select(InferenceRecord).where(InferenceRecord.task == "collision_assessment").order_by(desc(InferenceRecord.created_at)).limit(limit)
    ).all()
    return [json_safe(record.result) for record in records]


@router.post("/routes/optimize", response_model=RouteOptimizationResponse)
def routes(payload: RouteOptimizationRequest, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return json_safe(optimize_routes(payload, db))


@router.post("/decision-support", response_model=DecisionSupportResponse)
def decision_support(payload: DecisionSupportRequest, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return json_safe(build_decision_support(payload, db))


@router.post("/operational-plan", response_model=OperationalPlanResponse)
def operational_plan(payload: OperationalPlanRequest, db: Session = Depends(get_db), _: User = Depends(operate)) -> dict:
    return json_safe(record_operational_plan(payload, db))


@router.get("/ports/{port_id}", response_model=PortDetailsResponse)
def port_details(port_id: str, _: User = Depends(read)) -> dict:
    return json_safe(data_service.port_details(port_id))


@router.get("/models/metrics", response_model=ModelMetricsResponse)
def model_metrics(_: User = Depends(read)) -> dict:
    metrics = {task: artifact_status(task) for task in (
        "eta", "historical_delay", "historical_delay_enhanced", "congestion", "weather_risk",
        "route_optimization_enhanced",
    )}
    metrics["collision_risk"] = collision_evaluation_status()
    metrics["collision_risk"]["ml_artifact"] = artifact_status("collision_risk")
    metrics["route_optimization"] = route_evaluation_status()
    metrics["route_optimization"]["ml_artifact"] = artifact_status("route_optimization")
    return metrics
