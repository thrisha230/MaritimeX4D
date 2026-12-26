# MaritimeX 4D implementation report

Date: 2026-10-07 (Asia/Calcutta)

## A — Final important project tree

```text
MaritimeX 4D/
├── frontend/                         preserved React/Vite UI
│   └── src/
│       ├── context/AuthContext.jsx   server-backed identity integration
│       └── services/{authApi,logisticsApi,passengerSafetyApi}.js
├── notebooks/
│   └── maritime_logistics_ml_ETA_FEATURE_ENGINEERING_SAVED_OUTPUT.ipynb
├── backend/
│   ├── app/
│   │   ├── core/                     shared configuration/security/errors
│   │   ├── db/                       SQLAlchemy 2.x
│   │   ├── auth/                     JWT + database RBAC
│   │   ├── health/
│   │   ├── logistics/                isolated Logistics domain
│   │   └── passenger_safety/         isolated Safety domain
│   ├── model_artifacts/              validated production artifacts only
│   ├── data/logistics/raw/            approved Dataset 1/2/3 CSV files
│   ├── tests/{auth,integration,logistics,passenger_safety}/
│   ├── .env.example
│   └── requirements.txt
├── database/
│   ├── alembic/versions/             three applied, non-destructive revisions
│   └── postgresql/                   PostgreSQL-only DDL and seed scripts
├── outputs/
│   ├── logistics/                     saved Colab + fresh held-out results
│   └── passenger_safety/              supplied evidence, provenance-labeled
├── scripts/
│   ├── export_latest_colab_logistics_models.py
│   ├── bootstrap_admin.py
│   └── inspect_database_schema.py
└── docs/{API_CONTRACT,TRAINING_CONTRACTS,IMPLEMENTATION_REPORT}.md
```

The approved Logistics datasets are stored unchanged under `backend/data/logistics/raw/`. The offline exporter was genuinely executed and created held-out outputs plus hash-bound ETA, historical-delay and congestion artifacts. The supplied Colab outputs and Passenger Safety evidence are preserved separately with provenance manifests.

## B — Files created

Each item gives path — domain — purpose — principal implementation/dependencies.

### Shared backend

- `backend/__init__.py`, `backend/app/__init__.py` — shared — Python package markers.
- `backend/app/main.py` — shared — FastAPI factory-level application, CORS, exception handlers and router registration — FastAPI.
- `backend/app/core/__init__.py` — shared — package marker.
- `backend/app/core/config.py` — shared — Pydantic environment settings, origin parsing and repository-relative paths — pydantic-settings.
- `backend/app/core/exceptions.py` — shared — 400/401/403/404/422/500/503 exception mapping — FastAPI.
- `backend/app/core/logging.py` — shared — environment-sensitive standard logging.
- `backend/app/core/security.py` — shared — 600,000-iteration PBKDF2 hashing and JWT encode/decode — python-jose.
- `backend/app/core/serialization.py` — shared — strict JSON conversion for NumPy/Pandas scalars, NaN/Infinity, datetime, boxes and negative zero.
- `backend/app/db/__init__.py`, `base.py`, `dependencies.py` — shared — SQLAlchemy package/base/dependency exports.
- `backend/app/db/session.py` — shared — cached SQLAlchemy 2.x engine, session dependency and sanitized connectivity check.
- `backend/app/db/models.py` — shared — namespaced users/roles, registry, Logistics inference and Safety event ORM models — SQLAlchemy/JSONB.
- `backend/app/auth/__init__.py` — shared — package marker.
- `backend/app/auth/schemas.py` — shared — register/login/token/user schemas — Pydantic.
- `backend/app/auth/service.py` — shared — database user registration/authentication.
- `backend/app/auth/rbac.py` — shared — bearer identity and explicit database-role permissions; ignores spoofable headers.
- `backend/app/auth/routes.py` — shared — `/register`, `/login`, `/me`.
- `backend/app/health/__init__.py`, `routes.py` — shared — sanitized API/database/hash-validated artifact readiness.
- `backend/.env.example` — shared — sanitized configuration keys.
- `backend/.env` — shared/local-only — ignored credential configuration using the user-supplied database URL and a generated JWT secret; values are intentionally omitted from this report.
- `backend/requirements.txt` — shared — exact runtime/test dependencies.
- `backend/README.md` — shared — setup, migration and artifact behavior.
- `backend/model_artifacts/README.md` — shared — production artifact acceptance rules.
- `backend/model_artifacts/logistics/latest_colab/{eta,historical_delay,congestion}/` — Logistics — validated model binaries, metadata, metrics and exact feature order.

