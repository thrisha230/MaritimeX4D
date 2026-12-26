import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from backend.app.db.base import Base
from backend.app.db.session import get_db
from backend.app.core.config import get_settings
from backend.app.main import app


@pytest.fixture
def db() -> Session:
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as session:
        yield session
    Base.metadata.drop_all(engine)


@pytest.fixture
def client(db: Session):
    settings = get_settings()
    previous_bypass = settings.local_development_auth_bypass
    previous_username = settings.local_development_auth_username
    settings.local_development_auth_bypass = False
    settings.local_development_auth_username = ""

    def override_db():
        yield db
    app.dependency_overrides[get_db] = override_db
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    settings.local_development_auth_bypass = previous_bypass
    settings.local_development_auth_username = previous_username
