-- Passenger Safety PostgreSQL tables in the same Supabase database and schema as Logistics.
-- Alembic revision 20261014_0004 is the canonical automated deployment.

CREATE TABLE IF NOT EXISTS ps_videos (
    id varchar(36) PRIMARY KEY,
    original_filename varchar(255) NOT NULL,
    stored_filename varchar(255) NOT NULL UNIQUE,
    input_path text NOT NULL,
    output_path text,
    content_type varchar(100) NOT NULL,
    size_bytes integer NOT NULL,
    status varchar(20) NOT NULL,
    progress_pct double precision NOT NULL,
    error_message text,
    model_status jsonb NOT NULL,
    summary jsonb NOT NULL,
    uploaded_by varchar(100) NOT NULL,
    camera_code varchar(80),
    created_at timestamptz NOT NULL,
    started_at timestamptz,
    completed_at timestamptz,
    CONSTRAINT ck_ps_video_status CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
    CONSTRAINT ck_ps_video_progress CHECK (progress_pct >= 0 AND progress_pct <= 100)
);

CREATE TABLE IF NOT EXISTS ps_detections (
    id varchar(36) PRIMARY KEY,
    video_id varchar(36) NOT NULL REFERENCES ps_videos(id) ON DELETE CASCADE,
    detector varchar(30) NOT NULL,
    class_name varchar(120) NOT NULL,
    confidence double precision NOT NULL,
    frame_number integer NOT NULL,
    timestamp_seconds double precision NOT NULL,
    bbox jsonb NOT NULL,
    track_id integer,
    CONSTRAINT ck_ps_detection_confidence CHECK (confidence >= 0 AND confidence <= 1)
);

CREATE TABLE IF NOT EXISTS ps_person_tracks (
    id varchar(36) PRIMARY KEY,
    video_id varchar(36) NOT NULL REFERENCES ps_videos(id) ON DELETE CASCADE,
    track_id integer NOT NULL,
    frame_number integer NOT NULL,
    timestamp_seconds double precision NOT NULL,
    bbox jsonb NOT NULL,
    life_jacket_status varchar(30) NOT NULL,
    confidence double precision NOT NULL
);

CREATE TABLE IF NOT EXISTS ps_incidents (
    id varchar(36) PRIMARY KEY,
    video_id varchar(36) REFERENCES ps_videos(id) ON DELETE SET NULL,
    incident_type varchar(50) NOT NULL,
    severity varchar(20) NOT NULL,
    confidence double precision,
    timestamp_seconds double precision,
    camera_code varchar(80),
    zone_code varchar(80),
    status varchar(30) NOT NULL,
    details jsonb NOT NULL,
    created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS ps_alerts (
    id varchar(36) PRIMARY KEY,
    incident_id varchar(36) REFERENCES ps_incidents(id) ON DELETE SET NULL,
    alert_type varchar(50) NOT NULL,
    severity varchar(20) NOT NULL,
    message text NOT NULL,
    acknowledged boolean NOT NULL,
    acknowledged_by varchar(100),
    acknowledged_at timestamptz,
    created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS ps_vessel_layouts (
    id varchar(36) PRIMARY KEY,
    vessel_code varchar(100) NOT NULL,
    name varchar(160) NOT NULL,
    deck_code varchar(80) NOT NULL,
    graph jsonb NOT NULL,
    camera_zones jsonb NOT NULL,
    approved_procedure_reference text,
    active boolean NOT NULL,
    created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS ps_evacuation_routes (
    id varchar(36) PRIMARY KEY,
    layout_id varchar(36) NOT NULL REFERENCES ps_vessel_layouts(id) ON DELETE CASCADE,
    source_node varchar(100) NOT NULL,
    destination_node varchar(100) NOT NULL,
    path jsonb NOT NULL,
    distance double precision NOT NULL,
    blocked_nodes jsonb NOT NULL,
    advisory_warning text NOT NULL,
    created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS ps_evacuation_events (
    id varchar(36) PRIMARY KEY,
    layout_id varchar(36) NOT NULL REFERENCES ps_vessel_layouts(id) ON DELETE CASCADE,
    route_id varchar(36) REFERENCES ps_evacuation_routes(id) ON DELETE SET NULL,
    incident_id varchar(36) REFERENCES ps_incidents(id) ON DELETE SET NULL,
    requested_by varchar(100) NOT NULL,
    hazard_nodes jsonb NOT NULL,
    status varchar(30) NOT NULL,
    created_at timestamptz NOT NULL
);
