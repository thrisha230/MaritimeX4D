from typing import Literal

from pydantic import Field

from backend.app.logistics.schemas.common import RouteEdge, StrictModel


class RouteOptimizationRequest(StrictModel):
    origin: str = Field(min_length=1, examples=["Mundra"])
    destination: str = Field(min_length=1, examples=["Dubai"])
    objective: Literal["shortest", "safest", "best", "all"] = "all"
    vessel_id: str | None = Field(default=None, examples=["419000001"])
    edges: list[RouteEdge] | None = None
    best_time_weight: float = Field(default=0.35, ge=0, le=1)
    best_risk_weight: float = Field(default=0.40, ge=0, le=1)
    best_cost_weight: float = Field(default=0.25, ge=0, le=1)


class RouteOptimizationResponse(StrictModel):
    origin: str
    destination: str
    routes: dict[str, dict]
    best_weights: dict[str, float]
    model_binding: dict
    record_id: str
