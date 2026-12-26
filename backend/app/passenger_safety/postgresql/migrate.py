"""Deploy and verify Passenger Safety tables in the shared PostgreSQL database."""

from __future__ import annotations

import argparse
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, text

from backend.app.passenger_safety.postgresql.session import get_engine


EXPECTED_TABLES = frozenset({
    "ps_alerts",
    "ps_detections",
    "ps_evacuation_events",
    "ps_evacuation_routes",
    "ps_incidents",
    "ps_person_tracks",
    "ps_vessel_layouts",
    "ps_videos",
})
PROJECT_ROOT = Path(__file__).resolve().parents[4]


def upgrade_shared_database() -> None:
    """Apply the shared Alembic history using DATABASE_URL from backend/.env."""
    config = Config(str(PROJECT_ROOT / "database" / "alembic.ini"))
    config.set_main_option("script_location", str(PROJECT_ROOT / "database" / "alembic"))
    command.upgrade(config, "head")


def verify_passenger_safety_schema() -> tuple[str, list[str]]:
    """Require PostgreSQL and return the active revision and Passenger tables."""
    engine = get_engine()
    if engine is None:
        raise RuntimeError("DATABASE_URL is not configured in backend/.env")
    if engine.dialect.name != "postgresql":
        raise RuntimeError("Passenger Safety supports PostgreSQL only")

    with engine.connect() as connection:
        tables = sorted(name for name in inspect(connection).get_table_names() if name.startswith("ps_"))
        revision = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()

    missing = EXPECTED_TABLES.difference(tables)
    if missing:
        raise RuntimeError(f"Passenger Safety PostgreSQL tables are missing: {', '.join(sorted(missing))}")
    return revision, tables


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true", help="Check PostgreSQL without applying migrations")
    args = parser.parse_args()
    if not args.verify_only:
        upgrade_shared_database()
    revision, tables = verify_passenger_safety_schema()
    print(f"PostgreSQL Passenger Safety schema ready at revision {revision}")
    print("Tables: " + ", ".join(tables))


if __name__ == "__main__":
    main()
