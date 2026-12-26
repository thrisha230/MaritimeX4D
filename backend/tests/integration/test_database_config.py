from pathlib import Path

import pytest
from pydantic import ValidationError

from backend.app.core.config import Settings, get_settings


def test_postgresql_is_environment_configured_without_source_exposure():
    settings = get_settings()
    assert settings.database_url and settings.database_url.startswith("postgresql://")
    source = Path("backend/app/core/config.py").read_text(encoding="utf-8")
    assert "supabase.com" not in source


def test_local_auth_bypass_is_rejected_outside_development():
    with pytest.raises(ValidationError, match="allowed only in development"):
        Settings(
            _env_file=None,
            environment="production",
            local_development_auth_bypass=True,
            local_development_auth_username="operator",
        )


def test_alembic_and_jsonb_schema_exist():
    initial = Path("database/alembic/versions/20261007_0001_initial.py").read_text(encoding="utf-8")
    domain = Path("database/alembic/versions/20261007_0002_domain_tables.py").read_text(encoding="utf-8")
    env = Path("database/alembic/env.py").read_text(encoding="utf-8")
    assert "postgresql.JSONB" in initial
    assert "mx_logistics_inference_records" in initial
    assert "mx_safety_events" in initial
    for table in (
        "mx_eta_predictions", "mx_historical_delay_predictions", "mx_congestion_predictions",
        "mx_delay_actions", "mx_berth_allocations", "mx_collision_assessments",
        "mx_collision_avoidance_results", "mx_route_optimizations", "mx_decision_support_results",
        "mx_person_detection_events", "mx_fire_smoke_events", "mx_life_jacket_events",
        "mx_safety_risk_assessments",
    ):
        assert table in domain
    assert 'name.startswith("mx_")' in env
    postgresql_root = Path("database/postgresql")
    assert postgresql_root.is_dir()
    assert not Path("database/sql").exists()
    combined_ddl = "\n".join(
        path.read_text(encoding="utf-8") for path in postgresql_root.glob("*.sql")
    ).lower()
    assert "jsonb" in combined_ddl
    assert "timestamptz" in combined_ddl
    assert "on conflict" in combined_ddl
    assert "begin;" in combined_ddl
    assert "commit;" in combined_ddl
    assert "comment on table" in combined_ddl
    deploy = (postgresql_root / "deploy.sql").read_text(encoding="utf-8")
    for filename in (
        "extensions.sql", "initial_schema.sql", "domain_tables.sql",
        "indexes.sql", "reference_data.sql",
    ):
        assert f"\\ir {filename}" in deploy
