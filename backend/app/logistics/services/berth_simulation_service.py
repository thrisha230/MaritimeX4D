"""Deterministic, constraint-aware berth scheduling for congestion simulations."""

from __future__ import annotations

from sqlalchemy.orm import Session

from backend.app.logistics.schemas.berth import BerthSimulationRequest
from backend.app.logistics.services.persistence import persist_result


def _compatible(vessel, berth) -> tuple[dict, list[str]]:
    required_depth = vessel.vessel_draft_m * 1.10
    required_rate = vessel.cargo_requirement_mt / vessel.handling_hours * 24 if vessel.cargo_requirement_mt else 0
    allowed_cargo = {item.strip().upper() for item in berth.cargo_types}
    checks = {
        "operational": berth.operational_status != "CLOSED" and (berth.operational_status != "MAINTENANCE" or berth.maintenance_end_hours is not None),
        "depth": berth.channel_depth_m >= required_depth,
        "length": berth.max_vessel_length_m >= vessel.vessel_length_m,
        "beam": berth.max_vessel_beam_m is None or vessel.vessel_beam_m is None or berth.max_vessel_beam_m >= vessel.vessel_beam_m,
        "terminal": not vessel.allowed_terminal_ids or berth.terminal_id in vessel.allowed_terminal_ids,
        "cargo_type": vessel.cargo_type.strip().upper() in allowed_cargo,
        "cargo_rate": berth.cargo_handling_capacity_mt_day >= required_rate,
    }
    return checks, [name for name, passed in checks.items() if not passed]


def _baseline_schedule(payload: BerthSimulationRequest) -> tuple[list[dict], list[dict]]:
    """Build the current-plan baseline while enforcing arrival and berth sequencing."""
    berth_by_id = {berth.berth_id: berth for berth in payload.berths}
    berth_clock = {berth.berth_id: max(berth.available_from_hours, berth.maintenance_end_hours or 0) for berth in payload.berths}
    assignments: list[dict] = []
    unscheduled: list[dict] = []
    ordered = sorted(payload.vessels, key=lambda vessel: (vessel.arrival_hour + vessel.current_wait_hours, vessel.vessel_id))
    for vessel in ordered:
        berth = berth_by_id.get(vessel.current_berth_id or "")
        if berth is None:
            unscheduled.append({"vessel_id": vessel.vessel_id, "vessel_name": vessel.vessel_name, "status": "MISSING_CURRENT_BERTH"})
            continue
        checks, reasons = _compatible(vessel, berth)
        requested_start = vessel.arrival_hour + vessel.current_wait_hours
        start = max(requested_start, berth_clock[berth.berth_id])
        end = start + vessel.handling_hours
        berth_clock[berth.berth_id] = end
        item = _assignment(vessel, berth, start, end, "BASELINE_CONSTRAINT_BREACH" if reasons else "BASELINE", checks)
        item["rejection_reasons"] = reasons
        assignments.append(item)
    return assignments, unscheduled


def _capacity_hours(payload: BerthSimulationRequest, window: float) -> float:
    total = 0.0
    for berth in payload.berths:
        if berth.operational_status == "CLOSED":
            continue
        ready = max(berth.available_from_hours, berth.maintenance_end_hours or 0)
        total += max(0.0, window - ready)
    return max(total, 1.0)


def _metrics(payload: BerthSimulationRequest, assignments: list[dict], unscheduled: list[dict], window: float) -> dict:
    wait_by_id = {item["vessel_id"]: item["wait_hours"] for item in assignments}
    unscheduled_ids = {item["vessel_id"] for item in unscheduled}
    waits = []
    for vessel in payload.vessels:
        if vessel.vessel_id in wait_by_id:
            waits.append(wait_by_id[vessel.vessel_id])
        elif vessel.vessel_id in unscheduled_ids:
            waits.append(max(0.0, window - vessel.arrival_hour))
    waiting_count = sum(1 for value in waits if value > 0.01)
    total_waiting = sum(waits)
    handling = sum(item["handling_hours"] for item in assignments)
    cargo = sum(
        vessel.cargo_requirement_mt for vessel in payload.vessels
        if vessel.vessel_id in {item["vessel_id"] for item in assignments}
    )
    utilization = handling / _capacity_hours(payload, window) * 100
    anchorage_pressure = waiting_count / max(len(payload.vessels), 1) * 100
    congestion = min(100.0, utilization * 0.55 + anchorage_pressure * 0.45)
    severity = "CRITICAL" if congestion >= 80 else "HIGH" if congestion >= 60 else "MODERATE" if congestion >= 35 else "LOW"
    return {
        "waiting": round(total_waiting / max(len(waits), 1), 4),
        "total_waiting": round(total_waiting, 4),
        "utilization": round(utilization, 4),
        "anchorage": waiting_count,
        "anchorage_pressure": round(anchorage_pressure, 4),
        "congestion_percent": round(congestion, 4),
        "congestion_level": severity,
        "throughput": round(cargo / window * 24, 4),
        "schedule_duration": round(max((item["end_hour"] for item in assignments), default=0), 4),
        "measurement_window_hours": round(window, 4),
    }


