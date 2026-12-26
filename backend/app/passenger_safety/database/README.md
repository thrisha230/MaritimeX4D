# Passenger Safety database

This compatibility package forwards older imports to the canonical
`backend.app.passenger_safety.postgresql` package. That package reuses the
shared application session from `backend.app.db.session` and the same Supabase
PostgreSQL `DATABASE_URL` used by Logistics.

The canonical schema migration remains
`database/alembic/versions/20261014_0004_passenger_safety.py` so Passenger
Safety participates in the same transactional Alembic history as Logistics.
It creates the PostgreSQL `ps_*` tables and uses PostgreSQL JSONB and
timezone-aware timestamp columns. No second database and no SQLite runtime
path are created by this package.

Module-owned PostgreSQL DDL and deployment instructions are under the adjacent
`../postgresql/` folder. Run
`python -m backend.app.passenger_safety.postgresql.migrate` from the repository
root to load the existing `backend/.env`, apply the shared Alembic history, and
verify every Passenger Safety table.
