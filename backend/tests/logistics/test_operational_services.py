import pytest

from backend.app.core.exceptions import ResourceNotFoundError
from backend.app.logistics.schemas.berth import (
    BerthAllocationRequest, BerthCandidate, BerthScheduleCandidate,
    BerthSimulationRequest, VesselScheduleCandidate,
)
from backend.app.logistics.schemas.collision import CollisionAvoidanceRequest, CollisionAssessmentRequest
from backend.app.logistics.schemas.common import RouteEdge, VesselState
from backend.app.logistics.schemas.delay_action import DelayActionRequest
from backend.app.logistics.schemas.routing import RouteOptimizationRequest
from backend.app.logistics.services.berth_service import allocate_berth
from backend.app.logistics.services.berth_simulation_service import simulate_berth_schedule
from backend.app.logistics.services.collision_avoidance_service import evaluate_avoidance
from backend.app.logistics.services.collision_service import assess_collision, calculate_cpa_tcpa
from backend.app.logistics.services.delay_action_service import evaluate_delay_action
from backend.app.logistics.services.route_service import optimize_routes


def ship(vessel_id, longitude, course):
    return VesselState(vessel_id=vessel_id, latitude=0, longitude=longitude, sog_knots=10, cog_degrees=course)


def test_cpa_tcpa_and_diverging(db):
    converging = calculate_cpa_tcpa(ship("A", 0, 90), ship("B", 8 / 60, 270))
    assert converging["cpa_nm"] == pytest.approx(0, abs=1e-8)
    assert converging["tcpa_minutes"] == pytest.approx(24, rel=1e-3)
    assert converging["risk_category"] == "CRITICAL"
    assert converging["relative_bearing_degrees"] == pytest.approx(0, abs=1e-8)
    assert converging["relative_course_degrees"] == pytest.approx(180, abs=1e-8)
    assert converging["closing_ratio"] > 0
    assert converging["cpa_separation_ratio"] == pytest.approx(0, abs=1e-8)
    diverging = calculate_cpa_tcpa(ship("A", 0, 270), ship("B", 8 / 60, 90))
    assert diverging["encounter_state"] == "DIVERGING"
    assert diverging["risk_category"] == "LOW"
    persisted = assess_collision(CollisionAssessmentRequest(own_ship=ship("A", 0, 90), target_ship=ship("B", 8 / 60, 270)), db)
    assert persisted["record_id"]


def test_collision_avoidance_recomputes_candidates(db):
    result = evaluate_avoidance(CollisionAvoidanceRequest(own_ship=ship("A", 0, 90), target_ship=ship("B", 8 / 60, 270)), db)
    assert result["alternatives"]
    assert result["recommended_maneuver"] in result["alternatives"]
    assert result["new_cpa_nm"] >= result["original_cpa_nm"]


def test_berth_constraints_and_ranking(db):
    payload = BerthAllocationRequest(port_id="CMB", vessel_length_m=200, vessel_draft_m=10, berths=[
        BerthCandidate(berth_id="B1", capacity=10, occupancy_pct=90, queue_wait_hours=5, channel_depth_m=9),
        BerthCandidate(berth_id="B2", capacity=10, occupancy_pct=20, queue_wait_hours=1, channel_depth_m=15, max_vessel_length_m=250),
    ])
    result = allocate_berth(payload, db)
    assert result["feasible"] is True
    assert result["recommended_berth"] == "B2"
    assert "depth" in result["alternatives"][0]["rejection_reasons"]
    assert result["allocation_status"] == "RECOMMENDED"
    assert result["estimated_berthing_hours"] == 1


def test_berth_allocator_rejects_operationally_unavailable_candidate(db):
    payload = BerthAllocationRequest(port_id="CMB", vessel_length_m=200, vessel_draft_m=10, berths=[
        BerthCandidate(
            berth_id="B1", capacity=10, occupancy_pct=0, queue_wait_hours=0,
            channel_depth_m=18, max_vessel_length_m=300, operational_status="MAINTENANCE",
        ),
        BerthCandidate(
            berth_id="B2", capacity=8, occupancy_pct=35, queue_wait_hours=2,
            channel_depth_m=15, max_vessel_length_m=250, operational_status="AVAILABLE",
        ),
    ])
    result = allocate_berth(payload, db)
    assert result["recommended_berth"] == "B2"
    assert "availability" in result["alternatives"][0]["rejection_reasons"]


