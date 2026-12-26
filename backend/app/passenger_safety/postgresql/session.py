"""Supabase PostgreSQL session access for Passenger Safety.

This module deliberately delegates to the application database layer. Passenger
Safety therefore uses the same Supabase engine, connection pool, transaction
configuration, and ``DATABASE_URL`` as Logistics; it never creates another
database or a SQLite fallback.
"""

from backend.app.db.session import database_status, get_db, get_engine, get_session_factory

__all__ = ["database_status", "get_db", "get_engine", "get_session_factory"]
