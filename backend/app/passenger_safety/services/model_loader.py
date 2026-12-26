from functools import lru_cache
from pathlib import Path

from backend.app.core.config import get_settings
from backend.app.core.exceptions import ArtifactUnavailableError


@lru_cache
def load_safety_artifact(task: str) -> Path:
    """Resolve legacy local safety artifacts without ever substituting a fake model."""
    root = get_settings().model_artifact_root / "passenger_safety" / task
    candidates = [root / "model.joblib", root / "model.pkl", root / "weights.pt", root / "model.onnx"]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise ArtifactUnavailableError(
        f"Validated Passenger Safety artifact is unavailable for {task}",
        details={"state": "BLOCKED_BY_ARTIFACT", "task": task},
    )


def safety_artifact_status(task: str) -> dict:
    try:
        path = load_safety_artifact(task)
        return {"status": "available", "artifact": path.name}
    except ArtifactUnavailableError as exc:
        return {"status": "unavailable", "detail": exc.message, **exc.details}