def test_berth_simulation_respects_constraints_and_prevents_overlap():
    payload = BerthSimulationRequest(
        port_id="LKCMB",
        strategy="SMART_BALANCED",
        berths=[
            BerthScheduleCandidate(
                berth_id="B1", channel_depth_m=15, max_vessel_length_m=340,
                cargo_handling_capacity_mt_day=70000, available_from_hours=2,
            ),
            BerthScheduleCandidate(
                berth_id="B2", channel_depth_m=18, max_vessel_length_m=400,
                cargo_handling_capacity_mt_day=70000,
            ),
            BerthScheduleCandidate(
                berth_id="B3", channel_depth_m=20, max_vessel_length_m=450,
                cargo_handling_capacity_mt_day=70000, operational_status="MAINTENANCE",
            ),
        ],
        vessels=[
            VesselScheduleCandidate(
                vessel_id="V1", vessel_name="One", arrival_hour=1, vessel_length_m=390,
                vessel_draft_m=15, cargo_requirement_mt=10000, handling_hours=5,
                current_wait_hours=4, current_berth_id="B3",
            ),
            VesselScheduleCandidate(
                vessel_id="V2", vessel_name="Two", arrival_hour=2, vessel_length_m=300,
                vessel_draft_m=12, cargo_requirement_mt=8000, handling_hours=4,
                current_wait_hours=2, current_berth_id="B1",
            ),
            VesselScheduleCandidate(
                vessel_id="V3", vessel_name="Three", arrival_hour=3, vessel_length_m=300,
                vessel_draft_m=12, cargo_requirement_mt=8000, handling_hours=3,
                current_wait_hours=1, current_berth_id="B1",
            ),
        ],
    )
    result = simulate_berth_schedule(payload)
    assert result["processed_vessels"] == 3
    assert not result["unscheduled"]
    assert next(item for item in result["assignments"] if item["vessel_id"] == "V1")["berth_id"] == "B2"
    for assignment in result["assignments"]:
        assert assignment["start_hour"] >= assignment["arrival_hour"]
        assert assignment["berth_id"] != "B3"
    for berth_id in {item["berth_id"] for item in result["assignments"]}:
        intervals = sorted(
            (item["start_hour"], item["end_hour"])
            for item in result["assignments"] if item["berth_id"] == berth_id
        )
        assert all(previous[1] <= current[0] for previous, current in zip(intervals, intervals[1:]))
    assert result["optimized_metrics"]["waiting"] < result["baseline_metrics"]["waiting"]
    assert result["optimized_metrics"]["measurement_window_hours"] == result["baseline_metrics"]["measurement_window_hours"]
    assert result["baseline_metrics"]["total_waiting"] >= result["baseline_metrics"]["waiting"]


def test_berth_simulation_enforces_cargo_compatibility_and_rate():
    payload = BerthSimulationRequest(
        port_id="LKCMB",
        berths=[
            BerthScheduleCandidate(
                berth_id="BULK", channel_depth_m=18, max_vessel_length_m=400,
                cargo_handling_capacity_mt_day=100000, cargo_types=["BULK"],
            ),
            BerthScheduleCandidate(
                berth_id="SLOW", channel_depth_m=18, max_vessel_length_m=400,
                cargo_handling_capacity_mt_day=10000, cargo_types=["CONTAINER"],
            ),
            BerthScheduleCandidate(
                berth_id="CONTAINER", channel_depth_m=18, max_vessel_length_m=400,
                cargo_handling_capacity_mt_day=30000, cargo_types=["CONTAINER"],
            ),
        ],
        vessels=[VesselScheduleCandidate(
            vessel_id="V1", vessel_name="Container One", arrival_hour=0,
            vessel_length_m=300, vessel_draft_m=12, cargo_requirement_mt=10000,
            cargo_type="CONTAINER", handling_hours=10, current_berth_id="CONTAINER",
        )],
    )
    result = simulate_berth_schedule(payload)
    assert result["assignments"][0]["berth_id"] == "CONTAINER"
    assert result["assignments"][0]["constraint_checks"]["cargo_type"] is True
    assert result["assignments"][0]["constraint_checks"]["cargo_rate"] is True


