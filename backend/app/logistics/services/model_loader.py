from __future__ import annotations

import hashlib
import hmac
import json
import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from threading import RLock
from typing import Any

import joblib

from backend.app.core.config import get_settings
from backend.app.core.exceptions import ArtifactUnavailableError, DomainError
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.feature_engineering import (
    COLLISION_RISK_FEATURE_ORDER,
    CONGESTION_FEATURE_ORDER,
    ETA_FEATURE_ORDER,
    HISTORICAL_DELAY_ENHANCED_FEATURE_ORDER,
    HISTORICAL_DELAY_FEATURE_ORDER,
    ROUTE_OPTIMIZATION_FEATURE_ORDER,
    ROUTE_OPTIMIZATION_ENHANCED_FEATURE_ORDER,
    WEATHER_RISK_FEATURE_ORDER,
)


EXPECTED = {
    "eta": {"algorithm": "CatBoostRegressor", "target": "planned_transit_hours", "features": ETA_FEATURE_ORDER},
    "historical_delay": {"algorithm": "ExtraTreesRegressor", "target": "historical_avg_delay_hours", "features": HISTORICAL_DELAY_FEATURE_ORDER},
    "historical_delay_enhanced": {
        "algorithm": "ExtraTreesRegressor",
        "target": "historical_avg_delay_hours",
        "features": HISTORICAL_DELAY_ENHANCED_FEATURE_ORDER,
    },
    "congestion": {"algorithm": "ExtraTreesClassifier", "target": "port_congestion_class", "features": CONGESTION_FEATURE_ORDER},
    "weather_risk": {"algorithm": "ExtraTreesClassifier", "target": "weather_risk_class", "features": WEATHER_RISK_FEATURE_ORDER},
    "collision_risk": {"algorithm": "ExtraTreesClassifier", "target": "risk", "features": COLLISION_RISK_FEATURE_ORDER},
    "route_optimization": {
        "algorithm": "HistGradientBoostingRegressor",
        "target": "planned_transit_hours",
        "features": ROUTE_OPTIMIZATION_FEATURE_ORDER,
    },
    "route_optimization_enhanced": {
        "algorithm": "ExtraTreesRegressor",
        "target": "planned_transit_hours",
        "features": ROUTE_OPTIMIZATION_ENHANCED_FEATURE_ORDER,
    },
}

# functools.lru_cache may execute the wrapped function more than once when
# several requests miss the same key concurrently.  The dashboard mounts
# multiple metrics consumers at once, and the production artifacts are large,
# so serialize cold loads and let later callers observe the populated cache.
_ARTIFACT_LOAD_LOCK = RLock()

# Evidence from the only supplied, executed Colab notebook.  Its encounter
# builder produced 3,887 rows, all labelled LOW by the CPA/TCPA rule, while the
# source AIS table contains no observed collision or near-miss outcome.  An
# empty/missing publication is therefore a data blocker, not a corrupt model.
# Keep these facts next to artifact status handling so every API consumer gets
# the same explicit explanation without pretending that an ML model exists.
COLLISION_TRAINING_BLOCKER = {
    "state": "BLOCKED_BY_DATA",
    "reason": (
        "Collision ML was not trained: the supplied AIS-derived encounter set has "
        "3,887 rows but only the LOW class, and no observed collision or near-miss "
        "target. Deterministic CPA/TCPA remains the safety authority."
    ),
    "training_source": "notebooks/maritime_logistics_ml_ETA_FEATURE_ENGINEERING_SAVED_OUTPUT.ipynb",
    "encounter_rows": 3887,
    "observed_classes": ["LOW"],
}


@dataclass(frozen=True)
class LoadedArtifact:
    model: Any
    metadata: dict
    feature_order: list[str]
    metrics: dict | None


def _read_json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ArtifactUnavailableError(f"Invalid or missing artifact manifest: {path.name}") from exc


def _artifact_signature(task: str) -> tuple:
    """Return a cheap signature so newly published evaluations invalidate the cache."""
    directory = get_settings().model_artifact_root / "logistics" / "latest_colab" / task
    paths = [directory / "metadata.json", directory / "feature_order.json", directory / "metrics.json"]
    paths.extend(sorted(directory.glob("model.*")))
    signature = []
    for path in paths:
        try:
            stat = path.stat()
            signature.append((path.name, stat.st_mtime_ns, stat.st_size))
        except OSError:
            signature.append((path.name, None, None))
    return tuple(signature)


