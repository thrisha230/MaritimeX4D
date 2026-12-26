from fastapi import APIRouter

from backend.app.core.config import get_settings
from backend.app.db.session import database_status
from backend.app.logistics.services.model_loader import artifact_status
from backend.app.passenger_safety.services.model_loader import safety_artifact_status


router = APIRouter(tags=["health"])


@router.get("/api/health")
@router.get("/api/v1/health", include_in_schema=False)
@router.get("/health", include_in_schema=False)
def health() -> dict:
    settings = get_settings()
    db_state, db_detail = database_status()
    logistics_tasks = ("eta", "historical_delay", "congestion", "weather_risk")
    safety_tasks = ("person_detection", "fire_smoke", "life_jacket", "safety_risk")
    return {
        "api": "ok", "version": settings.app_version, "environment": settings.environment,
        "database": {"status": db_state, **({"detail": db_detail} if db_detail else {})},
        "artifacts": {
            "logistics": {task: artifact_status(task) for task in logistics_tasks},
            "passenger_safety": {task: safety_artifact_status(task) for task in safety_tasks},
        },
    }
