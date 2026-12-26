"""Register hash-validated production artifacts in PostgreSQL.

The script is explicit and idempotent; FastAPI startup never mutates the model
registry. It records metadata only and never stores model binaries in the DB.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

from sqlalchemy import select

from backend.app.core.config import get_settings
from backend.app.db.models import ModelRegistry
from backend.app.db.session import get_session_factory


MODEL_FILENAMES = ("model.cbm", "model.joblib", "model.pt", "model.onnx")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def artifact_record(domain: str, task_dir: Path) -> dict:
    metadata_path = task_dir / "metadata.json"
    metrics_path = task_dir / "metrics.json"
    feature_path = task_dir / "feature_order.json"
    if not metadata_path.is_file() or not metrics_path.is_file():
        raise ValueError(f"Incomplete artifact metadata: {task_dir}")
    model_path = next((task_dir / name for name in MODEL_FILENAMES if (task_dir / name).is_file()), None)
    if model_path is None:
        raise ValueError(f"No model binary found: {task_dir}")
    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
    model_hash = sha256(model_path)
    if metadata.get("artifact_sha256") != model_hash or metrics.get("artifact_sha256") != model_hash:
        raise ValueError(f"Artifact hash binding failed: {task_dir}")
    feature_order = None
    if feature_path.is_file():
        feature_order = json.loads(feature_path.read_text(encoding="utf-8"))
    return {
        "domain": domain,
        "task": str(metadata["task"]),
        "version": str(metadata["version"]),
        "algorithm": str(metadata["algorithm"]),
        "artifact_sha256": model_hash,
        "metadata_json": {
            "artifact_path": str(model_path.as_posix()),
            "metadata": metadata,
            "metrics": metrics,
            "feature_order": feature_order,
        },
    }


def register(domain: str, artifact_root: Path) -> list[dict]:
    records = [artifact_record(domain, path) for path in sorted(artifact_root.iterdir()) if path.is_dir()]
    session_factory = get_session_factory()
    registered: list[dict] = []
    with session_factory() as session:
        try:
            for payload in records:
                active_rows = session.scalars(select(ModelRegistry).where(
                    ModelRegistry.domain == payload["domain"],
                    ModelRegistry.task == payload["task"],
                    ModelRegistry.active.is_(True),
                )).all()
                for row in active_rows:
                    row.active = False
                existing = session.scalar(select(ModelRegistry).where(
                    ModelRegistry.domain == payload["domain"],
                    ModelRegistry.task == payload["task"],
                    ModelRegistry.version == payload["version"],
                    ModelRegistry.artifact_sha256 == payload["artifact_sha256"],
                ))
                if existing is None:
                    existing = ModelRegistry(**payload, active=True)
                    session.add(existing)
                else:
                    existing.algorithm = payload["algorithm"]
                    existing.metadata_json = payload["metadata_json"]
                    existing.active = True
                registered.append({
                    "domain": payload["domain"],
                    "task": payload["task"],
                    "version": payload["version"],
                    "active": True,
                })
            session.commit()
        except Exception:
            session.rollback()
            raise
    return registered


def main() -> None:
    settings = get_settings()
    parser = argparse.ArgumentParser()
    parser.add_argument("--domain", choices=["logistics", "passenger_safety"], required=True)
    parser.add_argument("--artifact-root", type=Path)
    arguments = parser.parse_args()
    root = arguments.artifact_root or (
        settings.model_artifact_root / "logistics" / "latest_colab"
        if arguments.domain == "logistics"
        else settings.model_artifact_root / "passenger_safety"
    )
    print(json.dumps(register(arguments.domain, root), indent=2))


if __name__ == "__main__":
    main()
