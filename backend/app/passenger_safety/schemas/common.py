from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class BoundingBox(StrictModel):
    x1: float
    y1: float
    x2: float
    y2: float


class Detection(StrictModel):
    class_name: str = Field(min_length=1)
    confidence: float = Field(ge=0, le=1)
    bbox: BoundingBox


class DetectionResponse(StrictModel):
    event_id: str
    task: str
    image_width: int = Field(gt=0)
    image_height: int = Field(gt=0)
    model_version: str
    confidence_threshold: float = Field(ge=0, le=1)
    detections: list[Detection]