def _vessel_priority(payload: BerthSimulationRequest):
    def constrainedness(vessel) -> int:
        # Fewer feasible berths means the vessel is more constrained and must be
        # placed earlier to avoid consuming its only valid slot.
        return sum(1 for berth in payload.berths if not _compatible(vessel, berth)[1])

    if payload.strategy == "ARRIVAL_ORDER":
        return lambda vessel: (vessel.arrival_hour, vessel.vessel_id)
    if payload.strategy == "ANCHORAGE_PRIORITY":
        return lambda vessel: (vessel.priority, -vessel.current_wait_hours, vessel.arrival_hour, vessel.vessel_id)
    if payload.strategy == "THROUGHPUT":
        return lambda vessel: (vessel.handling_hours, vessel.arrival_hour, vessel.vessel_id)
    return lambda vessel: (constrainedness(vessel), -vessel.current_wait_hours, vessel.arrival_hour, vessel.vessel_id)


def _assignment(vessel, berth, start: float, end: float, status: str, checks: dict) -> dict:
    changed = berth.berth_id != vessel.current_berth_id
    return {
        "vessel_id": vessel.vessel_id,
        "vessel_name": vessel.vessel_name,
        "berth_id": berth.berth_id,
        "previous_berth_id": vessel.current_berth_id,
        "arrival_hour": round(vessel.arrival_hour, 4),
        "start_hour": round(start, 4),
        "end_hour": round(end, 4),
        "wait_hours": round(start - vessel.arrival_hour, 4),
        "handling_hours": round(vessel.handling_hours, 4),
        "changed": changed,
        "status": status,
        "cargo_type": vessel.cargo_type,
        "required_depth_m": round(vessel.vessel_draft_m * 1.10, 4),
        "vessel_beam_m": vessel.vessel_beam_m,
        "terminal_id": berth.terminal_id,
        "required_cargo_rate_mt_day": round(vessel.cargo_requirement_mt / vessel.handling_hours * 24, 4) if vessel.cargo_requirement_mt else 0,
        "constraint_checks": checks,
        "explanation": (
            f"{berth.berth_id} is available at T+{start:.1f}h and satisfies terminal, length, beam, depth, "
            f"{vessel.cargo_type.lower()} handling and throughput constraints."
            if changed else
            f"{berth.berth_id} retains the current plan and satisfies all physical and operational constraints."
        ),
    }


def _options(payload: BerthSimulationRequest, vessel, berth_clock: dict[str, float]):
    candidates = []
    rejected = {}
    for berth in payload.berths:
        checks, reasons = _compatible(vessel, berth)
        if reasons:
            rejected[berth.berth_id] = reasons
            continue
        start = max(vessel.arrival_hour, berth_clock[berth.berth_id])
        end = start + vessel.handling_hours
        fit_penalty = berth.channel_depth_m - vessel.vessel_draft_m * 1.10 + (berth.max_vessel_length_m - vessel.vessel_length_m) / 100
        preferred_penalty = 0 if berth.berth_id == vessel.current_berth_id else 1
        candidates.append((berth, start, end, checks, fit_penalty, preferred_penalty))
    return candidates, rejected


def _smart_schedule(payload: BerthSimulationRequest, ordered, berth_clock: dict[str, float]):
    """Small-scenario branch search minimizing total wait, then makespan and churn."""
    if len(ordered) > 8:
        return None
    best: tuple | None = None
    best_assignments: list[dict] | None = None

    def search(index: int, clocks: dict[str, float], current: list[dict], total_wait: float) -> None:
        nonlocal best, best_assignments
        if best is not None and total_wait > best[0]:
            return
        if index == len(ordered):
            objective = (
                round(total_wait, 8),
                max((item["end_hour"] for item in current), default=0),
                sum(1 for item in current if item["changed"]),
                tuple(item["berth_id"] for item in current),
            )
            if best is None or objective < best:
                best = objective
                best_assignments = list(current)
            return
        vessel = ordered[index]
        candidates, _ = _options(payload, vessel, clocks)
        for berth, start, end, checks, fit_penalty, preferred_penalty in sorted(candidates, key=lambda item: (item[1], item[4], item[5], item[0].berth_id)):
            next_clocks = dict(clocks)
            next_clocks[berth.berth_id] = end
            item = _assignment(vessel, berth, start, end, "ALLOCATED", checks)
            search(index + 1, next_clocks, [*current, item], total_wait + item["wait_hours"])

    search(0, berth_clock, [], 0.0)
    return best_assignments


