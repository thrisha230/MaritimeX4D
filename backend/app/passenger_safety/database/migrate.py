"""Compatibility entry point for the Passenger Safety PostgreSQL deployment."""

from backend.app.passenger_safety.postgresql.migrate import (
    EXPECTED_TABLES,
    main,
    upgrade_shared_database,
    verify_passenger_safety_schema,
)

__all__ = [
    "EXPECTED_TABLES",
    "main",
    "upgrade_shared_database",
    "verify_passenger_safety_schema",
]

if __name__ == "__main__":
    main()
