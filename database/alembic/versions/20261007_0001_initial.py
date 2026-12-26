"""Initial separated MaritimeX schema."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20261007_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("mx_roles", sa.Column("id", sa.String(36), primary_key=True), sa.Column("name", sa.String(50), nullable=False, unique=True))
    op.create_index("ix_mx_roles_name", "mx_roles", ["name"], unique=True)
    roles = sa.table("mx_roles", sa.column("id", sa.String), sa.column("name", sa.String))
    op.bulk_insert(roles, [
        {"id": f"00000000-0000-0000-0000-{index:012d}", "name": name}
        for index, name in enumerate((
            "VIEWER", "SAFETY_OFFICER", "LOGISTICS_OPERATOR", "ADMIN", "SUPER_ADMIN",
            "LOGISTICS_MANAGER", "CAPTAIN", "PORT_OPERATOR", "SECURITY_OFFICER", "ML_ENGINEER", "ANALYST",
        ), start=1)
    ])
    op.create_table("mx_users", sa.Column("id", sa.String(36), primary_key=True), sa.Column("username", sa.String(100), nullable=False, unique=True), sa.Column("password_hash", sa.Text(), nullable=False), sa.Column("is_active", sa.Boolean(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_mx_users_username", "mx_users", ["username"], unique=True)
    op.create_table("mx_user_roles", sa.Column("user_id", sa.String(36), sa.ForeignKey("mx_users.id", ondelete="CASCADE"), primary_key=True), sa.Column("role_id", sa.String(36), sa.ForeignKey("mx_roles.id", ondelete="CASCADE"), primary_key=True))
    op.create_table("mx_model_registry", sa.Column("id", sa.String(36), primary_key=True), sa.Column("domain", sa.String(40), nullable=False), sa.Column("task", sa.String(80), nullable=False), sa.Column("version", sa.String(100), nullable=False), sa.Column("algorithm", sa.String(100), nullable=False), sa.Column("artifact_sha256", sa.String(64), nullable=False), sa.Column("metadata_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False), sa.Column("active", sa.Boolean(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_mx_model_registry_domain_task_active", "mx_model_registry", ["domain", "task", "active"])
    op.create_table("mx_logistics_inference_records", sa.Column("id", sa.String(36), primary_key=True), sa.Column("task", sa.String(80), nullable=False), sa.Column("subject_id", sa.String(100)), sa.Column("model_or_method", sa.String(100), nullable=False), sa.Column("model_version", sa.String(100)), sa.Column("input_snapshot", postgresql.JSONB(astext_type=sa.Text()), nullable=False), sa.Column("result", postgresql.JSONB(astext_type=sa.Text()), nullable=False), sa.Column("validation", postgresql.JSONB(astext_type=sa.Text()), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_mx_logistics_task_subject_created", "mx_logistics_inference_records", ["task", "subject_id", "created_at"])
    op.create_table("mx_safety_events", sa.Column("id", sa.String(36), primary_key=True), sa.Column("event_type", sa.String(80), nullable=False), sa.Column("severity", sa.String(30)), sa.Column("camera_code", sa.String(80)), sa.Column("media_reference", sa.Text()), sa.Column("model_version", sa.String(100)), sa.Column("result", postgresql.JSONB(astext_type=sa.Text()), nullable=False), sa.Column("acknowledged", sa.Boolean(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.CheckConstraint("severity IS NULL OR severity IN ('LOW','MEDIUM','HIGH','CRITICAL')", name="ck_mx_safety_severity"))
    op.create_index("ix_mx_safety_event_type_created", "mx_safety_events", ["event_type", "created_at"])
    op.create_index("ix_mx_safety_events_camera_code", "mx_safety_events", ["camera_code"])


def downgrade() -> None:
    op.drop_table("mx_safety_events")
    op.drop_table("mx_logistics_inference_records")
    op.drop_table("mx_model_registry")
    op.drop_table("mx_user_roles")
    op.drop_table("mx_users")
    op.drop_table("mx_roles")
