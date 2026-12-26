from datetime import datetime, timezone

import numpy as np
from sqlalchemy.orm import Session

from backend.app.core.exceptions import ResourceNotFoundError
from backend.app.logistics.schemas.weather_risk import WeatherRiskRequest
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.feature_engineering import build_feature_frame
from backend.app.logistics.services.model_loader import load_artifact
from backend.app.logistics.services.persistence import persist_result


def predict_weather_risk(payload: WeatherRiskRequest, db: Session) -> dict:
    weather = data_service.weather
    mmsi_column = data_service._column(weather, "MMSI", "vessel_id")
    matches = weather.loc[weather[mmsi_column].astype(str).str.strip() == payload.vessel_id.strip()]
    if matches.empty:
        raise ResourceNotFoundError(f"No weather observations for vessel/MMSI: {payload.vessel_id}")
    record = matches.iloc[-1].to_dict()
    artifact = load_artifact("weather_risk")
    frame = build_feature_frame(record, artifact.feature_order)
    prediction = str(np.asarray(artifact.model.predict(frame)).reshape(-1)[0])
    probability = artifact.model.predict_proba(frame)[0] if hasattr(artifact.model, "predict_proba") else None
    observed = {name: float(record[name]) for name in artifact.feature_order}
    result = {
        "vessel_id": payload.vessel_id,
        "weather_risk_class": prediction,
        "confidence": None if probability is None else float(np.max(probability)),
        "observed_weather": observed,
        "model": artifact.metadata["algorithm"],
        "model_version": str(artifact.metadata["version"]),
        "created_at": datetime.now(timezone.utc),
    }
    result["record_id"] = persist_result(
        db, task="weather_risk", subject_id=payload.vessel_id,
        method=result["model"], version=result["model_version"],
        inputs=payload.model_dump(), result=result,
        validation={"artifact_sha256_verified": True, "target": "weather_risk_class"},
    )
    return result
