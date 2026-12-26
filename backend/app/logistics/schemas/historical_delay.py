from datetime import datetime

from pydantic import Field

from backend.app.logistics.schemas.common import StrictModel


class HistoricalDelayRequest(StrictModel):
    vessel_id: str = Field(min_length=1, max_length=100, examples=["419000001"])


class HistoricalDelayResponse(StrictModel):
    vessel_id: str
    predicted_historical_delay_hours: float
    interpretation: str
    model: str
    model_version: str
    created_at: datetime
    record_id: str