def test_berth_simulation_enforces_optional_beam_constraint():
    payload = BerthSimulationRequest(
        port_id="LKCMB",
        berths=[BerthScheduleCandidate(
            berth_id="NARROW", channel_depth_m=18, max_vessel_length_m=400,
            max_vessel_beam_m=40, cargo_handling_capacity_mt_day=30000,
        )],
        vessels=[VesselScheduleCandidate(
            vessel_id="WIDE", vessel_name="Wide Container", arrival_hour=0,
            vessel_length_m=300, vessel_beam_m=48, vessel_draft_m=12,
            cargo_requirement_mt=5000, handling_hours=5, current_berth_id="NARROW",
        )],
    )
    result = simulate_berth_schedule(payload)
    assert not result["assignments"]
    assert result["unscheduled"][0]["rejections"]["NARROW"] == ["beam"]


def test_berth_simulation_enforces_terminal_restrictions():
    payload = BerthSimulationRequest(
        port_id="LKCMB",
        berths=[BerthScheduleCandidate(
            berth_id="JCT-1", terminal_id="JCT", channel_depth_m=18,
            max_vessel_length_m=400, cargo_handling_capacity_mt_day=30000,
        )],
        vessels=[VesselScheduleCandidate(
            vessel_id="CICT-ONLY", vessel_name="Restricted Vessel", arrival_hour=0,
            allowed_terminal_ids=["CICT"], vessel_length_m=300, vessel_draft_m=12,
            cargo_requirement_mt=5000, handling_hours=5, current_berth_id="JCT-1",
        )],
    )
    result = simulate_berth_schedule(payload)
    assert not result["assignments"]
    assert result["unscheduled"][0]["rejections"]["JCT-1"] == ["terminal"]


def test_delay_action_is_deterministic_not_ml(db):
    result = evaluate_delay_action(DelayActionRequest(
        vessels_waiting=5, queue_wait_hours=2, berth_occupancy_pct=90,
        port_congestion_score=80, route_operational_risk_score=20,
    ), db)
    assert result["action_class"] == "HIGH_ACTION"
    assert result["evaluation_type"] == "RULE_CONSISTENCY"


def route_payload(**updates):
    values = dict(origin="A", destination="D", edges=[
        RouteEdge(source="A", destination="B", distance_km=5, transit_hours=1, risk_score=90, operational_cost_usd=10),
        RouteEdge(source="B", destination="D", distance_km=5, transit_hours=1, risk_score=90, operational_cost_usd=10),
        RouteEdge(source="A", destination="C", distance_km=8, transit_hours=2, risk_score=5, operational_cost_usd=5),
        RouteEdge(source="C", destination="D", distance_km=8, transit_hours=2, risk_score=5, operational_cost_usd=5),
    ])
    values.update(updates)
    return RouteOptimizationRequest(**values)


def test_astar_objectives_and_negative_zero(db):
    result = optimize_routes(route_payload(), db)
    assert result["routes"]["shortest"]["path"] == ["A", "B", "D"]
    assert result["routes"]["safest"]["path"] == ["A", "C", "D"]
    same = optimize_routes(route_payload(destination="A"), db)
    assert same["routes"]["shortest"]["objective_score"] == 0.0
    assert str(same["routes"]["shortest"]["objective_score"]) != "-0.0"


def test_astar_invalid_and_disconnected(db):
    with pytest.raises(ResourceNotFoundError):
        optimize_routes(route_payload(destination="Z"), db)
