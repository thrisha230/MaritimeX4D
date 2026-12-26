-- Manual psql deployment in the existing PostgreSQL database.
-- psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/app/passenger_safety/postgresql/deploy.sql

\set ON_ERROR_STOP on

BEGIN;
\ir schema.sql
\ir indexes.sql
COMMIT;

\echo 'Passenger Safety PostgreSQL schema is ready in the shared database.'
