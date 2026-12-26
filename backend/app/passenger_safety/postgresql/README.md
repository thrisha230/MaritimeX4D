# Passenger Safety PostgreSQL files

These files contain PostgreSQL-only DDL using `jsonb`, `timestamptz`, foreign
keys, named constraints, and PostgreSQL indexes. They create the eight `ps_*`
tables in the same Supabase database used by Logistics. They do not create a
second database.

Preferred deployment reads `DATABASE_URL` from `backend/.env` and applies the
shared Alembic chain:

```powershell
python -m backend.app.passenger_safety.postgresql.migrate
```

Verification without schema changes:

```powershell
python -m backend.app.passenger_safety.postgresql.migrate --verify-only
```

Administrators can alternatively run the raw PostgreSQL entry point:

```powershell
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/app/passenger_safety/postgresql/deploy.sql
```
