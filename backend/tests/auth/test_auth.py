from datetime import timedelta

import pytest

from backend.app.core.exceptions import AuthenticationError
from backend.app.core.config import get_settings
from backend.app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from backend.app.db.models import Role, User


def test_password_hash_is_salted_and_verifiable():
    first = hash_password("a-strong-password")
    second = hash_password("a-strong-password")
    assert first != second
    assert verify_password("a-strong-password", first)
    assert not verify_password("wrong-password", first)


def test_jwt_and_expiry():
    token = create_access_token("alice", ["VIEWER"])
    assert decode_access_token(token)["sub"] == "alice"
    expired = create_access_token("alice", ["VIEWER"], timedelta(seconds=-1))
    with pytest.raises(AuthenticationError):
        decode_access_token(expired)


def test_login_invalid_password_and_role_spoofing(client):
    created = client.post("/api/v1/auth/register", json={"username": "alice", "password": "very-strong-password"})
    assert created.status_code == 201
    assert client.post("/api/v1/auth/login", json={"username": "alice", "password": "wrong-password"}).status_code == 401
    login = client.post("/api/v1/auth/login", json={"username": "alice", "password": "very-strong-password"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    spoofed = client.post("/api/v1/logistics/berths/allocate", json={
        "port_id": "Colombo", "vessel_length_m": 200, "vessel_draft_m": 10,
        "cargo_requirement_mt": 1000,
        "berths": [{
            "berth_id": "B01", "capacity": 2, "occupancy_pct": 30,
            "queue_wait_hours": 1, "channel_depth_m": 15,
            "max_vessel_length_m": 300, "cargo_handling_capacity_mt_day": 5000,
        }],
    }, headers={"X-Role": "SUPER_ADMIN", "Authorization": f"Bearer {token}"})
    assert spoofed.status_code == 403


def test_first_email_login_creates_viewer_without_role_escalation(client):
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "New.Operator@Example.com", "password": "first-login-password"},
    )
    assert login.status_code == 200
    assert login.json()["active_role"] == "VIEWER"

    token = login.json()["access_token"]
    identity = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert identity.status_code == 200
    assert identity.json()["username"] == "new.operator@example.com"
    assert identity.json()["roles"] == ["VIEWER"]

    escalation = client.post(
        "/api/v1/auth/switch-role",
        headers={"Authorization": f"Bearer {token}"},
        json={"role": "SUPER_ADMIN"},
    )
    assert escalation.status_code == 403


def test_email_login_can_select_operational_role_but_not_super_admin(client):
    selected = client.post(
        "/api/v1/auth/login",
        json={
            "username": "captain@example.com",
            "password": "captain-password",
            "role": "CAPTAIN",
        },
    )
    assert selected.status_code == 200
    assert selected.json()["active_role"] == "CAPTAIN"
    identity = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {selected.json()['access_token']}"},
    )
    assert set(identity.json()["roles"]) == {"VIEWER", "CAPTAIN"}

    forbidden = client.post(
        "/api/v1/auth/login",
        json={
            "username": "admin-wannabe@example.com",
            "password": "administrator-password",
            "role": "SUPER_ADMIN",
        },
    )
    assert forbidden.status_code == 401


def test_development_permissive_gmail_login_accepts_any_nonempty_password(client, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "environment", "development")
    monkeypatch.setattr(settings, "development_permissive_gmail_login", True)

    first = client.post(
        "/api/v1/auth/login",
        json={"username": "demo@gmail.com", "password": "x", "role": "VIEWER"},
    )
    assert first.status_code == 200

    second = client.post(
        "/api/v1/auth/login",
        json={"username": "demo@gmail.com", "password": "anything", "role": "VIEWER"},
    )
    assert second.status_code == 200

    empty = client.post(
        "/api/v1/auth/login",
        json={"username": "demo@gmail.com", "password": "", "role": "VIEWER"},
    )
    assert empty.status_code == 401


def test_swagger_oauth2_form_token_authorizes_protected_endpoint(client, db):
    role = Role(name="LOGISTICS_OPERATOR")
    user = User(
        username="swagger-operator",
        password_hash=hash_password("swagger-operator-password"),
        roles=[role],
    )
    db.add(user)
    db.commit()

    token_response = client.post(
        "/api/v1/auth/token",
        data={"username": user.username, "password": "swagger-operator-password"},
    )
    assert token_response.status_code == 200
    token = token_response.json()["access_token"]
    response = client.post(
        "/api/v1/logistics/delay/predict",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "vessels_waiting": 0,
            "queue_wait_hours": 0,
            "berth_occupancy_pct": 0,
            "port_congestion_score": 0,
            "route_operational_risk_score": 0,
        },
    )
    assert response.status_code == 200


