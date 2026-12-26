# MaritimeX 4D

MaritimeX 4D preserves the existing React/Vite interface and adds a production-oriented FastAPI + PostgreSQL backend with strict separation between Maritime Logistics and Passenger Safety.

```text
React -> FastAPI -> domain service -> validated model or operational algorithm
      -> PostgreSQL persistence -> JSON-safe response -> React
```

## Current repository evidence

- One executed Logistics notebook is present: `notebooks/maritime_logistics_ml_ETA_FEATURE_ENGINEERING_SAVED_OUTPUT.ipynb`.
- The three approved source Logistics CSV files are stored unchanged under `backend/data/logistics/raw/`.
- Validated Logistics artifacts are present for ETA, historical delay, and congestion; they were freshly trained from the three approved CSVs with MMSI-group-disjoint evaluation and SHA-256 binding.
- No Passenger Safety training notebook or model binary is present.
- Passenger Safety plots/images and a saved training-metrics JSON are preserved under `outputs/passenger_safety/`, but they are not treated as production model artifacts.

The three Logistics predictive endpoints perform real artifact-backed inference. Passenger Safety now provides persistent video jobs, Roboflow inference adapters, video-scoped ByteTrack IDs, optional independent fire/smoke detection, alerts, and graph-based advisory evacuation routes. It reports unavailable configuration instead of fabricating detections or paths. Berth allocation, deterministic Delay Action, CPA/TCPA, collision maneuver evaluation, and request-graph routing remain unchanged.

## Structure

```text
frontend/                         existing React UI; design preserved
backend/app/core/                 configuration, security, errors, serialization
backend/app/db/                   SQLAlchemy 2.x sessions and models
backend/app/auth/                 JWT login, password hashing, database RBAC
backend/app/logistics/            Logistics-only schemas, services and routes
backend/app/passenger_safety/     Safety-only schemas, services and routes
backend/model_artifacts/          validated production artifacts only
outputs/                          separated Logistics results and Safety evidence
backend/tests/                    unit and integration tests
database/alembic/                 explicit PostgreSQL migrations
database/postgresql/              PostgreSQL-only DDL, indexes and reference roles
scripts/                          offline export and schema-inspection utilities
notebooks/                        supplied executed notebook
docs/                             contracts and implementation report
```

## Configure and run

```powershell
python -m pip install -r backend/requirements.txt
py -3.13 -m venv .venv-inference
.\.venv-inference\Scripts\python.exe -m pip install -r backend\requirements-inference.txt
alembic -c database/alembic.ini upgrade head
python -m scripts.bootstrap_admin
.\.venv-inference\Scripts\python.exe scripts\run_local_roboflow.py
uvicorn backend.app.main:app --reload --port 8000
python -m backend.app.passenger_safety.workers.video_worker
npm --prefix frontend run dev
```

Passenger Safety RF-DETR runs locally on CPU at `127.0.0.1:9001`. Keep
`ROBOFLOW_API_KEY` only in `backend/.env`; it authorizes the initial private
model artifact download and is never sent to the browser. `run_platform.ps1`
starts local inference, the backend, and the existing frontend together.

Configuration is read from `backend/.env`; use `backend/.env.example` as the sanitized template. Secrets never belong in `VITE_*` variables. Startup never creates or migrates tables.

## Key APIs

- `GET /api/health`
- `POST /api/v1/auth/register`, `/login`; `GET /me`
- `POST /api/v1/logistics/eta/predict`
- `POST /api/v1/logistics/historical-delay/predict`
- `POST /api/v1/logistics/congestion/predict`
- `POST /api/v1/logistics/delay/predict`
- `POST /api/v1/logistics/berths/allocate`
- `POST /api/v1/logistics/collision/assess`, `/collision/avoidance`
- `POST /api/v1/logistics/routes/optimize`
- `POST /api/v1/logistics/decision-support`
- `GET /api/v1/safety/health`, `/models`
- `POST /api/v1/safety/videos`; `GET /videos/{id}/status`, `/result`, `/download`
- `GET /api/v1/safety/incidents`, `/alerts`; `POST /alerts/{id}/acknowledge`
- `POST /api/v1/safety/evacuation/calculate`; `GET /command-center`

The Passenger Safety endpoints are also available under the compatibility prefix `/api/passenger-safety`. See `docs/PASSENGER_SAFETY.md` for model configuration and operating instructions.

Business APIs use JWT authentication and database-backed permissions. `X-Role`, `X-Username`, and query-string roles are ignored.

## Offline Logistics export

With the approved datasets under `backend/data/logistics/raw/`, run:

```powershell
python -m scripts.export_latest_colab_logistics_models --task all
```

The exporter uses an MMSI-group-disjoint test split, computes genuine task-appropriate metrics, writes reports under `outputs/logistics/`, and writes SHA-256-bound production artifacts under `backend/model_artifacts/logistics/latest_colab/`. It never downloads or synthesizes data. The current artifacts have also been registered in PostgreSQL with `python -m scripts.register_model_artifacts --domain logistics`.

Generate or refresh the complete feature-output index with:

```powershell
python -m scripts.generate_all_feature_outputs
```

This produces real operational validation reports for every non-ML Logistics feature and explicit unavailable-status reports for Safety features whose validated artifacts are absent. `outputs/manifest.json` indexes all 11 Logistics and four Passenger Safety features.

## Verify

```powershell
pytest -q
npm --prefix frontend run build
```

See `docs/IMPLEMENTATION_REPORT.md` for the full evidence matrix, database state, endpoints, tests, and blockers.
