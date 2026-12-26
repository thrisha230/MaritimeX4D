# MaritimeX FastAPI backend

This backend keeps Logistics and Passenger Safety business code separate while sharing configuration, PostgreSQL, JWT authentication, errors, and serialization.

## Run

1. Copy `.env.example` to `.env` and set a PostgreSQL `DATABASE_URL` plus a random `JWT_SECRET_KEY` of at least 32 characters.
2. Install dependencies with `python -m pip install -r backend/requirements.txt`.
3. Apply schema explicitly with `alembic -c database/alembic.ini upgrade head`.
4. Start with `uvicorn backend.app.main:app --reload --port 8000`.

Bootstrap the first administrator interactively with `python -m scripts.bootstrap_admin`. After login, a SUPER_ADMIN can grant an existing database role through `PUT /api/v1/auth/users/{username}/roles/{role_name}`.

No migration or model training runs at API startup or request time.

## Artifact contract

Predictive artifacts are loaded only from `backend/model_artifacts` and require metadata, exact feature/class order, version, target/task, and SHA-256 binding. Missing or inconsistent artifacts return HTTP 503. Operational Logistics algorithms (delay action, berth constraints, CPA/TCPA, maneuver evaluation, A*) do not use fake serialized models.

The three source Logistics CSVs are available under `backend/data/logistics/raw/`. ETA, historical-delay, and congestion artifacts are available under `backend/model_artifacts/logistics/latest_colab/`, with held-out outputs under `outputs/logistics/` and active versions recorded in PostgreSQL. Passenger Safety model binaries remain absent; affected Safety endpoints report explicit unavailable states until validated artifacts are supplied.
