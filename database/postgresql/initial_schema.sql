-- MaritimeX PostgreSQL core schema.
-- Mirrors Alembic revision 20261007_0001 for manual review/provisioning.

BEGIN;

CREATE TABLE IF NOT EXISTS mx_roles (
    id varchar(36) PRIMARY KEY,
    name varchar(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS mx_users (
    id varchar(36) PRIMARY KEY,
    username varchar(100) NOT NULL UNIQUE,
    password_hash text NOT NULL,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mx_user_roles (
    user_id varchar(36) NOT NULL,
    role_id varchar(36) NOT NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_mx_user_roles_user
        FOREIGN KEY (user_id)
        REFERENCES mx_users(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_mx_user_roles_role
        FOREIGN KEY (role_id)
        REFERENCES mx_roles(id)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS mx_model_registry (
    id varchar(36) PRIMARY KEY,
    domain varchar(40) NOT NULL,
    task varchar(80) NOT NULL,
    version varchar(100) NOT NULL,
    algorithm varchar(100) NOT NULL,
    artifact_sha256 varchar(64) NOT NULL,
    metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_mx_model_registry_sha256
        CHECK (artifact_sha256 ~ '^[0-9a-f]{64}$')
);

CREATE TABLE IF NOT EXISTS mx_logistics_inference_records (
    id varchar(36) PRIMARY KEY,
    task varchar(80) NOT NULL,
    subject_id varchar(100),
    model_or_method varchar(100) NOT NULL,
    model_version varchar(100),
    input_snapshot jsonb NOT NULL,
    result jsonb NOT NULL,
    validation jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mx_safety_events (
    id varchar(36) PRIMARY KEY,
    event_type varchar(80) NOT NULL,
    severity varchar(30),
    camera_code varchar(80),
    media_reference text,
    model_version varchar(100),
    result jsonb NOT NULL,
    acknowledged boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_mx_safety_severity
        CHECK (
            severity IS NULL
            OR severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')
        )
);

COMMENT ON TABLE mx_roles IS
    'Database-backed MaritimeX authorization roles.';
COMMENT ON TABLE mx_users IS
    'Authenticated MaritimeX users with PBKDF2 password hashes.';
COMMENT ON TABLE mx_user_roles IS
    'Many-to-many assignment of database roles to users.';
COMMENT ON TABLE mx_model_registry IS
    'Versioned model metadata and SHA-256 bindings; binaries remain on disk.';
COMMENT ON TABLE mx_logistics_inference_records IS
    'Immutable Logistics input, output, validation and model audit envelope.';
COMMENT ON TABLE mx_safety_events IS
    'Passenger Safety event audit envelope without video/image binary storage.';

COMMIT;