def test_openapi_explains_authentication_and_documents_protected_errors(client):
    schema = client.get("/openapi.json").json()
    security_schemes = schema["components"]["securitySchemes"]
    oauth2 = security_schemes["MaritimeX database login"]
    assert oauth2["flows"]["password"]["tokenUrl"] == "/api/v1/auth/token"

    eta_operation = schema["paths"]["/api/v1/logistics/eta/predict"]["post"]
    assert eta_operation["security"] == [{"MaritimeX database login": []}]
    assert "401" in eta_operation["responses"]
    assert "403" in eta_operation["responses"]

    eta_schema = schema["components"]["schemas"]["ETARequest"]
    assert eta_schema["properties"]["vessel_id"]["examples"] == ["419000001"]


def test_header_only_role_spoof_is_unauthenticated(client):
    response = client.get("/api/v1/logistics/models/metrics", headers={"X-Role": "SUPER_ADMIN", "X-Username": "admin"})
    assert response.status_code == 401


def test_explicit_local_development_bypass_uses_database_role(client, db, monkeypatch):
    role = Role(name="LOGISTICS_OPERATOR")
    user = User(
        username="local-swagger-operator",
        password_hash=hash_password("local-swagger-password"),
        roles=[role],
    )
    db.add(user)
    db.commit()
    settings = get_settings()
    monkeypatch.setattr(settings, "environment", "development")
    monkeypatch.setattr(settings, "local_development_auth_bypass", True)
    monkeypatch.setattr(settings, "local_development_auth_username", user.username)
    monkeypatch.setattr(settings, "local_development_default_role", "LOGISTICS_OPERATOR")

    response = client.post(
        "/api/v1/logistics/delay/predict",
        json={
            "vessels_waiting": 0,
            "queue_wait_hours": 0,
            "berth_occupancy_pct": 0,
            "port_congestion_score": 0,
            "route_operational_risk_score": 0,
        },
    )
    assert response.status_code == 200


def test_user_can_switch_only_between_database_assigned_roles(client, db):
    viewer = Role(name="VIEWER")
    operator = Role(name="LOGISTICS_OPERATOR")
    user = User(
        username="multi-role-user",
        password_hash=hash_password("multi-role-password"),
        roles=[viewer, operator],
    )
    db.add(user)
    db.commit()

    viewer_token = create_access_token(
        user.username,
        [viewer.name, operator.name],
        active_role="VIEWER",
    )
    viewer_headers = {"Authorization": f"Bearer {viewer_token}"}
    payload = {
        "vessels_waiting": 0,
        "queue_wait_hours": 0,
        "berth_occupancy_pct": 0,
        "port_congestion_score": 0,
        "route_operational_risk_score": 0,
    }
    assert client.post("/api/v1/logistics/delay/predict", headers=viewer_headers, json=payload).status_code == 200
    berth_payload = {
        "port_id": "Colombo",
        "vessel_length_m": 200,
        "vessel_draft_m": 10,
        "cargo_requirement_mt": 1000,
        "berths": [{
            "berth_id": "B01",
            "capacity": 2,
            "occupancy_pct": 30,
            "queue_wait_hours": 1,
            "channel_depth_m": 15,
            "max_vessel_length_m": 300,
            "cargo_handling_capacity_mt_day": 5000,
        }],
    }
    assert client.post("/api/v1/logistics/berths/allocate", headers=viewer_headers, json=berth_payload).status_code == 403

    switched = client.post(
        "/api/v1/auth/switch-role",
        headers=viewer_headers,
        json={"role": "LOGISTICS_OPERATOR"},
    )
    assert switched.status_code == 200
    assert switched.json()["active_role"] == "LOGISTICS_OPERATOR"
    operator_headers = {"Authorization": f"Bearer {switched.json()['access_token']}"}
    identity = client.get("/api/v1/auth/me", headers=operator_headers)
    assert identity.status_code == 200
    assert identity.json()["active_role"] == "LOGISTICS_OPERATOR"
    assert client.post("/api/v1/logistics/delay/predict", headers=operator_headers, json=payload).status_code == 200
    assert client.post("/api/v1/logistics/berths/allocate", headers=operator_headers, json=berth_payload).status_code == 200

    forbidden = client.post(
        "/api/v1/auth/switch-role",
        headers=operator_headers,
        json={"role": "SUPER_ADMIN"},
    )
    assert forbidden.status_code == 403


def test_database_admin_can_grant_existing_role(client, db):
    admin_role = Role(name="SUPER_ADMIN")
    operator_role = Role(name="LOGISTICS_OPERATOR")
    admin = User(username="rootadmin", password_hash=hash_password("administrator-password"), roles=[admin_role])
    target = User(username="bob", password_hash=hash_password("another-strong-password"), roles=[])
    db.add_all([admin, target, operator_role])
    db.commit()
    token = create_access_token(admin.username, [admin_role.name])
    response = client.put(
        "/api/v1/auth/users/bob/roles/LOGISTICS_OPERATOR",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    assert "LOGISTICS_OPERATOR" in response.json()["roles"]
