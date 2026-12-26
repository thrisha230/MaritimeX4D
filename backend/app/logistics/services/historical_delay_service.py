from datetime import datetime, timezone

from sqlalchemy.orm import Session

from backend.app.logistics.schemas.historical_delay import HistoricalDelayRequest
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.feature_engineering import build_feature_frame
from backend.app.logistics.services.model_loader import load_artifact
from backend.app.logistics.services.persistence import persist_result


def predict_historical_delay(payload: HistoricalDelayRequest, db: Session) -> dict:
    record = data_service.vessel_record(payload.vessel_id)
    # The Delay Analysis workflow uses the latest validated, feature-enriched
    # historical-delay artifact.  Keeping the legacy task here caused the UI to
    # report the superseded October 7 validation run even though the enhanced
    # October 18 artifact was available through the metrics endpoint.
    artifact = load_artifact("historical_delay_enhanced")
    frame = build_feature_frame(record, artifact.feature_order)
    hours = max(0.0, float(artifact.model.predict(frame)[0]))
    result = {
        "vessel_id": payload.vessel_id,
        "predicted_historical_delay_hours": hours,
        "interpretation": "Historical planning context; this is not an actual-arrival delay forecast.",
        "model": artifact.metadata["algorithm"],
        "model_version": str(artifact.metadata["version"]),
        "created_at": datetime.now(timezone.utc),
    }
    result["record_id"] = persist_result(
        db, task="historical_delay", subject_id=payload.vessel_id, method=result["model"], version=result["model_version"],
        inputs=payload.model_dump(mode="json"), result=result,
        validation={"artifact_sha256_verified": True, "target": "historical_avg_delay_hours"},
    )
    return result
