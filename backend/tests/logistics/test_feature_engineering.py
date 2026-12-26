import math

import pytest

from backend.app.core.exceptions import DomainError
from backend.app.logistics.services.feature_engineering import build_feature_frame, engineer_features


def test_notebook_operational_formulas():
    result = engineer_features({
        "planned_distance_km": 200, "alternative_distance_km": 250,
        "navigational_hazard_count": 2, "restricted_zone_count": 1, "route_conflict_zone_count": 1,
        "vessels_waiting": 3, "queue_wait_hours": 4, "berth_occupancy_pct": 80,
        "loading_hours": 2, "unloading_hours": 3, "port_service_hours": 4, "customs_clearance_hours": 1,
        "cargo_handling_required_mt": 100, "cargo_handling_capacity_mt_day": 200,
        "route_operational_risk_score": 10, "navigation_complexity_score": 20,
        "seasonal_route_risk": 5, "geopolitical_risk_score": 5,
        "port_congestion_score": 60, "estimated_route_operational_cost_usd": 1000,
    })
    assert result["route_distance_ratio"] == pytest.approx(0.8)
    assert result["hazard_load"] == 4
    assert result["hazard_density"] == pytest.approx(0.02)
    assert result["queue_pressure"] == 12
    assert result["berth_pressure"] == pytest.approx(3.2)
    assert result["processing_hours"] == 10
    assert result["cargo_pressure"] == pytest.approx(0.5)
    assert result["risk_burden"] == 40
    assert result["congestion_queue"] == 300
    assert result["cost_per_km"] == 5


def test_exact_feature_order_and_target_leakage_guard():
    frame = build_feature_frame({"a": 2, "b": 1}, ["b", "a"])
    assert list(frame.columns) == ["b", "a"]
    assert frame.iloc[0].tolist() == [1, 2]
    with pytest.raises(DomainError):
        build_feature_frame({"planned_transit_hours": 2}, ["planned_transit_hours"])
    with pytest.raises(DomainError):
        build_feature_frame({"a": math.nan}, ["a"])
