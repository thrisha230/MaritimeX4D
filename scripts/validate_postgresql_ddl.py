"""Execute the manual PostgreSQL DDL in an isolated temporary schema.

The validation creates no permanent objects. PostgreSQL removes the temporary
schema at session end, and ``DISCARD TEMP`` is also issued explicitly.
"""

from __future__ import annotations

from pathlib import Path

from backend.app.core.config import PROJECT_ROOT
from backend.app.db.session import get_engine


POSTGRESQL_ROOT = PROJECT_ROOT / "database" / "postgresql"
SCRIPT_ORDER = (
    "extensions.sql",
    "initial_schema.sql",
    "domain_tables.sql",
    "indexes.sql",
    "reference_data.sql",
)
EXPECTED_TABLES = {
    "mx_berth_allocations",
    "mx_collision_assessments",
    "mx_collision_avoidance_results",
    "mx_congestion_predictions",
    "mx_decision_support_results",
    "mx_delay_actions",
    "mx_eta_predictions",
    "mx_fire_smoke_events",
    "mx_historical_delay_predictions",
    "mx_life_jacket_events",
    "mx_logistics_inference_records",
    "mx_model_registry",
    "mx_person_detection_events",
    "mx_roles",
    "mx_route_optimizations",
    "mx_safety_events",
    "mx_safety_risk_assessments",
    "mx_user_roles",
    "mx_users",
}
EXPECTED_ROLES = {
    "VIEWER",
    "SAFETY_OFFICER",
    "LOGISTICS_OPERATOR",
    "ADMIN",
    "SUPER_ADMIN",
    "LOGISTICS_MANAGER",
    "CAPTAIN",
    "PORT_OPERATOR",
    "SECURITY_OFFICER",
    "ML_ENGINEER",
    "ANALYST",
}


def validate() -> tuple[int, int]:
    engine = get_engine()
    if engine is None or engine.dialect.name != "postgresql":
        raise RuntimeError("A PostgreSQL DATABASE_URL is required")

    raw_connection = engine.raw_connection()
    try:
        raw_connection.autocommit = True
        with raw_connection.cursor() as cursor:
            cursor.execute("CREATE TEMP TABLE mx_ddl_validation_bootstrap (id integer)")
            cursor.execute("SET search_path TO pg_temp")
            for filename in SCRIPT_ORDER:
                script = (POSTGRESQL_ROOT / filename).read_text(encoding="utf-8")
                cursor.execute(script)
            cursor.execute(
                """
                SELECT tablename
                FROM pg_catalog.pg_tables
                WHERE schemaname = ANY (current_schemas(true))
                  AND schemaname LIKE 'pg_temp_%'
                  AND tablename LIKE 'mx_%'
                  AND tablename <> 'mx_ddl_validation_bootstrap'
                ORDER BY tablename
                """
            )
            actual_tables = {row[0] for row in cursor.fetchall()}
            missing = EXPECTED_TABLES - actual_tables
            unexpected = actual_tables - EXPECTED_TABLES
            if missing or unexpected:
                raise RuntimeError(
                    f"PostgreSQL DDL table mismatch; missing={sorted(missing)}, "
                    f"unexpected={sorted(unexpected)}"
                )
            cursor.execute("SELECT name FROM mx_roles ORDER BY name")
            actual_roles = {row[0] for row in cursor.fetchall()}
            if actual_roles != EXPECTED_ROLES:
                raise RuntimeError(
                    f"PostgreSQL role seed mismatch; missing={sorted(EXPECTED_ROLES - actual_roles)}, "
                    f"unexpected={sorted(actual_roles - EXPECTED_ROLES)}"
                )
            cursor.execute("DISCARD TEMP")
        return len(actual_tables), len(actual_roles)
    finally:
        raw_connection.close()


if __name__ == "__main__":
    table_count, required_role_count = validate()
    print(
        f"PostgreSQL DDL validation passed: tables={table_count}, "
        f"required_roles={required_role_count}, permanent_objects=0"
    )