### Maritime Logistics backend

- `backend/app/logistics/__init__.py`, `api/__init__.py`, `services/__init__.py` — Logistics — package markers.
- `backend/app/logistics/api/routes.py` — Logistics — canonical `/api/v1/logistics/*` endpoints and permission boundaries.
- `backend/app/logistics/schemas/__init__.py` — Logistics — public schema exports.
- `backend/app/logistics/schemas/common.py` — Logistics — strict base, vessel state and graph-edge schemas.
- `backend/app/logistics/schemas/eta.py` — Logistics — ETA request/response contract.
- `backend/app/logistics/schemas/historical_delay.py` — Logistics — historical-delay contract.
- `backend/app/logistics/schemas/congestion.py` — Logistics — congestion contract.
- `backend/app/logistics/schemas/delay_action.py` — Logistics — direct or vessel-backed rule input.
- `backend/app/logistics/schemas/berth.py` — Logistics — berth candidates, constraints and response.
- `backend/app/logistics/schemas/collision.py` — Logistics — CPA/TCPA and maneuver request contracts.
- `backend/app/logistics/schemas/routing.py` — Logistics — A* graph/objective/weight contract.
- `backend/app/logistics/schemas/decision_support.py` — Logistics — orchestration request.
- `backend/app/logistics/services/feature_engineering.py` — Logistics — audited feature formulas/order and ETA leakage guards — Pandas.
- `backend/app/logistics/services/data_service.py` — Logistics — approved Dataset 1/2/3 discovery, strict exact lookup, AIS/weather aggregation; no selector fallback — Pandas.
- `backend/app/logistics/services/model_loader.py` — Logistics — cached CatBoost/joblib loading with class, target, feature order, dataset SHA, artifact SHA and metric binding validation.
- `backend/app/logistics/services/eta_service.py` — Logistics — CatBoost transit/ETA flow and persistence.
- `backend/app/logistics/services/historical_delay_service.py` — Logistics — ExtraTrees historical-delay flow and persistence.
- `backend/app/logistics/services/congestion_service.py` — Logistics — ExtraTrees congestion inference/probability/action and persistence.
- `backend/app/logistics/services/delay_action_service.py` — Logistics — deterministic NORMAL/MONITOR/HIGH_ACTION thresholds and rule evidence.
- `backend/app/logistics/services/berth_service.py` — Logistics — depth/length/occupancy/capacity/cargo feasibility and ranking.
- `backend/app/logistics/services/collision_service.py` — Logistics — relative-position/velocity CPA/TCPA with diverging and zero-relative-velocity handling.
- `backend/app/logistics/services/collision_avoidance_service.py` — Logistics — course/speed candidate recomputation and ranking.
- `backend/app/logistics/services/route_service.py` — Logistics — A* shortest/safest/best objectives, disconnected/same-port handling and `-0.0` normalization.
- `backend/app/logistics/services/decision_support_service.py` — Logistics — component orchestration with explicit unavailable states.
- `backend/app/logistics/services/persistence.py` — Logistics — atomic audit-envelope plus normalized task-row persistence; database failures become 503.
- `backend/app/logistics/models/__init__.py`, `database.py` — Logistics — nine task-specific relational models linked to inference audit records.
- `backend/data/logistics/raw/dataset1_AIS_vessel_movement_complete-3.csv` — Logistics data — approved AIS vessel movement source, copied unchanged.
- `backend/data/logistics/raw/dataset2_ICOADS_marine_weather_complete-1.csv` — Logistics data — approved marine weather source, copied unchanged.
- `backend/data/logistics/raw/dataset3_custom_maritime_logistics_complete-1.csv` — Logistics data — approved route/port/logistics source, copied unchanged.

