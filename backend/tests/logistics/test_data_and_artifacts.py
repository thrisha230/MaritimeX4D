import json

import numpy as np
import pandas as pd
import pytest

from backend.app.core.exceptions import ArtifactUnavailableError, DependencyUnavailableError, ResourceNotFoundError
from backend.app.logistics.services.data_service import LogisticsDataService
from backend.app.logistics.services.feature_engineering import build_feature_frame
from backend.app.logistics.services.model_loader import EXPECTED, load_artifact
from backend.app.logistics.services.data_service import data_service


def test_missing_dataset_is_explicit(tmp_path):
    with pytest.raises(DependencyUnavailableError) as exc:
        LogisticsDataService(tmp_path).vessel_record("123")
    assert exc.value.details["state"] == "BLOCKED_BY_DATA"


def test_unknown_mmsi_and_port_never_fall_back(tmp_path):
    pd.DataFrame([{"MMSI": 111, "destination_port": "Colombo"}]).to_csv(tmp_path / "dataset3.csv", index=False)
    service = LogisticsDataService(tmp_path)
    with pytest.raises(ResourceNotFoundError):
        service.vessel_record("999")
    with pytest.raises(ResourceNotFoundError):
        service.port_record("Mumbai")


def test_missing_artifact_returns_unavailable(monkeypatch, tmp_path):
    from backend.app.logistics.services import model_loader
    monkeypatch.setattr(model_loader.get_settings(), "model_artifact_root", tmp_path)
    load_artifact.cache_clear()
    with pytest.raises(ArtifactUnavailableError):
        load_artifact("eta")
    load_artifact.cache_clear()


@pytest.mark.parametrize("task", ["eta", "historical_delay", "congestion", "weather_risk"])
def test_verified_artifact_loads_and_produces_prediction(task):
    artifact = load_artifact(task)
    if task == "congestion":
        record = data_service.port_record("Dubai")
    elif task == "weather_risk":
        record = data_service.weather.iloc[0].to_dict()
    else:
        record = data_service.vessel_record("419000001")
    frame = build_feature_frame(record, artifact.feature_order)
    prediction = np.asarray(artifact.model.predict(frame)).reshape(-1)

    assert artifact.model.__class__.__name__ == EXPECTED[task]["algorithm"]
    assert artifact.feature_order == EXPECTED[task]["features"]
    assert artifact.metadata["version"]
    assert artifact.metrics["artifact_sha256"] == artifact.metadata["artifact_sha256"]
    assert prediction.size == 1
    if task in {"congestion", "weather_risk"}:
        assert str(prediction[0]) in {"Low", "Medium", "High"}
    else:
        assert np.isfinite(float(prediction[0]))


def test_deserialization_failure_is_reported_as_model_unavailable(monkeypatch):
    from backend.app.logistics.services import model_loader

    load_artifact.cache_clear()
    monkeypatch.setattr(model_loader.joblib, "load", lambda _: (_ for _ in ()).throw(ValueError("corrupt")))
    with pytest.raises(ArtifactUnavailableError, match="could not be deserialized"):
        load_artifact("historical_delay")
    load_artifact.cache_clear()


def test_enhanced_route_artifact_loads_with_backend_feature_contract():
    artifact = load_artifact("route_optimization_enhanced")
    record = data_service.logistics.iloc[0].to_dict()
    mmsi = record["MMSI"]
    ais = data_service.ais.loc[data_service.ais["MMSI"] == mmsi]
    weather = data_service.weather.loc[data_service.weather["MMSI"] == mmsi]
    record.update({
        "ais_mean_sog": ais["SOG"].mean(),
        "ais_std_sog": ais["SOG"].std(),
        "ais_mean_draft": ais["Draft"].mean(),
        "ais_mean_cargo": ais["CargoWeight_MT"].mean(),
        "wx_mean_wind": weather["W"].mean(),
        "wx_max_wave": weather["Wave_Height_m"].max(),
        "wx_min_visibility": weather["Visibility_km"].min(),
        "wx_mean_pressure": weather["SLP"].mean(),
    })
    frame = build_feature_frame(record, artifact.feature_order)
    prediction = float(np.asarray(artifact.model.predict(frame)).reshape(-1)[0])
    assert artifact.model.__class__.__name__ == "ExtraTreesRegressor"
    assert len(artifact.feature_order) == 24
    assert np.isfinite(prediction)
    assert prediction >= 0


def test_enhanced_historical_delay_artifact_loads_with_backend_feature_contract():
    artifact = load_artifact("historical_delay_enhanced")
    record = data_service.vessel_record("419000001")
    frame = build_feature_frame(record, artifact.feature_order)
    prediction = float(np.asarray(artifact.model.predict(frame)).reshape(-1)[0])
    assert artifact.model.__class__.__name__ == "ExtraTreesRegressor"
    assert len(artifact.feature_order) == 41
    assert np.isfinite(prediction)
    assert prediction >= 0


def test_collision_risk_artifact_loads_with_engineered_geometry_contract():
    artifact = load_artifact("collision_risk")
    record = {
        "own_sog": 10.0, "target_sog": 10.0,
        "own_cog": 90.0, "target_cog": 270.0,
        "course_difference": 180.0, "separation_nm": 8.0,
        "own_draft": 8.0, "target_draft": 9.0,
        "relative_speed_knots": 20.0, "relative_bearing_degrees": 0.0,
        "relative_course_degrees": 180.0, "closing_ratio": 2.5,
        "cpa_nm": 0.0, "tcpa_minutes": 24.0, "cpa_separation_ratio": 0.0,
    }
    prediction = str(artifact.model.predict(build_feature_frame(record, artifact.feature_order))[0])
    assert artifact.model.__class__.__name__ == "ExtraTreesClassifier"
    assert len(artifact.feature_order) == 15
    assert prediction == "CRITICAL"
    assert artifact.metrics["evaluation_type"].startswith("CPA/TCPA rule-surrogate")


@pytest.mark.skip(reason="BLOCKED_BY_ARTIFACT: the saved Colab has outputs but no exact serialized notebook model/parity input")
def test_colab_fastapi_prediction_parity():
    pass