def _validate_assignments(payload: BerthSimulationRequest, assignments: list[dict], unscheduled: list[dict]) -> dict:
    vessel_by_id = {vessel.vessel_id: vessel for vessel in payload.vessels}
    berth_by_id = {berth.berth_id: berth for berth in payload.berths}
    accounted = [item["vessel_id"] for item in assignments] + [item["vessel_id"] for item in unscheduled]
    if len(accounted) != len(set(accounted)) or set(accounted) != set(vessel_by_id):
        raise ValueError("Schedule does not account for each vessel exactly once")
    for item in assignments:
        vessel = vessel_by_id[item["vessel_id"]]
        berth = berth_by_id[item["berth_id"]]
        if item["start_hour"] < vessel.arrival_hour or item["end_hour"] <= item["start_hour"]:
            raise ValueError(f"Invalid service window for {vessel.vessel_id}")
        if _compatible(vessel, berth)[1]:
            raise ValueError(f"Incompatible assignment for {vessel.vessel_id} at {berth.berth_id}")
    for berth_id in berth_by_id:
        windows = sorted(
            ((item["start_hour"], item["end_hour"]) for item in assignments if item["berth_id"] == berth_id),
            key=lambda window: window[0],
        )
        if any(previous[1] > current[0] for previous, current in zip(windows, windows[1:])):
            raise ValueError(f"Berth {berth_id} is double-booked")
    return {
        "complete_population": True,
        "no_berth_overlap": True,
        "arrival_constraint": True,
        "compatibility_enforced": True,
    }


def simulate_berth_schedule(payload: BerthSimulationRequest, db: Session | None = None) -> dict:
    """Generate baseline and optimized schedules with a shared measurement window."""
    baseline, baseline_unscheduled = _baseline_schedule(payload)
    berth_clock = {berth.berth_id: max(berth.available_from_hours, berth.maintenance_end_hours or 0) for berth in payload.berths}
    assignments: list[dict] = []
    unscheduled: list[dict] = []

    ordered = sorted(payload.vessels, key=_vessel_priority(payload))
    smart_assignments = _smart_schedule(payload, ordered, berth_clock) if payload.strategy == "SMART_BALANCED" else None
    if smart_assignments is not None:
        assignments = smart_assignments
    else:
        for vessel in ordered:
            candidates, rejected = _options(payload, vessel, berth_clock)
            if not candidates:
                unscheduled.append({"vessel_id": vessel.vessel_id, "vessel_name": vessel.vessel_name, "status": "NO_FEASIBLE_BERTH", "rejections": rejected})
                continue
            if payload.strategy == "THROUGHPUT":
                berth, start, end, checks, _, _ = min(candidates, key=lambda item: (item[2], item[1], item[4], item[0].berth_id))
            elif payload.strategy == "ARRIVAL_ORDER":
                berth, start, end, checks, _, _ = min(candidates, key=lambda item: (item[1], item[5], item[4], item[0].berth_id))
            else:
                berth, start, end, checks, _, _ = min(candidates, key=lambda item: (item[1], item[4], item[5], item[0].berth_id))
            berth_clock[berth.berth_id] = end
            assignments.append(_assignment(vessel, berth, start, end, "ALLOCATED", checks))

    baseline.sort(key=lambda item: (item["start_hour"], item["vessel_id"]))
    assignments.sort(key=lambda item: (item["start_hour"], item["vessel_id"]))
    measurement_window = max(
        payload.measurement_window_hours,
        max((item["end_hour"] for item in baseline), default=0),
        max((item["end_hour"] for item in assignments), default=0),
    )
    validation = _validate_assignments(payload, assignments, unscheduled)
    result = {
        "port_id": payload.port_id,
        "strategy": payload.strategy,
        "baseline_assignments": baseline,
        "assignments": assignments,
        "baseline_unscheduled": baseline_unscheduled,
        "unscheduled": unscheduled,
        "baseline_metrics": _metrics(payload, baseline, baseline_unscheduled, measurement_window),
        "optimized_metrics": _metrics(payload, assignments, unscheduled, measurement_window),
        "processed_vessels": len(assignments) + len(unscheduled),
        "method": "deterministic_constraint_scheduler_v3",
        "validation": {**validation, "shared_measurement_window_hours": round(measurement_window, 4)},
    }
    if db is not None:
        result["record_id"] = persist_result(
            db, task="berth_simulation", subject_id=payload.port_id, method=result["method"], version="3",
            inputs=payload.model_dump(), result=result,
            validation={"overlap_prevention": "per_berth_monotonic_clock", "arrival_constraint": "start_hour >= arrival_hour", "comparison_window": measurement_window},
        )
    return result
