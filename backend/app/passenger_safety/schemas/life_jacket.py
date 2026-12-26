from backend.app.passenger_safety.schemas.common import DetectionResponse


class LifeJacketResponse(DetectionResponse):
    compliant_count: int
    noncompliant_count: int
