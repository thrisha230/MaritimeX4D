-- Complete PostgreSQL deployment entry point for psql.
-- Usage:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/postgresql/deploy.sql

\set ON_ERROR_STOP on

\echo 'Validating PostgreSQL environment...'
\ir extensions.sql

\echo 'Creating MaritimeX core tables...'
\ir initial_schema.sql

\echo 'Creating normalized Logistics and Passenger Safety tables...'
\ir domain_tables.sql

\echo 'Creating query indexes...'
\ir indexes.sql

\echo 'Upserting reference roles...'
\ir reference_data.sql

\echo 'MaritimeX PostgreSQL deployment completed successfully.'