### Passenger Safety backend

- `backend/app/passenger_safety/__init__.py`, `api/__init__.py`, `services/__init__.py` — Passenger Safety — package markers.
- `backend/app/passenger_safety/api/routes.py` — Passenger Safety — canonical detect/risk/event/model routes and RBAC.
- `backend/app/passenger_safety/schemas/__init__.py` — Passenger Safety — public schema exports.
- `backend/app/passenger_safety/schemas/common.py` — Passenger Safety — strict boxes/detections.
- `backend/app/passenger_safety/schemas/detection.py`, `person_detection.py`, `fire_smoke.py`, `life_jacket.py` — Passenger Safety — task-separated detection responses.
- `backend/app/passenger_safety/schemas/safety_risk.py` — Passenger Safety — exact feature-map risk request.
- `backend/app/passenger_safety/schemas/safety_event.py` — Passenger Safety — persisted event response.
- `backend/app/passenger_safety/services/preprocessing.py` — Passenger Safety — bounded image decode, validation and RGB conversion — Pillow/NumPy.
- `backend/app/passenger_safety/services/model_loader.py` — Passenger Safety — cached YOLO/joblib loading with exact task/classes, artifact SHA and metric binding — Ultralytics/joblib.
- `backend/app/passenger_safety/services/detection.py` — Passenger Safety — actual YOLO execution, confidence filtering supplied to model, boxes/classes and persistence.
- `backend/app/passenger_safety/services/person_detection_service.py`, `fire_smoke_service.py`, `life_jacket_service.py` — Passenger Safety — isolated task adapters.
- `backend/app/passenger_safety/services/safety_risk_service.py` — Passenger Safety — exact ordered classification/regression inference when a validated artifact exists.
- `backend/app/passenger_safety/services/persistence.py` — Passenger Safety — atomic event plus normalized detection/risk persistence without video blobs.
- `backend/app/passenger_safety/models/__init__.py`, `database.py` — Passenger Safety — person, fire/smoke, life-jacket and risk tables linked to safety events.

### Database, scripts, tests and frontend integration

- `database/alembic.ini`, `alembic/env.py`, `alembic/script.py.mako` — shared database — environment-driven Alembic configuration.
- `database/alembic/versions/20261007_0001_initial.py` — shared database — transactional `mx_` audit/auth schema and reference roles.
- `database/alembic/versions/20261007_0002_domain_tables.py` — shared database — 13 normalized Logistics/Safety task tables with constraints and cascade foreign keys.
- `database/alembic/versions/20261007_0003_query_indexes.py` — shared database — audit-table indexes aligned to ORM query patterns.
- `database/postgresql/extensions.sql`, `initial_schema.sql`, `domain_tables.sql`, `indexes.sql`, `reference_data.sql`, `deploy.sql` — shared database — complete PostgreSQL-only environment validation, transactional DDL, indexes, idempotent role data and ordered `psql` deployment.
- `database/README.md` — shared database — explicit migration workflow.
- `scripts/export_latest_colab_logistics_models.py` — Logistics training — offline group-disjoint training/evaluation, output separation and hash-bound export — CatBoost/scikit-learn/Pandas/joblib.
- `scripts/bootstrap_admin.py` — shared security — interactive, non-shell-history SUPER_ADMIN bootstrap after migration.
- `scripts/inspect_database_schema.py` — shared database — read-only public table/column inventory.
- `scripts/validate_postgresql_ddl.py` — shared database — executes the manual DDL in a PostgreSQL temporary schema and verifies all 19 tables and 11 roles without permanent writes.
- `scripts/register_model_artifacts.py` — shared database — idempotent SHA-validated production artifact registration in PostgreSQL.
- `scripts/extract_saved_notebook_outputs.py` — shared tooling — decodes genuine embedded notebook outputs and writes a source-hash manifest without executing the notebook.
- `scripts/generate_all_feature_outputs.py` — shared tooling — generates dataset-provenanced operational outputs and explicit non-fake Safety availability reports.
- `outputs/logistics/` — Logistics — outputs for all 11 features: fresh predictive metrics/predictions, operational validation reports, and 122 outputs decoded from 31 executed Colab cells.
- `outputs/passenger_safety/` — Passenger Safety — status outputs for all four features plus eight supplied life-jacket evidence files and a SHA-256 provenance manifest.
- `outputs/manifest.json` — shared output index — counts and links all 15 feature outputs/statuses.
- `frontend/src/services/authApi.js` — frontend/shared — token login, identity lookup and logout.
- `backend/tests/conftest.py` — tests — isolated SQLite dependency fixture and TestClient.
- `backend/tests/auth/test_auth.py` — tests — password/JWT/expiry/login/RBAC/spoofing.
- `backend/tests/logistics/test_feature_engineering.py` — tests — formulas/order/leakage/non-finite handling.
- `backend/tests/logistics/test_data_and_artifacts.py` — tests — missing data, strict MMSI/port lookup, artifact and parity status.
- `backend/tests/logistics/test_operational_services.py` — tests — Delay Action, berth, CPA/TCPA, avoidance and A*.
- `backend/tests/logistics/test_serialization.py` — tests — scientific types, invalid floats and `-0.0`.
- `backend/tests/passenger_safety/test_preprocessing.py` — tests — valid/invalid/empty images.
- `backend/tests/passenger_safety/test_model_loading.py` — tests — missing models and parity status.
- `backend/tests/integration/test_api.py` — tests — startup, health, authenticated APIs, persistence and unavailable prediction behavior.
- `backend/tests/integration/test_database_config.py` — tests — environment-only PostgreSQL and Alembic/JSONB assets.
- `backend/tests/integration/test_outputs.py` — tests — complete 11+4 feature manifests, output existence, dataset provenance and non-fabricated Safety states.
- `docs/API_CONTRACT.md`, `TRAINING_CONTRACTS.md`, `IMPLEMENTATION_REPORT.md` — documentation — API, audited training contract and final report.

