from sqlalchemy.orm import Session

from backend.app.core.exceptions import DomainError
from backend.app.logistics.schemas.delay_action import DelayActionRequest
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.persistence import persist_result


FIELDS = (
    "vessels_waiting", "queue_wait_hours", "berth_occupancy_pct",
    "port_congestion_score", "route_operational_risk_score",
)


def evaluate_delay_action(payload: DelayActionRequest, db: Session) -> dict:
    supplied = payload.model_dump()
    values = {name: supplied[name] for name in FIELDS if supplied.get(name) is not None}
    if len(values) != len(FIELDS):
        if not payload.vessel_id:
            raise DomainError("Provide vessel_id or all delay-action operational inputs")
        record = data_service.vessel_record(payload.vessel_id)
        for name in FIELDS:
            if name not in values:
                try:
                    values[name] = float(record[name])
                except (KeyError, TypeError, ValueError) as exc:
                    raise DomainError(f"Dataset lacks delay-action input: {name}") from exc
    queue_pressure = float(values["vessels_waiting"]) * float(values["queue_wait_hours"])
    flags = {
        "queue_pressure_above_2": queue_pressure > 2,
        "berth_occupancy_at_least_80_pct": float(values["berth_occupancy_pct"]) >= 80,
        "port_congestion_score_at_least_65": float(values["port_congestion_score"]) >= 65,
        "route_risk_score_at_least_65": float(values["route_operational_risk_score"]) >= 65,
    }
    score = sum(flags.values())
    action = "HIGH_ACTION" if score >= 3 else "MONITOR" if score >= 1 else "NORMAL"
    recommendation = {
        "HIGH_ACTION": "Prioritize berth and queue intervention; coordinate revised arrival immediately.",
        "MONITOR": "Monitor congestion, queue and route-risk indicators before committing resources.",
        "NORMAL": "Continue the current operating plan with routine monitoring.",
    }[action]
    result = {
        "vessel_id": payload.vessel_id,
        "action_class": action,
        "rule_score": score,
        "queue_pressure": queue_pressure,
        "relevant_delay_factors": [name for name, active in flags.items() if active],
        "recommended_operational_action": recommendation,
        "method": "deterministic_operational_rule",
        "evaluation_type": "RULE_CONSISTENCY",
    }
    result["record_id"] = persist_result(
        db, task="delay_action", subject_id=payload.vessel_id, method=result["method"], version="1",
        inputs={**values, "vessel_id": payload.vessel_id}, result=result, validation={"threshold_units": "hours_and_0_to_100_scores"},
    )
    return result
