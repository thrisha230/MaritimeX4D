"""Generate reviewable outputs for every MaritimeX feature.

Predictive Logistics metrics/predictions are produced by the training exporter.
This script exercises the real operational services with records derived from
the three approved datasets. Persistence uses a process-local database because
these are output reports, not production events. Unsupported Safety features
receive explicit artifact/data status files instead of fabricated detections.
"""

from __future__ import annotations

import hashlib
import itertools
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from backend.app.core.config import PROJECT_ROOT
from backend.app.core.serialization import json_safe
from backend.app.db.base import Base
from backend.app.logistics.models import database as logistics_models  # noqa: F401
from backend.app.logistics.schemas.berth import BerthAllocationRequest, BerthCandidate
from backend.app.logistics.schemas.collision import CollisionAssessmentRequest, CollisionAvoidanceRequest
from backend.app.logistics.schemas.common import RouteEdge, VesselState
from backend.app.logistics.schemas.decision_support import DecisionSupportRequest
from backend.app.logistics.schemas.delay_action import DelayActionRequest
from backend.app.logistics.schemas.routing import RouteOptimizationRequest
from backend.app.logistics.services.berth_service import allocate_berth
from backend.app.logistics.services.collision_avoidance_service import evaluate_avoidance
from backend.app.logistics.services.collision_service import assess_collision
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.decision_support_service import build_decision_support
from backend.app.logistics.services.delay_action_service import evaluate_delay_action
from backend.app.logistics.services.route_service import optimize_routes
from backend.app.passenger_safety.models import database as safety_models  # noqa: F401
from backend.app.passenger_safety.services.model_loader import safety_artifact_status


OUTPUT_ROOT = PROJECT_ROOT / "outputs"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def identifier(value: Any) -> str:
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def clean_report(value: Any) -> Any:
    """Remove identifiers that only exist in the temporary generation DB."""
    converted = json_safe(value)
    if isinstance(converted, dict):
        return {
            key: clean_report(item)
            for key, item in converted.items()
            if key not in {"record_id", "event_id"}
        }
    if isinstance(converted, list):
        return [clean_report(item) for item in converted]
    return converted


def write_json(path: Path, payload: Any) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(clean_report(payload), indent=2), encoding="utf-8")
    return str(path.relative_to(PROJECT_ROOT).as_posix())


def flatten_for_csv(value: Any, prefix: str = "", row: dict[str, Any] | None = None) -> dict[str, Any]:
    """Flatten dictionaries and preserve lists as JSON-valued CSV cells."""
    target = row if row is not None else {}
    converted = clean_report(value)
    if isinstance(converted, dict):
        for key, item in converted.items():
            column = f"{prefix}.{key}" if prefix else str(key)
            if isinstance(item, dict):
                flatten_for_csv(item, column, target)
            elif isinstance(item, list):
                target[column] = json.dumps(item, separators=(",", ":"))
            else:
                target[column] = item
    else:
        target[prefix or "value"] = converted
    return target


def write_csv(path: Path, payload: Any) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    pd.DataFrame([flatten_for_csv(payload)]).to_csv(path, index=False)
    return str(path.relative_to(PROJECT_ROOT).as_posix())


