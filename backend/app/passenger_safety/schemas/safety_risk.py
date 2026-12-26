from pydantic import Field

from backend.app.passenger_safety.schemas.common import StrictModel


class SafetyRiskRequest(StrictModel):
    features: dict[str, float] = Field(min_length=1)


class SafetyRiskResponse(StrictModel):
    event_id: str
    task: str = "safety_risk"
    task_type: str
    risk_class: str | None = None
    risk_score: float | None = None
    confidence: float | None = None
    feature_order: list[str]
    input_features: dict[str, float]
    model_version: str
