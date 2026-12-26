from io import BytesIO

from backend.app.core.config import get_settings
from backend.app.core.security import create_access_token, hash_password
from backend.app.db.models import Role, User
from backend.app.passenger_safety.models.database import SafetyAlert, SafetyIncident, SafetyVideo
from backend.app.passenger_safety.services.evacuation_service import calculate_safe_path
from backend.app.passenger_safety.services.roboflow_adapter import model_reference_status
from backend.app.passenger_safety.services.video_processor import _hazard_color, _hazard_kind


def safety_headers(db):
    role = Role(name="SAFETY_OFFICER")
    user = User(username="safety-operator", password_hash=hash_password("safe-password"), roles=[role])
    db.add(user)
    db.commit()
    return {"Authorization": f"Bearer {create_access_token(user.username, [role.name])}"}


def test_roboflow_reference_accepts_trained_model_id_or_version():
    status = model_reference_status(
        "smoke-ujvlk-2-rfdetr-small-t1"
    )
    assert status["available"] is True
    assert model_reference_status("life-jacket-project/4")["available"] is True
    assert model_reference_status("workspace/project/not-a-version")["available"] is False


def test_fire_smoke_labels_and_annotation_colors_are_isolated():
    assert _hazard_kind("Fire") == "fire"
    assert _hazard_kind("dense_smoke") == "smoke"
    assert _hazard_kind("person") is None
    assert _hazard_color("fire") == (0, 0, 255)
    assert _hazard_color("smoke") == (0, 165, 255)


def test_evacuations_avoid_blocked_nodes_and_target_exit():
    graph = {
        "nodes": [
            {"id": "A", "type": "passage"}, {"id": "B", "type": "passage"},
            {"id": "C", "type": "passage"}, {"id": "EXIT", "type": "exit"},
        ],
        "edges": [
            {"from": "A", "to": "B", "distance": 1}, {"from": "B", "to": "EXIT", "distance": 1},
            {"from": "A", "to": "C", "distance": 2}, {"from": "C", "to": "EXIT", "distance": 2},
        ],
    }
    result = calculate_safe_path(graph, "A", {"B"})
    assert result["path"] == ["A", "C", "EXIT"]
    assert "approved emergency procedures" in result["warning"]


def test_video_upload_validation_and_persistent_job(client, db, monkeypatch, tmp_path):
    headers = safety_headers(db)
    settings = get_settings()
    monkeypatch.setattr(settings, "passenger_safety_storage_root", tmp_path)
    monkeypatch.setattr(settings, "database_url", None)

    invalid = client.post(
        "/api/v1/safety/videos", headers=headers,
        files={"file": ("clip.mkv", BytesIO(b"not-video"), "video/x-matroska")},
    )
    assert invalid.status_code == 400

    queued = client.post(
        "/api/v1/safety/videos", headers=headers,
        files={"file": ("passengers.mp4", BytesIO(b"test-mp4-payload"), "video/mp4")},
        data={"camera_code": "CAM-DECK-1"},
    )
    assert queued.status_code == 202
    payload = queued.json()
    assert payload["status"] == "PENDING"
    row = db.get(SafetyVideo, payload["id"])
    assert row is not None
    assert row.camera_code == "CAM-DECK-1"
    assert row.uploaded_by == "safety-operator"
    assert row.model_status["task_type"] == "life_jacket"

    avi = client.post(
        "/api/v1/safety/videos", headers=headers,
        files={"file": ("passengers.avi", BytesIO(b"test-avi-payload"), "video/x-msvideo")},
    )
    assert avi.status_code == 202
    assert avi.json()["original_filename"] == "passengers.avi"

    fire_job = client.post(
        "/api/v1/safety/videos", headers=headers,
        files={"file": ("hazard.mp4", BytesIO(b"test-fire-payload"), "video/mp4")},
        data={"task_type": "fire_smoke"},
    )
    assert fire_job.status_code == 202
    assert fire_job.json()["model_status"]["task_type"] == "fire_smoke"

    alias = client.get(f"/api/passenger-safety/videos/{row.id}/status", headers=headers)
    assert alias.status_code == 200
    assert alias.json()["id"] == row.id


def test_layout_route_and_operator_acknowledgement(client, db):
    headers = safety_headers(db)
    graph = {
        "nodes": [
            {"id": "CABIN", "type": "passage"}, {"id": "STAIR", "type": "stairs"},
            {"id": "MUSTER", "type": "muster_station"},
        ],
        "edges": [
            {"from": "CABIN", "to": "STAIR", "distance": 3},
            {"from": "STAIR", "to": "MUSTER", "distance": 4},
        ],
    }
    created = client.post("/api/v1/safety/vessel-layouts", headers=headers, json={
        "vessel_code": "VESSEL-1", "name": "Deck one", "deck_code": "D1", "graph": graph,
        "approved_procedure_reference": "Vessel emergency plan section 4",
    })
    assert created.status_code == 201
    route = client.post("/api/v1/safety/evacuation/calculate", headers=headers, json={
        "layout_id": created.json()["id"], "source_node": "CABIN", "hazard_nodes": [],
    })
    assert route.status_code == 200
    assert route.json()["path"] == ["CABIN", "STAIR", "MUSTER"]
    assert route.json()["operator_confirmed"] is False

    incident = SafetyIncident(incident_type="FIRE", severity="CRITICAL", status="AI_DETECTED", details={})
    db.add(incident)
    db.flush()
    alert = SafetyAlert(incident_id=incident.id, alert_type="FIRE", severity="CRITICAL", message="Test")
    db.add(alert)
    db.commit()
    acknowledged = client.post(f"/api/v1/safety/alerts/{alert.id}/acknowledge", headers=headers)
    assert acknowledged.status_code == 200
    assert acknowledged.json()["acknowledged"] is True
    assert acknowledged.json()["acknowledged_by"] == "safety-operator"
    assert db.get(SafetyIncident, incident.id).status == "OPERATOR_ACKNOWLEDGED"


def test_command_center_reports_unique_passenger_jacket_metrics(client, db):
    headers = safety_headers(db)
    summaries = [
        {"wearing_life_jacket": 2, "not_wearing_life_jacket": 1, "unknown_status": 1},
        {"wearing_life_jacket": 1, "not_wearing_life_jacket": 0, "unknown_status": 1},
    ]
    for index, summary in enumerate(summaries):
        db.add(SafetyVideo(
            original_filename=f"passengers-{index}.mp4",
            stored_filename=f"stored-{index}.mp4",
            input_path=f"/tmp/stored-{index}.mp4",
            content_type="video/mp4",
            size_bytes=100,
            status="COMPLETED",
            progress_pct=100,
            model_status={},
            summary=summary,
            uploaded_by="safety-operator",
        ))
    db.commit()

    response = client.get("/api/v1/safety/command-center", headers=headers)
    assert response.status_code == 200
    stats = response.json()["stats"]
    assert stats["total_unique_passengers"] == 6
    assert stats["wearing_life_jacket"] == 3
    assert stats["not_wearing_life_jacket"] == 1
    assert stats["unknown_status"] == 2
    assert stats["safety_violations"] == 1
    assert stats["compliance_pct"] == 75.0
