import pytest

from backend.app.core.security import create_access_token, hash_password
from backend.app.db.models import InferenceRecord, Role, User
from backend.app.logistics.models.database import DelayAction, ETAPrediction, RouteOptimization
from backend.app.passenger_safety.models.database import PersonDetectionEvent
from backend.app.passenger_safety.services.persistence import persist_safety_event


def operator_headers(db):
    role = Role(name="LOGISTICS_OPERATOR")
    user = User(username="operator", password_hash=hash_password("operator-password"), roles=[role])
    db.add(user)
    db.commit()
    token = create_access_token(user.username, [role.name])
    return {"Authorization": f"Bearer {token}"}


def test_startup_and_sanitized_health(client, monkeypatch):
    import backend.app.health.routes as health_routes
    monkeypatch.setattr(health_routes, "database_status", lambda: ("connected", None))
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["api"] == "ok"
    serialized = response.text.lower()
    assert "database_url" not in serialized and "password" not in serialized


def test_operational_api_and_persistence(client, db):
    headers = operator_headers(db)
    delay = client.post("/api/v1/logistics/delay/predict", headers=headers, json={
        "vessels_waiting": 4, "queue_wait_hours": 2, "berth_occupancy_pct": 90,
        "port_congestion_score": 80, "route_operational_risk_score": 75,
    })
    assert delay.status_code == 200
    assert delay.json()["action_class"] == "HIGH_ACTION"
    routes = client.post("/api/v1/logistics/routes/optimize", headers=headers, json={
        "origin": "A", "destination": "B", "edges": [{
            "source": "A", "destination": "B", "distance_km": 10, "transit_hours": 2,
            "risk_score": 5, "operational_cost_usd": 100,
        }],
    })
    assert routes.status_code == 200
    assert routes.json()["routes"]["shortest"]["path"] == ["A", "B"]
    assert db.query(InferenceRecord).count() == 2
    assert db.query(DelayAction).one().action_class == "HIGH_ACTION"
    assert db.query(RouteOptimization).one().origin == "A"


def test_safety_event_has_normalized_detail_row(db):
    event_id = persist_safety_event(db, event_type="person_detection", result={
        "task": "person_detection",
        "image_width": 1280,
        "image_height": 720,
        "model_version": "test",
        "confidence_threshold": 0.35,
        "detections": [],
    }, model_version="test", camera_code="CAM-01")

    detail = db.get(PersonDetectionEvent, event_id)
    assert detail is not None
    assert detail.detection_count == 0
    assert detail.image_width == 1280


