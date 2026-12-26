from backend.app.passenger_safety.schemas.common import DetectionResponse


class FireSmokeResponse(DetectionResponse):
    hazard_detected: bool
