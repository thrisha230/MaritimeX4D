from typing import Literal

from pydantic import Field

from backend.app.logistics.schemas.common import StrictModel


class BerthCandidate(StrictModel):
    berth_id: str = Field(min_length=1, examples=["B11"])
    capacity: float = Field(gt=0, examples=[8])
    occupancy_pct: float = Field(ge=0, le=100, examples=[62])
    queue_wait_hours: float = Field(ge=0, examples=[3])
    channel_depth_m: float = Field(gt=0, examples=[18])
    max_vessel_length_m: float | None = Field(default=None, gt=0, examples=[400])
    cargo_handling_capacity_mt_day: float | None = Field(default=None, gt=0, examples=[20000])
    operational_status: Literal["AVAILABLE", "RESERVED", "OCCUPIED", "MAINTENANCE", "CLOSED"] = "AVAILABLE"


class BerthAllocationRequest(StrictModel):
    port_id: str = Field(min_length=1, examples=["Dubai"])
    vessel_length_m: float = Field(gt=0, examples=[250])
    vessel_draft_m: float = Field(gt=0, examples=[12])
    cargo_requirement_mt: float = Field(default=0, ge=0, examples=[5000])
    berths: list[BerthCandidate] = Field(min_length=1)


class BerthAllocationResponse(StrictModel):
    port_id: str
    feasible: bool
    recommended_berth: str | None
    alternatives: list[dict]
    constraint_checks: list[dict]
    explanation: str
    estimated_berthing_hours: float | None
    allocation_status: Literal["RECOMMENDED", "NO_FEASIBLE_BERTH"]
    method: str = "operational_constraint_optimizer"
    record_id: str


class BerthScheduleCandidate(StrictModel):
    berth_id: str = Field(min_length=1)
    terminal_id: str | None = None
    channel_depth_m: float = Field(gt=0)
    max_vessel_length_m: float = Field(gt=0)
    max_vessel_beam_m: float | None = Field(default=None, gt=0)
    cargo_handling_capacity_mt_day: float = Field(gt=0)
    cargo_types: list[str] = Field(default_factory=lambda: ["CONTAINER"], min_length=1)
    operational_status: Literal["AVAILABLE", "RESERVED", "OCCUPIED", "MAINTENANCE", "CLOSED"] = "AVAILABLE"
    available_from_hours: float = Field(default=0, ge=0)
    maintenance_end_hours: float | None = Field(default=None, ge=0)


class VesselScheduleCandidate(StrictModel):
    vessel_id: str = Field(min_length=1)
    vessel_name: str = Field(min_length=1)
    allowed_terminal_ids: list[str] = Field(default_factory=list)
    arrival_hour: float = Field(ge=0)
    vessel_length_m: float = Field(gt=0)
    vessel_beam_m: float | None = Field(default=None, gt=0)
    vessel_draft_m: float = Field(gt=0)
    cargo_requirement_mt: float = Field(ge=0)
    cargo_type: str = Field(default="CONTAINER", min_length=1)
    handling_hours: float = Field(gt=0)
    current_wait_hours: float = Field(default=0, ge=0)
    current_berth_id: str | None = None
    priority: int = Field(default=5, ge=1, le=10)


class BerthSimulationRequest(StrictModel):
    port_id: str = Field(min_length=1)
    strategy: Literal["SMART_BALANCED", "ARRIVAL_ORDER", "ANCHORAGE_PRIORITY", "THROUGHPUT"] = "SMART_BALANCED"
    berths: list[BerthScheduleCandidate] = Field(min_length=1)
    vessels: list[VesselScheduleCandidate] = Field(min_length=1)
    measurement_window_hours: float = Field(default=36, gt=0, le=168)


class BerthSimulationResponse(StrictModel):
    port_id: str
    strategy: str
    assignments: list[dict]
    unscheduled: list[dict]
    baseline_assignments: list[dict]
    baseline_unscheduled: list[dict]
    baseline_metrics: dict
    optimized_metrics: dict
    processed_vessels: int
    validation: dict
    method: str = "deterministic_constraint_scheduler_v3"
    record_id: str
