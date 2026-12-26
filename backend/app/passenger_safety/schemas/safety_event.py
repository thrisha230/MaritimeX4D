from datetime import datetime

from backend.app.passenger_safety.schemas.common import StrictModel


class SafetyEventResponse(StrictModel):
    id: str
    event_type: str
    severity: str | None = None
    camera_code: str | None = None
    media_reference: str | None = None
    model_version: str | None = None
    result: dict
    acknowledged: bool
    created_at: datetime
