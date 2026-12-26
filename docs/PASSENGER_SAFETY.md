# Passenger Safety operations

## What is implemented

Passenger Safety uses the existing FastAPI application, JWT/RBAC dependencies, SQLAlchemy session factory, PostgreSQL database, React shell, sidebar, and theme. Runtime records use the `ps_` table prefix and do not modify Logistics records.

The video workflow is:

1. An authorized operator uploads an MP4 to `POST /api/v1/safety/videos`.
2. FastAPI enforces the configured size limit, creates a safe UUID filename, and stores a `PENDING` job in PostgreSQL.
3. The in-process task starts the job when the API has a configured database. The persistent worker command also polls `PENDING` jobs, so queued work can resume after an API restart.
4. OpenCV reads frames sequentially. A single Supervision ByteTrack object is retained for that video.
5. The configured Roboflow life-jacket model runs on frames. A separately configured fire/smoke model runs independently.
6. Annotated video files are stored under controlled filesystem storage; only metadata and paths are stored in PostgreSQL.
7. Detections, video-scoped track IDs, timestamps, incidents, and alerts are persisted. The frontend polls job status and displays the protected result.

ByteTrack IDs are temporary video-specific track identifiers. They are not permanent identities or biometric identification.

## Roboflow configuration

Copy `backend/.env.example` to `backend/.env` and set secrets only in that backend file:

```dotenv
ROBOFLOW_API_KEY=your_private_key
ROBOFLOW_FIRE_SMOKE_API_KEY=your_fire_smoke_private_key
ROBOFLOW_INFERENCE_URL=http://127.0.0.1:9001
ROBOFLOW_INFERENCE_MODE=local
PASSENGER_SAFETY_FRAME_STRIDE=15
LIFE_JACKET_MODEL_ID=project-slug/version
FIRE_SMOKE_MODEL_ID=project-slug/version
LIFE_JACKET_SMOOTHING_WINDOW=7
LIFE_JACKET_SMOOTHING_MIN_OBSERVATIONS=3
LIFE_JACKET_SMOOTHING_CONSENSUS_RATIO=0.60
```

The backend sends JPEG frames only to the localhost inference service. The
service uses Roboflow's native `inference-models` RF-DETR CPU loader and keeps
the private model in memory. A model ID must be the versioned inference ID
shown on the trained model's Deploy page, such as `project-slug/3`.

Create the isolated runtime and start it before the API:

```powershell
C:\Users\TRISHA.R\AppData\Local\Programs\Python\Python313\python.exe -m venv .venv-inference
.\.venv-inference\Scripts\python.exe -m pip install -r backend\requirements-inference.txt
.\.venv-inference\Scripts\python.exe scripts\run_local_roboflow.py
```

The first model load needs internet access and an API key authorized to
download/deploy the private model. After the weights are cached, frame
inference is local and does not use the paid Serverless endpoint.

`PASSENGER_SAFETY_FRAME_STRIDE` controls hosted-inference usage. The default of
15 analyses roughly two frames per second for a 30 FPS video while retaining
every frame in the processed output. Lower values improve temporal resolution
but consume Roboflow credits faster.

Class names must match the trained model exactly. Configure comma-separated mappings with `LIFE_JACKET_WEARING_CLASSES` and `LIFE_JACKET_NOT_WEARING_CLASSES`. Unmapped model labels are displayed as `UNKNOWN`; they are never silently treated as compliant.

The configured project version uses combined person/status boxes with the
classes `person wearing life jacket` and `person not wearing life jacket`.
Each box is passed directly from Roboflow to the per-video ByteTrack instance;
no YOLO or secondary person detector is used. Recent classifications are
confidence-weighted per track. A label remains `UNCERTAIN` until the configured
minimum observation count and consensus ratio are satisfied.

Processed frames display `Person ID: N | Jacket: YES/NO/UNCERTAIN`. IDs reset
for each video, survive brief missed detections according to
`PASSENGER_SAFETY_LOST_TRACK_BUFFER`, and are not biometric identities. The
video summary and Command Center expose unique passengers, wearing, not
wearing, uncertain, compliance percentage, and safety violations.

The adapter rejects non-local inference URLs by design. Self-hosting still
requires model-download authorization and does not waive Roboflow model or plan
terms.

Set `FIRE_SMOKE_MODEL_ID` to the trained model ID or versioned model reference
shown by Roboflow Deploy. `ROBOFLOW_FIRE_SMOKE_API_KEY` is used only for
that detector and falls back to `ROBOFLOW_API_KEY` for backwards compatibility.
If `FIRE_SMOKE_MODEL_ID` is empty, the UI shows fire/smoke as unavailable. The
life-jacket model is never used to fabricate fire or smoke results.

## Install, migrate, and run

```powershell
python -m pip install -r backend/requirements.txt
python -m backend.app.passenger_safety.postgresql.migrate
uvicorn backend.app.main:app --reload --port 8000
npm --prefix frontend install --legacy-peer-deps
npm --prefix frontend run dev
```

The module migration command reads the existing `DATABASE_URL` from
`backend/.env`, applies the shared Alembic chain, and verifies all eight
Passenger Safety PostgreSQL tables. Raw PostgreSQL-only DDL is also available
under `backend/app/passenger_safety/postgresql/` for `psql`
administration.

For a production deployment, run at least one persistent worker process separately:

```powershell
python -m backend.app.passenger_safety.workers.video_worker
```

Job claiming uses an atomic `PENDING` → `PROCESSING` update, preventing the API task and worker from processing the same job. For high-volume horizontal deployments, use the organization's durable task queue and add stale-`PROCESSING` recovery/leases.

## Evacuation data

Create a vessel layout through `POST /api/v1/safety/vessel-layouts` or the Evacuation Routes screen. A graph contains:

```json
{
  "nodes": [
    {"id": "CABIN-A", "label": "Cabin A", "type": "passage", "x": 10, "y": 20},
    {"id": "MUSTER-1", "label": "Muster 1", "type": "muster_station", "x": 80, "y": 20}
  ],
  "edges": [
    {"from": "CABIN-A", "to": "MUSTER-1", "distance": 25, "one_way": false}
  ]
}
```

Routes are calculated only when a layout, source node, and exit or muster station exist. Hazard nodes are removed from the candidate graph. Every response is marked advisory and must be validated against approved emergency procedures.

## Storage and retention

Uploaded and processed videos are excluded from Git. Set `PASSENGER_SAFETY_STORAGE_ROOT` to controlled durable storage, restrict OS permissions to the API/worker identities, and implement the organization's approved retention schedule. Delete a video only through an audited retention task that removes both files and associated PostgreSQL metadata; no automatic retention period is assumed here.

## Verification

```powershell
python -m pytest -q
npm --prefix frontend run build
```

Common failures:

- `MODEL_VERSION_REQUIRED`: replace a workspace/project reference with `project-slug/version`.
- `ROBOFLOW_API_KEY is not configured`: set the private key in `backend/.env`, never a `VITE_*` variable.
- `LOCAL_INFERENCE_REQUIRED`: keep `ROBOFLOW_INFERENCE_URL` on localhost.
- Local HTTP `403`: authorize this API key for private-model self-hosted deployment.
- Job remains `PENDING`: start the persistent video worker and confirm the database migration is current.
- Job becomes `FAILED`: inspect server logs; confirm OpenCV can decode the MP4 codec and the inference server can access the configured model.
- Fire/smoke unavailable: configure an independent fire/smoke model; this state is intentional when none is supplied.
