from datetime import datetime
from typing import Literal

from pydantic import Field, model_validator

from backend.app.logistics.schemas.berth import BerthCandidate
from backend.app.logistics.schemas.common import RouteEdge, StrictModel


class DecisionSupportRequest(StrictModel):
    mmsi: str = Field(min_length=1, examples=["419000001"])
    port_id: str = Field(min_length=1, examples=["Dubai"])
    origin: str = Field(min_length=1, examples=["Mundra"])
    destination: str = Field(min_length=1, examples=["Dubai"])
    berths: list[BerthCandidate] | None = None
    route_edges: list[RouteEdge] | None = None


class DecisionSupportResponse(StrictModel):
    vessel: dict
    eta: dict
    historical_delay: dict
    delay: dict
    congestion: dict
    berth_allocation: dict
    routes: dict
    recommendations: list[str]
    created_at: datetime
    method: str = "component_orchestration"
    record_id: str


class OperationalPlanRequest(StrictModel):
    action: str | None = Field(default=None, min_length=1)
    option_id: str | None = Field(default=None, min_length=1)
    optionId: str | None = Field(default=None, min_length=1)
    plan_title: str | None = Field(default=None, min_length=1)
    vessel_id: str | None = Field(default=None, min_length=1)
    vessel_name: str | None = Field(default=None, min_length=1)
    time_saved: str | None = None
    cost_usd: str | float | None = None
    saving: str | None = None
    timestamp: datetime | None = None
    role: str | None = None
    status: str | None = None
    caseId: str | None = None
    authCode: str | None = None
    cranesCount: int | None = Field(default=None, ge=0)
    sequenceMode: str | None = None
    assignedBerth: str | None = None
    truckAllocation: int | None = Field(default=None, ge=0)
    results: dict | None = None

    @model_validator(mode="after")
    def require_plan_content(self) -> "OperationalPlanRequest":
        if not self.action and not self.plan_title and not self.results:
            raise ValueError("Operational plan requires an action, plan title, or simulation results")
        return self


class OperationalPlanResponse(StrictModel):
    plan_id: str
    decision_status: Literal["RECORDED"]
    timestamp: datetime
    method: str = "human_in_the_loop_operational_plan"
    record_id: str
