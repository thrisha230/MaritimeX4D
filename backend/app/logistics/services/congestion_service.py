from datetime import datetime, timezone

import numpy as np
from sqlalchemy.orm import Session

from backend.app.logistics.schemas.congestion import CongestionRequest
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.feature_engineering import build_feature_frame, engineer_features
from backend.app.logistics.services.model_loader import load_artifact
from backend.app.logistics.services.persistence import persist_result


def predict_congestion(payload: CongestionRequest, db: Session) -> dict:
    record = data_service.port_record(payload.port_id)
    artifact = load_artifact("congestion")
    frame = build_feature_frame(record, artifact.feature_order)
    prediction = str(np.asarray(artifact.model.predict(frame)).reshape(-1)[0])
    confidence = None
    if hasattr(artifact.model, "predict_proba"):
        confidence = float(np.max(artifact.model.predict_proba(frame)[0]))
    features = engineer_features(record)
    occupancy = float(record.get("berth_occupancy_pct", 0))
    waiting = float(record.get("vessels_waiting", 0))
    result = {
        "port_id": payload.port_id,
        "congestion_class": prediction,
        "confidence": confidence,
        "vessels_waiting": waiting,
        "occupancy": occupancy,
        "queue_pressure": features["queue_pressure"],
        "recommended_action": _recommend(prediction, occupancy, waiting),
        "model": artifact.metadata["algorithm"],
        "model_version": str(artifact.metadata["version"]),
        "created_at": datetime.now(timezone.utc),
    }
    result["record_id"] = persist_result(
        db, task="congestion", subject_id=payload.port_id, method=result["model"], version=result["model_version"],
        inputs=payload.model_dump(), result=result,
        validation={"artifact_sha256_verified": True, "target": "port_congestion_class"},
    )
    return result


def _recommend(level: str, occupancy: float, waiting: float) -> str:
    normalized = level.upper()
    if normalized in {"HIGH", "CRITICAL"} or occupancy >= 90:
        return "Coordinate virtual arrival and evaluate alternative feasible berths."
    if normalized == "MEDIUM" or waiting >= 3:
        return "Monitor queue and reserve capacity before arrival."
    return "Continue scheduled approach and monitor port updates."
