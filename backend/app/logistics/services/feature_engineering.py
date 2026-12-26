from __future__ import annotations

import math
from collections.abc import Mapping, Sequence
from typing import Any, cast

import pandas as pd

from backend.app.core.exceptions import DomainError


ETA_FEATURE_ORDER = [
    "planned_distance_km", "waypoint_count", "restricted_zone_count",
    "navigational_hazard_count", "route_conflict_zone_count", "turning_point_count",
    "channel_width_m", "channel_depth_m", "queue_wait_hours", "loading_hours",
    "unloading_hours", "port_service_hours", "customs_clearance_hours",
    "port_congestion_score", "navigation_complexity_score",
    "route_operational_risk_score", "geopolitical_risk_score", "seasonal_route_risk",
]

HISTORICAL_DELAY_FEATURE_ORDER = [
    "planned_distance_km", "queue_wait_hours", "vessels_waiting", "berth_occupancy_pct",
    "port_service_hours", "customs_clearance_hours", "port_congestion_score",
    "navigation_complexity_score", "route_operational_risk_score",
    "geopolitical_risk_score", "seasonal_route_risk",
]

HISTORICAL_DELAY_ENHANCED_FEATURE_ORDER = [
    "planned_distance_km", "alternative_distance_km", "route_distance_ratio",
    "waypoint_count", "hazard_load", "hazard_density", "turning_point_count",
    "channel_width_m", "channel_depth_m", "channel_clearance_ratio",
    "berth_capacity", "berth_occupancy_pct", "vessels_waiting", "queue_wait_hours",
    "queue_pressure", "berth_pressure", "loading_hours", "unloading_hours",
    "port_service_hours", "customs_clearance_hours", "processing_hours",
    "cargo_handling_capacity_mt_day", "cargo_handling_required_mt", "cargo_pressure",
    "historical_port_turnaround_hours", "port_congestion_score", "congestion_queue",
    "navigation_complexity_score", "route_operational_risk_score",
    "geopolitical_risk_score", "seasonal_route_risk", "risk_burden",
    "ais_mean_sog", "ais_std_sog", "ais_mean_draft", "ais_mean_cargo",
    "wx_mean_wind", "wx_max_wave", "wx_min_visibility", "wx_mean_pressure",
    "weather_exposure",
]

CONGESTION_FEATURE_ORDER = [
    "berth_occupancy_pct", "vessels_waiting", "queue_wait_hours",
    "historical_port_turnaround_hours", "loading_hours", "unloading_hours",
    "port_service_hours", "customs_clearance_hours", "cargo_handling_capacity_mt_day",
    "cargo_handling_required_mt", "navigation_complexity_score", "route_operational_risk_score",
]

# Audited columns available directly in approved Dataset 2 (ICOADS weather).
WEATHER_RISK_FEATURE_ORDER = [
    "AT", "D", "SLP", "SST", "W", "Relative_Humidity", "Cloudiness",
    "Wave_Height_m", "Visibility_km",
]

# The saved Colab workflow could not train collision risk because every encounter
# derived from the supplied AIS observations was LOW risk.  This contract is kept
# so a future, genuinely labelled artifact can be validated without changing the
# runtime API; it is not used unless such an artifact is published.
COLLISION_RISK_FEATURE_ORDER = [
    "own_sog", "target_sog", "own_cog", "target_cog",
    "course_difference", "separation_nm", "own_draft", "target_draft",
    "relative_speed_knots", "relative_bearing_degrees", "relative_course_degrees",
    "closing_ratio", "cpa_nm", "tcpa_minutes", "cpa_separation_ratio",
]

# Route transit time is deliberately based on a field already present on every
# frontend route edge.  The target (planned_transit_hours) is never an input.
ROUTE_OPTIMIZATION_FEATURE_ORDER = ["planned_distance_km"]

ROUTE_OPTIMIZATION_ENHANCED_FEATURE_ORDER = [
    "planned_distance_km", "alternative_distance_km", "route_distance_ratio", "waypoint_count",
    "hazard_load", "hazard_density", "turning_point_count", "channel_width_m", "channel_depth_m",
    "channel_clearance_ratio", "congestion_pressure", "port_congestion_score",
    "navigation_complexity_score", "geopolitical_risk_score", "seasonal_route_risk",
    "ais_mean_sog", "ais_std_sog", "ais_mean_draft", "ais_mean_cargo",
    "wx_mean_wind", "wx_max_wave", "wx_min_visibility", "wx_mean_pressure", "weather_exposure",
]


