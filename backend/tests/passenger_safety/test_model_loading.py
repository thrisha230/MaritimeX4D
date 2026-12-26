import pytest

from backend.app.core.exceptions import ArtifactUnavailableError
from backend.app.passenger_safety.services.model_loader import load_safety_artifact


@pytest.mark.parametrize("task", ["person_detection", "fire_smoke", "life_jacket", "safety_risk"])
def test_missing_safety_artifacts_are_not_faked(monkeypatch, tmp_path, task):
    from backend.app.passenger_safety.services import model_loader
    monkeypatch.setattr(model_loader.get_settings(), "model_artifact_root", tmp_path)
    load_safety_artifact.cache_clear()
    with pytest.raises(ArtifactUnavailableError):
        load_safety_artifact(task)
    load_safety_artifact.cache_clear()


@pytest.mark.skip(reason="BLOCKED_BY_ARTIFACT: no validated Passenger Safety model/class manifest was supplied")
def test_passenger_safety_class_mapping_and_inference_parity():
    pass
