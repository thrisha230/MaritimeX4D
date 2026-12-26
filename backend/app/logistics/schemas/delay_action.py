from pydantic import Field

from backend.app.logistics.schemas.common import StrictModel


class DelayActionRequest(StrictModel):
    vessel_id: str | None = Field(default=None, min_length=1, max_length=100, examples=["419000001"])
    vessels_waiting: float | None = Field(default=None, ge=0, examples=[10])
    queue_wait_hours: float | None = Field(default=None, ge=0, examples=[3])
    berth_occupancy_pct: float | None = Field(default=None, ge=0, le=100, examples=[75])
    port_congestion_score: float | None = Field(default=None, ge=0, le=100, examples=[60])
    route_operational_risk_score: float | None = Field(default=None, ge=0, le=100, examples=[30])


class DelayActionResponse(StrictModel):
    vessel_id: str | None
    action_class: str
    rule_score: int
    queue_pressure: float
    relevant_delay_factors: list[str]
    recommended_operational_action: str
    method: str = "deterministic_operational_thresholds"
    evaluation_type: str = "RULE_CONSISTENCY"
    record_id: str
