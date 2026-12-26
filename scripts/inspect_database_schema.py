"""Print public PostgreSQL table/column names without reading application rows."""
from sqlalchemy import text

from backend.app.db.session import get_engine


def main() -> None:
    engine = get_engine()
    if engine is None:
        raise SystemExit("DATABASE_URL is not configured")
    query = text(
        "SELECT table_name, column_name FROM information_schema.columns "
        "WHERE table_schema = 'public' ORDER BY table_name, ordinal_position"
    )
    with engine.connect() as connection:
        rows = connection.execute(query).all()
    tables: dict[str, list[str]] = {}
    for table, column in rows:
        tables.setdefault(table, []).append(column)
    for table, columns in tables.items():
        print(f"{table}: {','.join(columns)}")


if __name__ == "__main__":
    main()
