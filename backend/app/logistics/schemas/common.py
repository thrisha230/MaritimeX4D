from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class VesselState(StrictModel):
    vessel_id: str = Field(min_length=1, max_length=100, examples=["VESSEL-A"])
    latitude: float = Field(ge=-90, le=90, examples=[1.2644])
    longitude: float = Field(ge=-180, le=180, examples=[103.84])
    sog_knots: float = Field(ge=0, le=80, examples=[12])
    cog_degrees: float = Field(ge=0, lt=360, examples=[90])
    draft_m: float = Field(default=0, ge=0, le=40, examples=[8.5])
    timestamp: datetime | None = Field(default=None, examples=["2026-10-07T15:01:03Z"])


class RouteEdge(StrictModel):
    source: str = Field(min_length=1, examples=["Mundra"])
    destination: str = Field(min_length=1, examples=["Dubai"])
    distance_km: float = Field(gt=0, examples=[1253.73])
    transit_hours: float = Field(gt=0, examples=[76.435])
    risk_score: float = Field(ge=0, le=100, examples=[50.36])
    operational_cost_usd: float = Field(ge=0, examples=[128244.195])
    source_latitude: float | None = Field(default=None, ge=-90, le=90, examples=[14.973015])
    source_longitude: float | None = Field(default=None, ge=-180, le=180, examples=[79.30926])
    destination_latitude: float | None = Field(default=None, ge=-90, le=90, examples=[11.74809])
    destination_longitude: float | None = Field(default=None, ge=-180, le=180, examples=[81.617175])
    bidirectional: bool = True

    @field_validator("source", "destination")
    @classmethod
    def strip_port(cls, value: str) -> str:
        return value.strip()


class PortDetailsResponse(StrictModel):
    port_id: str
    berth_status: list[dict]
    record: dict


class ModelMetricsResponse(StrictModel):
    eta: dict
    historical_delay: dict
    historical_delay_enhanced: dict
    congestion: dict
    weather_risk: dict
    route_optimization_enhanced: dict
    collision_risk: dict
    route_optimization: dict