def _number(record: Mapping[str, object], name: str, default: float | None = None) -> float:
    value = record.get(name, default)
    try:
        result = float(cast(Any, value))
    except (TypeError, ValueError) as exc:
        raise DomainError(f"Required numeric feature is missing or invalid: {name}") from exc
    if not math.isfinite(result):
        raise DomainError(f"Required numeric feature is not finite: {name}")
    return 0.0 if result == 0 else result


def engineer_features(record: Mapping[str, object]) -> dict[str, float]:
    """Notebook-equivalent, target-independent operational feature formulas."""
    result: dict[str, float] = {}
    for key, value in record.items():
        try:
            numeric = float(cast(Any, value))  # preserves NumPy/Pandas numeric scalars from CSV rows
        except (TypeError, ValueError):
            continue
        if math.isfinite(numeric):
            result[key] = 0.0 if numeric == 0 else numeric
    eps = 1e-6
    planned_distance = _number(record, "planned_distance_km", 0)
    alternative_distance = _number(record, "alternative_distance_km", planned_distance)
    hazards = (
        _number(record, "navigational_hazard_count", 0)
        + _number(record, "restricted_zone_count", 0)
        + _number(record, "route_conflict_zone_count", 0)
    )
    queue_wait = _number(record, "queue_wait_hours", 0)
    vessels_waiting = _number(record, "vessels_waiting", 0)
    occupancy = _number(record, "berth_occupancy_pct", 0)
    capacity = _number(record, "cargo_handling_capacity_mt_day", 0)
    cargo = _number(record, "cargo_handling_required_mt", 0)
    result.update({
        "route_distance_ratio": planned_distance / max(alternative_distance, eps),
        "hazard_load": hazards,
        "hazard_density": hazards / max(planned_distance, eps),
        "queue_pressure": vessels_waiting * queue_wait,
        "berth_pressure": (occupancy / 100.0) * (1.0 + vessels_waiting),
        "processing_hours": sum(_number(record, key, 0) for key in (
            "loading_hours", "unloading_hours", "port_service_hours", "customs_clearance_hours"
        )),
        "cargo_pressure": cargo / max(capacity, eps),
        "risk_burden": sum(_number(record, key, 0) for key in (
            "route_operational_risk_score", "navigation_complexity_score",
            "seasonal_route_risk", "geopolitical_risk_score"
        )),
        "congestion_queue": _number(record, "port_congestion_score", 0) * (1.0 + queue_wait),
        "cost_per_km": _number(record, "estimated_route_operational_cost_usd", 0) / max(planned_distance, eps),
        "channel_clearance_ratio": _number(record, "channel_depth_m", 0) / max(_number(record, "channel_width_m", 0), eps),
        "congestion_pressure": (_number(record, "berth_occupancy_pct", 0) / 100.0) * (1.0 + vessels_waiting) + queue_wait,
    })
    if record.get("planned_transit_hours") not in (None, ""):
        # Diagnostic only. ETA model feature manifests are forbidden from including this target-derived value.
        result["planned_speed_kmh"] = planned_distance / max(_number(record, "planned_transit_hours"), eps)
    wave = _number(record, "wx_max_wave", _number(record, "Wave_Height_m", 0))
    wind = _number(record, "wx_mean_wind", _number(record, "WSPD", 0))
    visibility = _number(record, "wx_min_visibility", _number(record, "Visibility_km", 0))
    result["weather_exposure"] = wave * (1.0 + wind / 20.0) / max(visibility, 0.1)
    return {key: 0.0 if value == 0 else value for key, value in result.items()}


def build_feature_frame(record: Mapping[str, object], feature_order: Sequence[str]) -> pd.DataFrame:
    if len(feature_order) != len(set(feature_order)):
        raise DomainError("Artifact feature order contains duplicates")
    if "planned_transit_hours" in feature_order or "planned_speed_kmh" in feature_order:
        raise DomainError("ETA target leakage feature is forbidden by the production contract")
    engineered = engineer_features(record)
    values = {name: _number(engineered, name) for name in feature_order}
    return pd.DataFrame([values], columns=list(feature_order))