## C — Files modified

- `README.md` — replaced stale claims about nonexistent artifacts/data with the actual setup and blockers.
- `.env.example` — aligned names with implemented Pydantic settings and removed obsolete demo/Kaggle variables.
- `backend/.env`, `backend/.env.example`, `backend/app/core/config.py` — changed `DATA_ROOT` to `backend/data` for the requested backend-local datasets.
- `scripts/export_latest_colab_logistics_models.py` — changed its default training data root to `backend/data`.
- `pytest.ini` — points test discovery at `backend/tests`.
- `frontend/src/context/AuthContext.jsx` — loads `/auth/me`; UI role selection can no longer elevate beyond database roles.
- `frontend/src/services/passengerSafetyApi.js` — added canonical person/fire-smoke/life-jacket/risk/event clients without duplicating the existing service.
- `frontend/src/passenger_safety/pages/CrowdDensity.jsx` — removed random live values and labeled the view static.
- `frontend/src/passenger_safety/pages/ModelTrainingCenter.jsx` — removed random curves and false deployed/model-evidence claims.
- `frontend/src/passenger_safety/pages/ModelRegistryEvaluation.jsx` — removed random validation curve and labeled registry values static/unavailable.
- `frontend/src/passenger_safety/pages/SafetyCommandCenter.jsx` — removed random risk/event generation and labeled the panel static.
- `frontend/src/logistics/components/InteractiveMaritimeMap.jsx` — removed random speed mutation and labeled the map simulation.
- `frontend/dist/*` — regenerated by the successful production build; source design/components were preserved.

## D — Logistics matrix

