from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from backend.app.logistics.schemas.eta import ETARequest
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.feature_engineering import build_feature_frame
from backend.app.logistics.services.model_loader import load_artifact
from backend.app.logistics.services.persistence import persist_result


def predict_eta(payload: ETARequest, db: Session) -> dict:
    record = data_service.vessel_record(payload.vessel_id)
    artifact = load_artifact("eta")
    frame = build_feature_frame(record, artifact.feature_order)
    hours = max(0.0, float(artifact.model.predict(frame)[0]))
    departure = payload.departure_timestamp or datetime.now(timezone.utc)
    result = {
        "vessel_id": payload.vessel_id,
        "predicted_transit_hours": hours,
        "predicted_eta": departure + timedelta(hours=hours),
        "model": artifact.metadata["algorithm"],
        "model_version": str(artifact.metadata["version"]),
        "feature_order": artifact.feature_order,
        "created_at": datetime.now(timezone.utc),
    }
    result["record_id"] = persist_result(
        db, task="eta", subject_id=payload.vessel_id, method=result["model"], version=result["model_version"],
        inputs=payload.model_dump(mode="json"), result=result,
        validation={"artifact_sha256_verified": True, "target": "planned_transit_hours"},
    )
    return result
