from datetime import datetime

from pydantic import Field

from backend.app.logistics.schemas.common import StrictModel


class WeatherRiskRequest(StrictModel):
    vessel_id: str = Field(min_length=1, max_length=100, examples=["419000001"])


class WeatherRiskResponse(StrictModel):
    vessel_id: str
    weather_risk_class: str
    confidence: float | None
    observed_weather: dict
    model: str
    model_version: str
    created_at: datetime
    record_id: str
