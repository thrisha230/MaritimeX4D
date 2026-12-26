from datetime import datetime

from pydantic import Field

from backend.app.logistics.schemas.common import StrictModel


class ETARequest(StrictModel):
    vessel_id: str = Field(min_length=1, max_length=100, examples=["419000001"])
    departure_timestamp: datetime | None = Field(default=None, examples=["2026-10-07T15:00:00Z"])


class ETAResponse(StrictModel):
    vessel_id: str
    predicted_transit_hours: float
    predicted_eta: datetime
    model: str
    model_version: str
    feature_order: list[str]
    created_at: datetime
    record_id: str
