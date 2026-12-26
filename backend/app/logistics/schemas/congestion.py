from datetime import datetime

from pydantic import Field

from backend.app.logistics.schemas.common import StrictModel


class CongestionRequest(StrictModel):
    port_id: str = Field(min_length=1, max_length=120, examples=["Dubai"])


class CongestionResponse(StrictModel):
    port_id: str
    congestion_class: str
    confidence: float | None
    vessels_waiting: float
    occupancy: float
    queue_pressure: float
    recommended_action: str
    model: str
    model_version: str
    created_at: datetime
    record_id: str