def test_predictive_endpoint_uses_validated_artifact_and_persists_detail(client, db):
    headers = operator_headers(db)
    response = client.post("/api/v1/logistics/eta/predict", headers=headers, json={"vessel_id": "419000001"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["model"] == "CatBoostRegressor"
    assert payload["predicted_transit_hours"] >= 0
    detail = db.get(ETAPrediction, payload["record_id"])
    assert detail is not None
    assert detail.vessel_id == "419000001"


def test_remaining_logistics_endpoints_preserve_traceable_contracts(client, db):
    headers = operator_headers(db)

    historical = client.post(
        "/api/v1/logistics/historical-delay/predict",
        headers=headers,
        json={"vessel_id": "419000001"},
    )
    assert historical.status_code == 200
    assert historical.json()["model"] == "ExtraTreesRegressor"
    assert historical.json()["model_version"]

    congestion = client.post(
        "/api/v1/logistics/congestion/predict",
        headers=headers,
        json={"port_id": "Dubai"},
    )
    assert congestion.status_code == 200
    assert congestion.json()["model"] == "ExtraTreesClassifier"
    assert congestion.json()["model_version"]
    assert 0 <= congestion.json()["confidence"] <= 1

    weather = client.post(
        "/api/v1/logistics/weather-risk/predict",
        headers=headers,
        json={"vessel_id": "419000001"},
    )
    assert weather.status_code == 200
    assert weather.json()["model"] == "ExtraTreesClassifier"
    assert weather.json()["weather_risk_class"] in {"Low", "Medium", "High"}
    assert 0 <= weather.json()["confidence"] <= 1
    assert set(weather.json()["observed_weather"]) == {
        "AT", "D", "SLP", "SST", "W", "Relative_Humidity", "Cloudiness",
        "Wave_Height_m", "Visibility_km",
    }

    ships = {
        "own_ship": {"vessel_id": "A", "latitude": 0, "longitude": 0, "sog_knots": 10, "cog_degrees": 90},
        "target_ship": {"vessel_id": "B", "latitude": 0, "longitude": 0.1, "sog_knots": 10, "cog_degrees": 270},
    }
    collision = client.post("/api/v1/logistics/collision/assess", headers=headers, json=ships)
    assert collision.status_code == 200
    assert collision.json()["method"] == "deterministic_cpa_tcpa"
    assert collision.json()["risk_category"] == "CRITICAL"
    assert collision.json()["ml_risk_category"] == "CRITICAL"
    assert collision.json()["ml_agrees_with_rule"] is True
    assert 0 <= collision.json()["ml_confidence"] <= 1

    avoidance = client.post("/api/v1/logistics/collision/avoidance", headers=headers, json=ships)
    assert avoidance.status_code == 200
    assert avoidance.json()["method"] == "course_speed_candidate_evaluator"
    assert avoidance.json()["alternatives"]

    berth = client.post("/api/v1/logistics/berths/allocate", headers=headers, json={
        "port_id": "Dubai", "vessel_length_m": 250, "vessel_draft_m": 12,
        "berths": [{
            "berth_id": "B1", "capacity": 8, "occupancy_pct": 20,
            "queue_wait_hours": 1, "channel_depth_m": 18, "max_vessel_length_m": 300,
        }],
    })
    assert berth.status_code == 200
    assert berth.json()["method"] == "operational_constraint_optimizer"
    assert berth.json()["recommended_berth"] == "B1"

    decision = client.post("/api/v1/logistics/decision-support", headers=headers, json={
        "mmsi": "419000001", "port_id": "Dubai", "origin": "Mumbai", "destination": "Dubai",
        "berths": [{
            "berth_id": "B1", "capacity": 8, "occupancy_pct": 20,
            "queue_wait_hours": 1, "channel_depth_m": 18, "max_vessel_length_m": 300,
        }],
        "route_edges": [{
            "source": "Mumbai", "destination": "Dubai", "distance_km": 1200,
            "transit_hours": 60, "risk_score": 20, "operational_cost_usd": 100000,
        }],
    })
    assert decision.status_code == 200
    assert decision.json()["method"] == "component_orchestration"
    assert decision.json()["eta"]["model_version"]
    assert decision.json()["routes"]["routes"]["best"]["path"] == ["Mumbai", "Dubai"]


def test_invalid_prediction_input_and_missing_route_graph_are_explicit(client, db):
    headers = operator_headers(db)
    invalid = client.post("/api/v1/logistics/eta/predict", headers=headers, json={"vessel_id": ""})
    assert invalid.status_code == 422
    assert invalid.json()["code"] == "VALIDATION_ERROR"

    missing_graph = client.post("/api/v1/logistics/routes/optimize", headers=headers, json={
        "origin": "Mumbai", "destination": "Dubai",
    })
    assert missing_graph.status_code == 503
    assert missing_graph.json()["code"] == "DEPENDENCY_UNAVAILABLE"
    assert missing_graph.json()["details"]["state"] == "BLOCKED_BY_DATA"


def test_model_metrics_report_real_model_and_operational_evaluations(client, db):
    headers = operator_headers(db)
    response = client.get("/api/v1/logistics/models/metrics", headers=headers)
    assert response.status_code == 200
    payload = response.json()
    assert set(payload) == {
            "eta", "historical_delay", "historical_delay_enhanced", "congestion", "weather_risk",
            "route_optimization_enhanced",
        "collision_risk", "route_optimization",
    }
    assert payload["eta"]["metrics"]["mae_hours"] >= 0
    assert payload["eta"]["evaluated_at"]
    assert payload["historical_delay"]["metrics"]["within_10_hours_rate"] >= 0
    assert payload["historical_delay_enhanced"]["status"] == "available"
    assert payload["historical_delay_enhanced"]["metrics"]["r2"] == pytest.approx(-0.006032532277950642)
    assert payload["congestion"]["metrics"]["accuracy"] >= 0
    assert payload["weather_risk"]["status"] == "available"
    assert payload["weather_risk"]["metrics"]["macro_f1"] >= 0
    assert payload["weather_risk"]["metrics"]["classes"] == ["High", "Low", "Medium"]
    assert payload["route_optimization_enhanced"]["status"] == "available"
    assert payload["route_optimization_enhanced"]["metrics"]["r2"] == pytest.approx(0.9035003828981013)
    collision = payload["collision_risk"]
    assert collision["status"] == "available"
    assert collision["evaluation_scope"] == "Rule-engine validation"
    assert collision["metrics"]["test_rows"] >= 4
    assert 0 <= collision["metrics"]["accuracy"] <= 1
    assert collision["ml_artifact"]["status"] == "available"
    assert collision["ml_artifact"]["metrics"]["macro_f1"] == pytest.approx(1.0)
    assert "not observed collision accuracy" in collision["ml_artifact"]["metrics"]["evaluation_type"]
    route = payload["route_optimization"]
    assert route["status"] == "available"
    assert route["evaluation_scope"] == "Operational efficiency"
    assert route["metrics"]["test_rows"] == 5000
    assert route["metrics"]["validation_pairs"] > 0
    for name in ("route_efficiency_pct", "estimated_fuel_savings_pct", "distance_reduction_pct", "optimization_improvement_pct"):
        assert 0 <= route["metrics"][name] <= 100


def test_safety_health_reports_unavailable_without_fake_models(client):
    response = client.get("/api/v1/safety/health")
    assert response.status_code == 200
    assert all(item["status"] == "unavailable" for item in response.json()["models"].values())
