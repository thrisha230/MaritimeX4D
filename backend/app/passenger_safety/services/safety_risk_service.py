import joblib
import numpy as np

from backend.app.core.exceptions import ArtifactUnavailableError, DomainError
from backend.app.passenger_safety.services.model_loader import load_safety_artifact


def assess_safety_risk(features: dict[str, float]) -> dict:
    artifact = load_safety_artifact("safety_risk")
    if artifact.suffix.casefold() not in {".joblib", ".pkl"}:
        raise ArtifactUnavailableError("Safety-risk artifact is not a serialized estimator", details={"state": "INVALID_ARTIFACT", "task": "safety_risk"})
    try:
        model = joblib.load(artifact)
        order = list(getattr(model, "feature_names_in_", []))
        if not order:
            raise DomainError("Safety-risk artifact does not declare its feature order")
        missing = [name for name in order if name not in features]
        extra = [name for name in features if name not in order]
        if missing or extra:
            raise DomainError("Safety-risk features do not match the trained contract", details={"missing": missing, "extra": extra})
        row = np.asarray([[features[name] for name in order]], dtype=float)
        prediction = model.predict(row)[0]
        common = {"feature_order": order, "input_features": features, "model_version": artifact.stem}
        if hasattr(model, "predict_proba"):
            return {**common, "task_type": "classification", "risk_class": str(prediction), "risk_score": None, "confidence": float(np.max(model.predict_proba(row)[0]))}
        return {**common, "task_type": "regression", "risk_class": None, "risk_score": float(prediction), "confidence": None}
    except DomainError:
        raise
    except Exception as exc:
        raise DomainError("Safety-risk inference failed") from exc