| Feature | Notebook/data/target | Method/artifact | Backend/API/DB | Frontend/tests | Status |
|---|---|---|---|---|---|
| ETA | Logistics notebook; Dataset 3; `planned_transit_hours`; 18 leakage-safe fields | CatBoostRegressor; validated `.cbm` version `20261007T095228Z` | `eta_service`; `/eta/predict`; audit + `mx_eta_predictions` | ETA Intelligence; feature/artifact/integration tests | IMPLEMENTED; ARTIFACT AVAILABLE |
| Historical Delay | same notebook; Dataset 3; `historical_avg_delay_hours`; 11 fields | ExtraTreesRegressor; validated joblib version `20261007T095229Z` | `historical_delay_service`; `/historical-delay/predict`; audit + `mx_historical_delay_predictions` | Delay Prediction; data/artifact tests | IMPLEMENTED; ARTIFACT AVAILABLE |
| Congestion | same notebook; Dataset 3; `port_congestion_class`; 12 non-leaking fields | ExtraTreesClassifier; validated joblib version `20261007T095232Z` | `congestion_service`; `/congestion/predict`; audit + `mx_congestion_predictions` | Port Congestion; strict-port tests | IMPLEMENTED; ARTIFACT AVAILABLE |
| Delay Action | notebook derived target is not independent | deterministic 4-threshold rule; no artifact | `delay_action_service`; `/delay/predict`; audit + `mx_delay_actions` | Delay Prediction/Decision Center; rule tests | IMPLEMENTED; INVALID METHODOLOGY for prior ML classifier |
| Berth | request-supplied operational candidates | operational constraints/ranking | `berth_service`; `/berths/allocate`; audit + `mx_berth_allocations` | Port Congestion; feasibility tests | IMPLEMENTED for supplied request candidates |
| Collision | notebook CPA/TCPA; AIS dataset available | deterministic CPA/TCPA | `collision_service`; `/collision/assess`; audit + `mx_collision_assessments` | Collision Risk; math tests | IMPLEMENTED for supplied vessel states |
| Collision Avoidance | notebook requires candidate recomputation | course/speed evaluator | `collision_avoidance_service`; `/collision/avoidance`; audit + `mx_collision_avoidance_results` | Collision Risk; candidate tests | IMPLEMENTED |
| Shortest Route | notebook states no navigable geometry | A* distance | `route_service`; `/routes/optimize`; audit + `mx_route_optimizations` | Route Optimization; A* tests | IMPLEMENTED for request graph; BLOCKED BY DATA for repository graph |
| Safest Route | same | A* risk | same | same | IMPLEMENTED for request graph |
| Best Route | same | A* normalized time/risk/cost | same | same | IMPLEMENTED for request graph |
| Decision Support | orchestration, no new target | actual component calls; explicit unavailable states | `decision_support_service`; `/decision-support`; audit + `mx_decision_support_results` | Decision Center | IMPLEMENTED; routes require a supplied graph |

## E — Passenger Safety matrix

| Feature | Notebook/dataset/classes | Method/preprocessing/artifact | Backend/API/DB | Frontend/tests | Status |
|---|---|---|---|---|---|
| Person Detection | no notebook/dataset/class manifest | artifact-gated YOLO; validated RGB image decode; no `.pt` | `person_detection_service`; `/person/detect`; audit + `mx_person_detection_events` | canonical API client; preprocessing/loading tests | BLOCKED BY ARTIFACT + DATA |
| Fire/Smoke | no notebook/dataset/classes | artifact-gated YOLO; no `.pt` | `fire_smoke_service`; `/fire-smoke/detect`; audit + `mx_fire_smoke_events` | client + loading tests | BLOCKED BY ARTIFACT + DATA |
| Life Jacket | no notebook/model; saved JSON mentions `person_with_jacket`, `person_without_jacket` but is unbound | artifact-gated YOLO; no `.pt` | `life_jacket_service`; `/life-jacket/detect`; audit + `mx_life_jacket_events` | client + loading tests | BLOCKED BY ARTIFACT + DATA |
| Safety Risk | no notebook/target/features/task type | artifact-gated exact feature order; classification or regression | `safety_risk_service`; `/risk/assess`; audit + `mx_safety_risk_assessments` | client + loading tests | BLOCKED BY ARTIFACT + DATA |

Unsupported Safety ideas (crowd, fall/MOB, restricted zones, evacuation, tracking, training jobs) were not falsely implemented as trained AI. Existing corresponding UI panels remain clearly static/demo or will show an unavailable API state.

## F — Colab results

### Maritime Logistics saved notebook evidence

The original values below were read from saved executed cells and are preserved under `outputs/logistics/notebook_saved_run/`. They remain historical notebook evidence and are not relabeled as current artifact metrics.