def dataset_context() -> tuple[pd.Series, pd.Series, list[BerthCandidate], list[RouteEdge], tuple[VesselState, VesselState]]:
    logistics = data_service.logistics.copy()
    ais = data_service.ais.copy()
    route_row = logistics.iloc[0]
    vessel_id = identifier(route_row["MMSI"])
    vessel_rows = ais.loc[ais["MMSI"].map(identifier) == vessel_id]
    vessel_row = vessel_rows.iloc[-1] if not vessel_rows.empty else ais.iloc[0]

    port_rows = logistics.loc[
        logistics["destination_port"].astype(str).str.casefold()
        == str(route_row["destination_port"]).casefold()
    ].drop_duplicates(subset=["berth_id"], keep="last")
    berths = [
        BerthCandidate(
            berth_id=identifier(row["berth_id"]),
            capacity=max(float(row["berth_capacity"]), 1.0),
            occupancy_pct=float(row["berth_occupancy_pct"]),
            queue_wait_hours=float(row["queue_wait_hours"]),
            channel_depth_m=max(float(row["channel_depth_m"]), 0.1),
            cargo_handling_capacity_mt_day=max(float(row["cargo_handling_capacity_mt_day"]), 0.1),
        )
        for _, row in port_rows.head(25).iterrows()
    ]

    grouped_routes = logistics.loc[
        logistics["origin_port"].astype(str) != logistics["destination_port"].astype(str)
    ].groupby(["origin_port", "destination_port"], as_index=False).agg({
        "planned_distance_km": "median",
        "planned_transit_hours": "median",
        "route_operational_risk_score": "median",
        "estimated_route_operational_cost_usd": "median",
        "origin_port_lat": "median",
        "origin_port_lon": "median",
        "destination_port_lat": "median",
        "destination_port_lon": "median",
    })
    edges = [
        RouteEdge(
            source=str(row["origin_port"]),
            destination=str(row["destination_port"]),
            distance_km=float(row["planned_distance_km"]),
            transit_hours=float(row["planned_transit_hours"]),
            risk_score=float(row["route_operational_risk_score"]),
            operational_cost_usd=float(row["estimated_route_operational_cost_usd"]),
            source_latitude=float(row["origin_port_lat"]),
            source_longitude=float(row["origin_port_lon"]),
            destination_latitude=float(row["destination_port_lat"]),
            destination_longitude=float(row["destination_port_lon"]),
        )
        for _, row in grouped_routes.iterrows()
    ]

    latest_vessels = (
        ais.dropna(subset=["MMSI", "LAT", "LON", "SOG", "COG"])
        .sort_values("BaseDateTime")
        .drop_duplicates(subset=["MMSI"], keep="last")
    )
    pairs = list(itertools.combinations(latest_vessels.to_dict(orient="records"), 2))
    first, second = min(
        pairs,
        key=lambda pair: (float(pair[0]["LAT"]) - float(pair[1]["LAT"])) ** 2
        + (float(pair[0]["LON"]) - float(pair[1]["LON"])) ** 2,
    )

    def state(row: dict) -> VesselState:
        return VesselState(
            vessel_id=identifier(row["MMSI"]),
            latitude=float(row["LAT"]),
            longitude=float(row["LON"]),
            sog_knots=float(row["SOG"]),
            cog_degrees=float(row["COG"]) % 360,
            timestamp=pd.to_datetime(row["BaseDateTime"], utc=True).to_pydatetime(),
        )

    return route_row, vessel_row, berths, edges, (state(first), state(second))


def generate_logistics_outputs(session: Session) -> dict:
    route_row, vessel_row, berths, edges, vessel_pair = dataset_context()
    vessel_id = identifier(route_row["MMSI"])
    origin = str(route_row["origin_port"])
    destination = str(route_row["destination_port"])
    generated_at = datetime.now(timezone.utc).isoformat()
    provenance = {
        kind: {
            "path": str(data_service.dataset_path(kind).relative_to(PROJECT_ROOT).as_posix()),
            "sha256": sha256(data_service.dataset_path(kind)),
        }
        for kind in ("ais", "weather", "logistics")
    }

    delay = evaluate_delay_action(DelayActionRequest(
        vessel_id=vessel_id,
        vessels_waiting=float(route_row["vessels_waiting"]),
        queue_wait_hours=float(route_row["queue_wait_hours"]),
        berth_occupancy_pct=float(route_row["berth_occupancy_pct"]),
        port_congestion_score=float(route_row["port_congestion_score"]),
        route_operational_risk_score=float(route_row["route_operational_risk_score"]),
    ), session)
    berth = allocate_berth(BerthAllocationRequest(
        port_id=destination,
        vessel_length_m=float(vessel_row["Length"]),
        vessel_draft_m=float(vessel_row["Draft"]),
        cargo_requirement_mt=float(route_row["cargo_handling_required_mt"]),
        berths=berths,
    ), session)
    collision_request = CollisionAssessmentRequest(own_ship=vessel_pair[0], target_ship=vessel_pair[1])
    collision = assess_collision(collision_request, session)
    avoidance = evaluate_avoidance(CollisionAvoidanceRequest(
        own_ship=vessel_pair[0], target_ship=vessel_pair[1]
    ), session)
    route_result = optimize_routes(RouteOptimizationRequest(
        origin=origin,
        destination=destination,
        vessel_id=vessel_id,
        objective="all",
        edges=edges,
    ), session)
    decision = build_decision_support(DecisionSupportRequest(
        mmsi=vessel_id,
        port_id=destination,
        origin=origin,
        destination=destination,
        berths=berths,
        route_edges=edges,
    ), session)

    paths: dict[str, str] = {}
    csv_paths: dict[str, str] = {}
    for task in ("eta", "historical_delay", "congestion"):
        artifact_dir = PROJECT_ROOT / "backend" / "model_artifacts" / "logistics" / "latest_colab" / task
        metrics_path = OUTPUT_ROOT / "logistics" / task / "metrics.json"
        metadata = json.loads((artifact_dir / "metadata.json").read_text(encoding="utf-8"))
        metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
        model_path = next(path for path in artifact_dir.iterdir() if path.name.startswith("model."))
        payload = {
            "feature": task,
            "status": "AVAILABLE",
            "output_type": "TRAINED_MODEL_TEST_EVALUATION",
            "generated_at": generated_at,
            "dataset_provenance": provenance,
            "artifact": {
                "path": str(model_path.relative_to(PROJECT_ROOT).as_posix()),
                "algorithm": metadata["algorithm"],
                "version": metadata["version"],
                "sha256": metadata["artifact_sha256"],
            },
            "metrics": metrics,
            "predictions_csv": f"outputs/logistics/{task}/predictions.csv",
        }
        paths[task] = write_json(OUTPUT_ROOT / "logistics" / task / "output.json", payload)
        output_csv = OUTPUT_ROOT / "logistics" / task / "output.csv"
        pd.read_csv(OUTPUT_ROOT / "logistics" / task / "predictions.csv").to_csv(output_csv, index=False)
        csv_paths[task] = str(output_csv.relative_to(PROJECT_ROOT).as_posix())

    operational_reports = {
        "delay_action": ("RULE_CONSISTENCY", "delay_action", delay),
        "berth_allocation": ("FEASIBILITY_VALIDATION", "berth_allocation", berth),
        "collision_risk": ("RULE_VALIDATION", "collision_risk", collision),
        "collision_avoidance": ("SOLUTION_VALIDATION", "collision_avoidance", avoidance),
        "decision_support": ("COMPONENT_ORCHESTRATION", "decision_support", decision),
    }
    for feature, (output_type, folder, result) in operational_reports.items():
        payload = {
            "feature": feature,
            "status": "AVAILABLE",
            "output_type": output_type,
            "generated_at": generated_at,
            "dataset_provenance": provenance,
            "result": result,
        }
        paths[feature] = write_json(OUTPUT_ROOT / "logistics" / folder / "output.json", payload)
        csv_paths[feature] = write_csv(OUTPUT_ROOT / "logistics" / folder / "output.csv", payload)

    for objective in ("shortest", "safest", "best"):
        feature = f"{objective}_route"
        payload = {
            "feature": feature,
            "status": "AVAILABLE",
            "output_type": "OBJECTIVE_VALIDATION",
            "generated_at": generated_at,
            "dataset_provenance": provenance,
            "result": route_result["routes"][objective],
        }
        paths[feature] = write_json(OUTPUT_ROOT / "logistics" / feature / "output.json", payload)
        csv_paths[feature] = write_csv(OUTPUT_ROOT / "logistics" / feature / "output.csv", payload)

    manifest = {
        "domain": "logistics",
        "generated_at": generated_at,
        "feature_count": 11,
        "features": {
            name: {"status": "AVAILABLE", "json": path, "csv": csv_paths[name], "output": path}
            for name, path in paths.items()
        },
    }
    write_json(OUTPUT_ROOT / "logistics" / "manifest.json", manifest)
    return manifest


