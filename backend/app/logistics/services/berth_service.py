from sqlalchemy.orm import Session

from backend.app.logistics.schemas.berth import BerthAllocationRequest
from backend.app.logistics.services.persistence import persist_result


def allocate_berth(payload: BerthAllocationRequest, db: Session) -> dict:
    evaluated: list[dict] = []
    checks: list[dict] = []
    for berth in payload.berths:
        free_capacity = berth.capacity * (1.0 - berth.occupancy_pct / 100.0)
        required_depth = payload.vessel_draft_m * 1.10
        individual = {
            "availability": berth.operational_status == "AVAILABLE",
            "occupancy": berth.occupancy_pct < 95,
            "depth": berth.channel_depth_m >= required_depth,
            "length": berth.max_vessel_length_m is None or berth.max_vessel_length_m >= payload.vessel_length_m,
            "capacity": free_capacity > 0,
            "cargo": berth.cargo_handling_capacity_mt_day is None or berth.cargo_handling_capacity_mt_day >= payload.cargo_requirement_mt,
        }
        rejection_reasons = [name for name, passed in individual.items() if not passed]
        feasible = not rejection_reasons
        occupancy_score = max(0.0, 1.0 - berth.occupancy_pct / 100.0) * 55.0
        wait_score = max(0.0, 1.0 - min(berth.queue_wait_hours, 48) / 48.0) * 25.0
        depth_score = min(max(berth.channel_depth_m - required_depth, 0.0) / max(required_depth, 1.0), 1.0) * 10.0
        if berth.max_vessel_length_m is None:
            length_score = 5.0
        else:
            length_score = min(max(berth.max_vessel_length_m - payload.vessel_length_m, 0.0) / max(payload.vessel_length_m, 1.0), 1.0) * 5.0
        cargo_score = 5.0 if individual["cargo"] else 0.0
        score = max(0.0, occupancy_score + wait_score + depth_score + length_score + cargo_score)
        candidate = {
            "berth_id": berth.berth_id,
            "feasible": feasible,
            "operational_score": round(score, 4),
            "free_capacity": round(free_capacity, 4),
            "estimated_berthing_hours": round(berth.queue_wait_hours, 4),
            "operational_status": berth.operational_status,
            "rejection_reasons": rejection_reasons,
        }
        evaluated.append(candidate)
        checks.append({"berth_id": berth.berth_id, **individual})
    ranked = sorted((item for item in evaluated if item["feasible"]), key=lambda item: (-item["operational_score"], item["berth_id"]))
    selected = ranked[0] if ranked else None
    result = {
        "port_id": payload.port_id,
        "feasible": selected is not None,
        "recommended_berth": selected["berth_id"] if selected else None,
        "alternatives": evaluated,
        "constraint_checks": checks,
        "explanation": (
            f"Selected {selected['berth_id']} by feasibility then operational score."
            if selected else "No candidate satisfies the supplied depth, size, occupancy, capacity and cargo constraints."
        ),
        "estimated_berthing_hours": selected["estimated_berthing_hours"] if selected else None,
        "allocation_status": "RECOMMENDED" if selected else "NO_FEASIBLE_BERTH",
        "method": "operational_constraint_optimizer",
    }
    result["record_id"] = persist_result(
        db, task="berth_allocation", subject_id=payload.port_id, method=result["method"], version="1",
        inputs=payload.model_dump(), result=result, validation={"evaluation_type": "FEASIBILITY_VALIDATION"},
    )
    return result
