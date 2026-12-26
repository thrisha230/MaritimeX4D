"""Registry of Logistics task implementations.

Values are import paths rather than eagerly imported callables so individual
services stay independently testable and do not create circular imports.
"""

SERVICE_REGISTRY = {
    "eta": "backend.app.logistics.services.eta_service:predict_eta",
    "historical_delay": "backend.app.logistics.services.historical_delay_service:predict_historical_delay",
    "congestion": "backend.app.logistics.services.congestion_service:predict_congestion",
    "delay_action": "backend.app.logistics.services.delay_action_service:evaluate_delay_action",
    "berth_allocation": "backend.app.logistics.services.berth_service:allocate_berth",
    "berth_simulation": "backend.app.logistics.services.berth_simulation_service:simulate_berth_schedule",
    "collision_assessment": "backend.app.logistics.services.collision_service:assess_collision",
    "collision_avoidance": "backend.app.logistics.services.collision_avoidance_service:evaluate_avoidance",
    "route_optimization": "backend.app.logistics.services.route_service:optimize_routes",
    "decision_support": "backend.app.logistics.services.decision_support_service:build_decision_support",
    "operational_plan": "backend.app.logistics.services.decision_support_service:record_operational_plan",
}


def service_path(task: str) -> str:
    """Return the implementation path for a supported Logistics task."""
    try:
        return SERVICE_REGISTRY[task]
    except KeyError as exc:
        raise ValueError(f"Unsupported Logistics task: {task}") from exc


__all__ = ["SERVICE_REGISTRY", "service_path"]
