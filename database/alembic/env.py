from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from backend.app.core.config import get_settings
from backend.app.db.base import Base
from backend.app.db import models  # noqa: F401
from backend.app.logistics.models import database as logistics_models  # noqa: F401
from backend.app.passenger_safety.postgresql import models as safety_models  # noqa: F401


config = context.config
if config.config_file_name:
    fileConfig(config.config_file_name)
database_url = get_settings().database_url
if not database_url:
    raise RuntimeError("DATABASE_URL must be configured before running Alembic")
config.set_main_option("sqlalchemy.url", database_url.replace("%", "%%"))
target_metadata = Base.metadata


def include_name(name: str | None, type_: str, parent_names: dict) -> bool:
    """Keep Alembic isolated from unrelated legacy tables in the shared DB."""
    if type_ == "table":
        return bool(name and (name.startswith("mx_") or name.startswith("ps_")))
    return True


def include_object(object_, name: str | None, type_: str, reflected: bool, compare_to) -> bool:
    # Preserve database-side unique constraints even when a matching unique
    # index is also represented in SQLAlchemy metadata.
    if type_ == "unique_constraint" and reflected and compare_to is None:
        return False
    return True


def run_migrations_offline() -> None:
    context.configure(
        url=database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        include_name=include_name,
        include_object=include_object,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(config.get_section(config.config_ini_section) or {}, prefix="sqlalchemy.", poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            include_name=include_name,
            include_object=include_object,
        )
        with context.begin_transaction():
            context.run_migrations()


run_migrations_offline() if context.is_offline_mode() else run_migrations_online()
