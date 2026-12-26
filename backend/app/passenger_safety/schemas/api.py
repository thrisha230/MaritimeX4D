from pydantic import BaseModel, Field, model_validator


class VesselLayoutCreate(BaseModel):
    vessel_code: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=160)
    deck_code: str = Field(min_length=1, max_length=80)
    graph: dict
    camera_zones: dict = Field(default_factory=dict)
    approved_procedure_reference: str | None = None

    @model_validator(mode="after")
    def validate_graph_shape(self) -> "VesselLayoutCreate":
        if not isinstance(self.graph.get("nodes"), list) or not isinstance(self.graph.get("edges"), list):
            raise ValueError("graph must contain nodes and edges arrays")
        return self


class EvacuationRequest(BaseModel):
    layout_id: str
    source_node: str = Field(min_length=1, max_length=100)
    hazard_nodes: list[str] = Field(default_factory=list)
    incident_id: str | None = None

