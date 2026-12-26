# API contract

All business endpoints are under `/api/v1`. JSON endpoints reject unknown fields. Validation errors use 422, invalid domain inputs 400, unknown resources 404, authorization failures 401/403, missing data/models/database 503, and unexpected failures 500.

## Public readiness

- `GET /api/health` — sanitized API, database, and validated artifact readiness.
- `GET /api/v1/safety/health` — sanitized Passenger Safety artifact readiness.

## Authentication

- `POST /api/v1/auth/register` — creates an active VIEWER account; password minimum 12 characters.
- `POST /api/v1/auth/login` — returns a JWT after PBKDF2 password verification.
- `GET /api/v1/auth/me` — returns database-backed identity and roles.
- `PUT /api/v1/auth/users/{username}/roles/{role_name}` — SUPER_ADMIN/ADMIN role grant using an existing reference role.

JWT role claims are not authoritative. Each request reloads the user and roles from PostgreSQL. `X-Role`, `X-Username`, and role query parameters are ignored.

## Maritime Logistics

- `POST /api/v1/logistics/eta/predict`
- `POST /api/v1/logistics/historical-delay/predict`
- `POST /api/v1/logistics/congestion/predict`
- `POST /api/v1/logistics/delay/predict`
- `POST /api/v1/logistics/berths/allocate`
- `POST /api/v1/logistics/collision/assess`
- `POST /api/v1/logistics/collision/avoidance`
- `GET /api/v1/logistics/collision-risk`
- `POST /api/v1/logistics/routes/optimize`
- `POST /api/v1/logistics/decision-support`
- `GET /api/v1/logistics/ports/{port_id}`
- `GET /api/v1/logistics/models/metrics`

Operational POST endpoints require `logistics:operate`; history/metadata GET endpoints require `read`. A* accepts a validated request graph because the supplied Dataset 3 has no route geometry in this repository. Omitting it yields `BLOCKED_BY_DATA`.

## Passenger Safety

- `POST /api/v1/safety/person/detect` — multipart image plus confidence/camera.
- `POST /api/v1/safety/fire-smoke/detect` — multipart image plus confidence/camera.
- `POST /api/v1/safety/life-jacket/detect` — multipart image plus confidence/camera.
- `POST /api/v1/safety/risk/assess` — exact trained feature dictionary.
- `GET /api/v1/safety/events`
- `GET /api/v1/safety/models`
- Compatibility event views: `GET /fire`, `/smoke`, `/life-jacket` under `/api/v1/safety`.

Safety inference requires `safety:operate`; event/model reads require `read`. Large video binaries are never stored in PostgreSQL.