- ETA saved comparison: CatBoost MAE 10.8233 h, RMSE 13.8387 h, R² 0.9043, within ±2 h 12.4%; later notebook audit labels production-artifact metrics unverified.
- Historical Delay best saved tolerance row: ExtraTrees MAE 6.1007 h, RMSE 7.0674 h, R² -0.014896, within ±10 h 81.5%. Negative R² is preserved.
- Congestion saved comparison: ExtraTrees accuracy 97.90%, precision 97.91%, recall 97.90%, F1 97.90%; another earlier executed cell selected CatBoost, so these values are not promoted to production.
- Delay Action experiment up to 99.70% used a derived rule target and is production-invalid; runtime reports rule consistency only.
- Collision notebook computed 3,887 encounters, all LOW. Its 100% value is deterministic rule consistency, not multiclass ML accuracy.
- Berth/avoidance/routes notebook 100% values are labeled solution/objective validation, not prediction accuracy, and were not re-executed here.

Fresh exporter results on a group-disjoint 1,033-row test partition are separately bound to the exact production artifacts:

- ETA: MAE 11.0504 h, RMSE 14.3464 h, R² 0.90062, within ±2 h 13.8432%.
- Historical delay: MAE 6.2632 h, RMSE 7.2493 h, R² -0.04391, within ±10 h 80.6389%. The negative R² is preserved.
- Congestion: accuracy 96.1278%, macro precision 97.3244%, macro recall 89.6909%, macro F1 92.9098%.

### Passenger Safety saved evidence

`frontend/public/training_results/training_metrics.json` records precision 0.0013, recall 0.2143, mAP@0.5 0.0019 and mAP@0.5:0.95 0.0003 after five epochs for two stated life-jacket classes. With no notebook, dataset manifest or exact artifact hash, this is unverified display evidence and not exposed as production model metrics.

## G — Artifacts

Validated production artifacts generated from the approved Logistics datasets:

- ETA `model.cbm` plus metadata, metrics and 18-field feature order; artifact SHA-256 `a24f0fc1…276a`.
- Historical-delay `model.joblib` plus metadata, metrics and 11-field feature order; artifact SHA-256 `dd032ff4…02f4`.
- Congestion `model.joblib` plus metadata, metrics and 12-field feature order; artifact SHA-256 `527445c8…c308`.

All three are active in `mx_model_registry`. Passenger Safety still requires `backend/model_artifacts/passenger_safety/{task}/` with an exact model, metadata/classes and bound metrics. No fake Safety artifact was created.

Delay Action, berth, CPA/TCPA, avoidance, A* and decision orchestration intentionally have no model artifact.

## H — Database

Supabase connectivity was verified and Alembic revision `20261007_0003` is applied at head. The shared database already contained legacy MaritimeX tables, including PostGIS catalog/spatial tables. Alembic comparison is explicitly scoped to the `mx_` namespace so future autogeneration cannot propose deleting those legacy tables. This implementation uses isolated tables:

- `mx_users`, `mx_roles`, `mx_user_roles` (many-to-many RBAC).
- `mx_model_registry`.
- `mx_logistics_inference_records` (JSONB request/result/validation snapshots).
- `mx_safety_events` (metadata/reference/result only; no video binaries).
- Nine normalized Logistics tables for ETA, historical delay, congestion, delay action, berth allocation, collision assessment/avoidance, routes and decision support.
- Four normalized Safety tables for person detection, fire/smoke, life-jacket compliance and safety-risk assessment.

The live schema contains 19 `mx_` tables. Each normalized task table has a cascade foreign key to its audit envelope, scalar query fields, JSONB only for naturally nested evidence, check constraints, and query indexes. `alembic check` reports no pending upgrade operations. The new tables do not use PostGIS; existing PostGIS objects were not modified. Normal API startup runs no DDL.

## I — API

Actual endpoints are documented in `docs/API_CONTRACT.md`. OpenAPI is available at `/docs`. Namespaces are `/api/v1/logistics`, `/api/v1/safety`, and `/api/v1/auth`; readiness is `/api/health`.

## J — Frontend connection

