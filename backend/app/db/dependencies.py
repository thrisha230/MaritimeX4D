"""FastAPI and service-layer database dependencies."""

from contextlib import contextmanager
from typing import Annotated, Iterator

from fastapi import Depends
from sqlalchemy.orm import Session

from backend.app.db.session import get_db, get_session_factory


DatabaseSession = Annotated[Session, Depends(get_db)]


@contextmanager
def transactional_session() -> Iterator[Session]:
    """Provide an atomic session for jobs running outside a request."""
    with get_session_factory()() as session:
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise


__all__ = ["DatabaseSession", "get_db", "transactional_session"]
