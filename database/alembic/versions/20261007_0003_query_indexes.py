"""Align shared audit-table indexes with ORM query patterns."""

from alembic import op


revision = "20261007_0003"
down_revision = "20261007_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("ix_mx_model_registry_domain", "mx_model_registry", ["domain"])
    op.create_index("ix_mx_model_registry_task", "mx_model_registry", ["task"])
    op.create_index("ix_mx_logistics_inference_records_task", "mx_logistics_inference_records", ["task"])
    op.create_index("ix_mx_logistics_inference_records_subject_id", "mx_logistics_inference_records", ["subject_id"])
    op.create_index("ix_mx_logistics_inference_records_created_at", "mx_logistics_inference_records", ["created_at"])
    op.create_index("ix_mx_safety_events_event_type", "mx_safety_events", ["event_type"])
    op.create_index("ix_mx_safety_events_created_at", "mx_safety_events", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_mx_safety_events_created_at", table_name="mx_safety_events")
    op.drop_index("ix_mx_safety_events_event_type", table_name="mx_safety_events")
    op.drop_index("ix_mx_logistics_inference_records_created_at", table_name="mx_logistics_inference_records")
    op.drop_index("ix_mx_logistics_inference_records_subject_id", table_name="mx_logistics_inference_records")
    op.drop_index("ix_mx_logistics_inference_records_task", table_name="mx_logistics_inference_records")
    op.drop_index("ix_mx_model_registry_task", table_name="mx_model_registry")
    op.drop_index("ix_mx_model_registry_domain", table_name="mx_model_registry")