@lru_cache(maxsize=8)
def _load_artifact_cached(task: str, signature: tuple) -> LoadedArtifact:
    # The signature is deliberately part of the cache key. Publishing or replacing
    # any manifest/model file therefore invalidates direct inference calls, not only
    # calls that happen to pass through the status endpoint.
    del signature
    if task not in EXPECTED:
        raise ArtifactUnavailableError(f"Unsupported model task: {task}")
    directory = get_settings().model_artifact_root / "logistics" / "latest_colab" / task
    metadata = _read_json(directory / "metadata.json")
    if not isinstance(metadata, dict):
        raise ArtifactUnavailableError("Artifact metadata is invalid")
    raw_order = _read_json(directory / "feature_order.json")
    feature_order = raw_order.get("features") if isinstance(raw_order, dict) else raw_order
    if not isinstance(feature_order, list) or not feature_order or not all(isinstance(item, str) for item in feature_order):
        raise ArtifactUnavailableError("Artifact feature order is invalid")
    expected = EXPECTED[task]
    if metadata.get("task") != task:
        raise ArtifactUnavailableError("Artifact task does not match the requested model")
    for key in ("algorithm", "target"):
        value = expected[key]
        if metadata.get(key) != value:
            raise ArtifactUnavailableError(f"Artifact {key} does not match production contract")
    if feature_order != expected["features"]:
        raise ArtifactUnavailableError("Artifact feature order does not match the audited production contract")
    artifact_digest = metadata.get("artifact_sha256")
    if not metadata.get("version") or not isinstance(artifact_digest, str) or len(artifact_digest) != 64:
        raise ArtifactUnavailableError("Artifact metadata lacks version or SHA-256 binding")
    candidates = [path for path in directory.glob("model.*") if path.suffix.lower() in {".joblib", ".pkl", ".cbm"}]
    if len(candidates) != 1:
        raise ArtifactUnavailableError(f"Exactly one model artifact is required for {task}")
    model_path = candidates[0]
    try:
        digest = hashlib.sha256(model_path.read_bytes()).hexdigest()
    except OSError as exc:
        raise ArtifactUnavailableError(f"Model artifact for {task} is unreadable") from exc
    if not hmac.compare_digest(digest, str(metadata["artifact_sha256"]).lower()):
        raise ArtifactUnavailableError("Artifact SHA-256 validation failed")
    dataset_hashes = metadata.get("dataset_sha256")
    if not isinstance(dataset_hashes, dict):
        raise ArtifactUnavailableError("Artifact metadata lacks Dataset 1/2/3 SHA-256 provenance")
    for kind in ("ais", "weather", "logistics"):
        try:
            path = data_service.dataset_path(kind)
            local_digest = hashlib.sha256(path.read_bytes()).hexdigest()
        except (DomainError, OSError) as exc:
            raise ArtifactUnavailableError(f"Artifact provenance dataset is unavailable: {kind}") from exc
        if not hmac.compare_digest(local_digest, str(dataset_hashes.get(kind, "")).lower()):
            raise ArtifactUnavailableError(f"Artifact provenance does not match the current {kind} dataset")
    try:
        if model_path.suffix.lower() == ".cbm":
            from catboost import CatBoostClassifier, CatBoostRegressor
            model = CatBoostClassifier() if "Classifier" in expected["algorithm"] else CatBoostRegressor()
            model.load_model(str(model_path))
        else:
            model = joblib.load(model_path)
    except Exception as exc:
        logging.getLogger(__name__).exception("Could not deserialize logistics model %s", task)
        raise ArtifactUnavailableError(f"Model artifact for {task} could not be deserialized") from exc
    if model.__class__.__name__ != expected["algorithm"]:
        raise ArtifactUnavailableError("Serialized model class does not match declared algorithm")
    if not callable(getattr(model, "predict", None)):
        raise ArtifactUnavailableError("Serialized model does not provide prediction inference")
    metrics_path = directory / "metrics.json"
    metrics = _read_json(metrics_path) if metrics_path.is_file() else None
    if metrics is not None and not isinstance(metrics, dict):
        raise ArtifactUnavailableError("Artifact metrics are invalid")
    if metrics is not None and metrics.get("artifact_sha256") != digest:
        raise ArtifactUnavailableError("Metrics are not bound to the loaded artifact")
    return LoadedArtifact(model=model, metadata=metadata, feature_order=feature_order, metrics=metrics)


def load_artifact(task: str) -> LoadedArtifact:
    """Load a verified artifact, automatically invalidating cache entries on publication changes."""
    signature = _artifact_signature(task)
    with _ARTIFACT_LOAD_LOCK:
        return _load_artifact_cached(task, signature)


# Preserve the existing public cache-reset hook used by tests and maintenance code.
load_artifact.cache_clear = _load_artifact_cached.cache_clear  # type: ignore[attr-defined]


def artifact_status(task: str) -> dict:
    try:
        loaded = load_artifact(task)
        evaluated_at = (loaded.metrics or {}).get("evaluated_at") or loaded.metadata.get("trained_at")
        return {
            "status": "available",
            "algorithm": loaded.metadata["algorithm"],
            "version": loaded.metadata["version"],
            "evaluated_at": evaluated_at,
            "metrics": loaded.metrics,
        }
    except ArtifactUnavailableError as exc:
        directory = get_settings().model_artifact_root / "logistics" / "latest_colab" / task
        publication_started = any((directory / name).exists() for name in ("metadata.json", "feature_order.json"))
        publication_started = publication_started or any(directory.glob("model.*"))
        if task == "collision_risk" and not publication_started:
            return {
                "status": "unavailable",
                **COLLISION_TRAINING_BLOCKER,
                "evaluated_at": None,
                "metrics": None,
            }
        return {
            "status": "unavailable",
            "reason": str(exc),
            "state": "BLOCKED_BY_ARTIFACT",
            "evaluated_at": None,
            "metrics": None,
        }