| Frontend page/group | Client → endpoint → service/model/method → DB |
|---|---|
| ETA Intelligence | `logisticsApi.predictETA` → `/logistics/eta/predict` → validated CatBoost artifact → audit + `mx_eta_predictions` |
| Delay Prediction | historical + delay clients → validated ExtraTrees regression + deterministic rule → audit + normalized task tables |
| Port Congestion | port/congestion/berth clients → strict data + validated ExtraTrees classifier/optimizer → audit + normalized task tables |
| Collision Risk | history/avoidance clients → CPA/TCPA candidate evaluator → audit + collision tables |
| Route Optimization | optimize client → A* objectives → audit + `mx_route_optimizations`; repository graph unavailable, request graph supported |
| Logistics Decision Center | decision client → component orchestration → audit + `mx_decision_support_results`; route component needs request edges |
| Safety detection integrations | `passengerSafetyApi` canonical multipart methods → artifact-gated YOLO services → Safety event + normalized detection table; artifacts unavailable |
| Safety Risk | canonical assess method → exact feature-order service → Safety event + `mx_safety_risk_assessments`; contract/artifact unavailable |
| Other Logistics/Safety pages | existing unsupported operational/demo panels are not presented as new backend ML; random production fallbacks were removed and key panels are labeled STATIC EXAMPLE/SIMULATED |

React does not connect to PostgreSQL. `AuthContext` derives real authorization only from `/auth/me`; display selection cannot grant server permissions.

## K — Tests

- Passed: 34 backend tests (`pytest -q`, including real ETA inference, normalized persistence and complete feature-output coverage).
- Failed: 0.
- Skipped: 2 — exact Logistics Colab/runtime parity and Passenger Safety inference/class parity, both explicitly blocked by missing validated inputs.
- Frontend: Vite production build passed; 2,778 modules transformed. The existing bundle-size warning remains (main chunk >500 kB).
- Python compile: passed for `backend`, `scripts`, and Alembic.
- Database: connection passed; migrations applied through `20261007_0003`; 19 scoped tables verified; `alembic check` reported no drift.
- Run: real Logistics training/export and API inference. Not run: Passenger Safety training/inference because the model binaries, notebooks and bound datasets are absent.

## L — Blockers

- BLOCKED BY ARTIFACT: all Passenger Safety model binaries/manifests are absent.
- BLOCKED BY ARTIFACT: exact saved-Colab/FastAPI parity remains unavailable because the supplied executed notebook did not include its exact serialized model/parity input; the fresh exporter artifacts have their own bound held-out outputs.
- BLOCKED BY DATA: repository-derived navigable route geometry is absent; the notebook itself says geometry was not supplied.
- INVALID METHODOLOGY: the notebook's Delay Action classifier learns a class derived from the same thresholds; it is disabled in favor of deterministic rules.
- UNVERIFIED EVIDENCE: saved Passenger Safety metrics have no supplied notebook/dataset/artifact binding.
- CONFIGURATION: resolved for PostgreSQL and JWT locally; future deployments must provide their own secrets.

## M — Security

- Secrets are environment-only and absent from source/examples/API output.
- The user-supplied database URL is stored only in ignored `backend/.env`; health returns only connectivity state.
- Passwords use salted PBKDF2-HMAC-SHA256; JWT has configured algorithm/expiry.
- Authorization reloads database roles; headers/query parameters cannot spoof roles.
- CORS is allowlist-driven.
- Artifacts require exact algorithm/task/target/features/classes, dataset SHA, artifact SHA and bound metric SHA.
- Database writes are transactional; failure is returned, not converted to success.
- Request validation forbids unknown fields and constrains coordinates, speed, course, confidence and image size.
- Because a database password was posted in chat, rotate it after setup and update only `backend/.env`.

## Acceptance result

Frontend preserved; FastAPI, PostgreSQL, SQLAlchemy, Alembic, JWT/RBAC, separated domains, operational Logistics algorithms, real Logistics predictive artifacts/outputs, artifact-gated Safety flows, normalized persistence, tests and frontend clients are implemented. Passenger Safety predictive completeness is intentionally not claimed until its missing model binaries and training provenance are provided.