def generate_safety_outputs() -> dict:
    generated_at = datetime.now(timezone.utc).isoformat()
    folders = {
        "person_detection": "person_detection",
        "fire_smoke": "fire_smoke",
        "life_jacket": "life_jacket",
        "safety_risk": "safety_risk",
    }
    features: dict[str, dict] = {}
    for task, folder in folders.items():
        artifact = safety_artifact_status(task)
        evidence = None
        if task == "life_jacket":
            evidence = {
                "status": "UNVERIFIED_TRAINING_EVIDENCE",
                "path": "outputs/passenger_safety/life_jacket/supplied_training_evidence",
                "provenance": "outputs/passenger_safety/life_jacket/provenance.json",
            }
        payload = {
            "feature": task,
            "generated_at": generated_at,
            "production_status": artifact,
            "training_evidence": evidence,
            "inference_output_created": False,
            "reason": "A fake detection or risk result was not generated when a validated artifact was unavailable.",
        }
        path = write_json(OUTPUT_ROOT / "passenger_safety" / folder / "status.json", payload)
        features[task] = {
            "status": artifact.get("status", "unavailable").upper(),
            "output": path,
            "training_evidence": evidence,
        }
    manifest = {"domain": "passenger_safety", "generated_at": generated_at, "features": features}
    write_json(OUTPUT_ROOT / "passenger_safety" / "manifest.json", manifest)
    return manifest


def main() -> None:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as session:
        logistics = generate_logistics_outputs(session)
    safety = generate_safety_outputs()
    root_manifest = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "policy": "Real results where validated inputs exist; explicit unavailable states otherwise.",
        "domains": {
            "logistics": "outputs/logistics/manifest.json",
            "passenger_safety": "outputs/passenger_safety/manifest.json",
        },
        "feature_counts": {
            "logistics": len(logistics["features"]),
            "passenger_safety": len(safety["features"]),
        },
    }
    write_json(OUTPUT_ROOT / "manifest.json", root_manifest)
    print(json.dumps(clean_report(root_manifest), indent=2))


if __name__ == "__main__":
    main()
