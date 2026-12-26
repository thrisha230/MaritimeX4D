# PostgreSQL database deployment

The project database is PostgreSQL only, accessed through SQLAlchemy 2.x and the psycopg2 driver. Normal FastAPI startup never creates, drops, or migrates tables. MaritimeX tables use the `mx_` prefix so deployment does not overwrite similarly named tables already present in a shared Supabase PostgreSQL database.

From the repository root, configure `DATABASE_URL`, then run:

```powershell
alembic -c database/alembic.ini upgrade head
```

Use `alembic -c database/alembic.ini revision --autogenerate -m "description"` for future migrations. Alembic is the canonical migration history.

The PostgreSQL-native DDL is under `database/postgresql/`. For manual provisioning, execute `extensions.sql`, `initial_schema.sql`, `domain_tables.sql`, `indexes.sql`, and `reference_data.sql` in that order. These scripts intentionally use PostgreSQL behavior and types such as `jsonb`, `timestamptz`, `ON CONFLICT`, named check constraints, and cascade foreign keys. They are not SQLite, MySQL, or generic-database scripts. `domain_tables.sql` contains the normalized Logistics and Passenger Safety tables introduced in revision `20261007_0002`. PostGIS is not enabled because the persisted models do not use validated spatial columns.

For a complete manual deployment through `psql`:

```powershell
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f database/postgresql/deploy.sql
```

Alembic remains the canonical deployment method. To execute all manual DDL safely inside a session-local PostgreSQL temporary schema, run `python -m scripts.validate_postgresql_ddl`; it verifies all 19 tables and reference roles and creates no permanent objects.
