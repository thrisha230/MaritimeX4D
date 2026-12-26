from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from threading import RLock
from typing import Any, cast

import numpy as np
import pandas as pd

from backend.app.core.config import PROJECT_ROOT
from backend.app.logistics.schemas.common import RouteEdge, VesselState
from backend.app.logistics.services.collision_service import calculate_cpa_tcpa
from backend.app.logistics.services.data_service import data_service
from backend.app.logistics.services.route_service import _search


COLLISION_BENCHMARK = PROJECT_ROOT / "backend" / "data" / "logistics" / "evaluation" / "collision_risk_cases.json"
SERVICE_PATH = Path(__file__)
ROUTE_SERVICE_PATH = SERVICE_PATH.with_name("route_service.py")
RISK_CLASSES = ("CRITICAL", "HIGH", "MEDIUM", "LOW")
_EVALUATION_LOCK = RLock()


def _evaluation_timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def _classification_metrics(expected: list[str], predicted: list[str]) -> dict:
    pairs = list(zip(expected, predicted, strict=True))
    accuracy = sum(actual == result for actual, result in pairs) / len(pairs)
    precision_scores: list[float] = []
    recall_scores: list[float] = []
    f1_scores: list[float] = []
    for label in RISK_CLASSES:
        true_positive = sum(actual == label and result == label for actual, result in pairs)
        false_positive = sum(actual != label and result == label for actual, result in pairs)
        false_negative = sum(actual == label and result != label for actual, result in pairs)
        precision = true_positive / (true_positive + false_positive) if true_positive + false_positive else 0.0
        recall = true_positive / (true_positive + false_negative) if true_positive + false_negative else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        precision_scores.append(precision)
        recall_scores.append(recall)
        f1_scores.append(f1)
    return {
        "accuracy": accuracy,
        "macro_precision": sum(precision_scores) / len(precision_scores),
        "macro_recall": sum(recall_scores) / len(recall_scores),
        "macro_f1": sum(f1_scores) / len(f1_scores),
        "test_rows": len(pairs),
        "classes": list(RISK_CLASSES),
    }


@lru_cache(maxsize=4)
def _collision_evaluation(benchmark_mtime_ns: int, service_mtime_ns: int) -> dict:
    del benchmark_mtime_ns, service_mtime_ns
    document = json.loads(COLLISION_BENCHMARK.read_text(encoding="utf-8"))
    cases = document.get("cases", [])
    if not cases:
        raise ValueError("Collision validation benchmark contains no cases")
    expected: list[str] = []
    predicted: list[str] = []
    for case in cases:
        expected.append(str(case["expected_risk"]).upper())
        result = calculate_cpa_tcpa(VesselState(**case["own_ship"]), VesselState(**case["target_ship"]))
        predicted.append(result["risk_category"])
    metrics = _classification_metrics(expected, predicted)
    metrics.update({"evaluation_type": "labeled_rule_scenarios", "benchmark_version": document.get("version", "1")})
    return {
        "status": "available",
        "algorithm": "Deterministic CPA/TCPA risk engine",
        "version": "1",
        "evaluation_scope": "Rule-engine validation",
        "evaluated_at": _evaluation_timestamp(),
        "metrics": metrics,
    }


def collision_evaluation_status() -> dict:
    try:
        with _EVALUATION_LOCK:
            return _collision_evaluation(COLLISION_BENCHMARK.stat().st_mtime_ns, SERVICE_PATH.stat().st_mtime_ns)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        return {
            "status": "unavailable",
            "algorithm": "Deterministic CPA/TCPA risk engine",
            "version": "1",
            "evaluated_at": None,
            "metrics": None,
            "reason": f"Collision validation could not be completed: {exc}",
        }


def _route_edges(frame: pd.DataFrame) -> list[RouteEdge]:
    best_edges: dict[tuple[str, str], RouteEdge] = {}
    records = cast(list[dict[str, Any]], frame.to_dict(orient="records"))
    for row in records:
        source = str(row["origin_port"]).strip()
        destination = str(row["destination_port"]).strip()
        if not source or not destination or source == destination:
            continue
        planned_distance = float(row["planned_distance_km"])
        alternative_distance = float(row["alternative_distance_km"])
        selected_distance = min(planned_distance, alternative_distance)
        distance_ratio = selected_distance / planned_distance
        edge = RouteEdge(
            source=source,
            destination=destination,
            distance_km=selected_distance,
            transit_hours=max(float(row["planned_transit_hours"]) * distance_ratio, 1e-9),
            risk_score=float(row["route_operational_risk_score"]),
            operational_cost_usd=max(float(row["estimated_route_operational_cost_usd"]) * distance_ratio, 0.0),
            bidirectional=True,
        )
        key = (source, destination) if source <= destination else (destination, source)
        if key not in best_edges or edge.distance_km < best_edges[key].distance_km:
            best_edges[key] = edge
    if not best_edges:
        raise ValueError("No valid route edges are available for evaluation")
    return list(best_edges.values())


def _reference_shortest_distances(edges: list[RouteEdge]) -> tuple[list[str], dict[tuple[str, str], float]]:
    nodes = sorted({port for edge in edges for port in (edge.source, edge.destination)})
    distances = {(source, destination): (0.0 if source == destination else math.inf) for source in nodes for destination in nodes}
    for edge in edges:
        distances[(edge.source, edge.destination)] = min(distances[(edge.source, edge.destination)], edge.distance_km)
        if edge.bidirectional:
            distances[(edge.destination, edge.source)] = min(distances[(edge.destination, edge.source)], edge.distance_km)
    for intermediate in nodes:
        for source in nodes:
            for destination in nodes:
                candidate = distances[(source, intermediate)] + distances[(intermediate, destination)]
                if candidate < distances[(source, destination)]:
                    distances[(source, destination)] = candidate
    return nodes, distances


@lru_cache(maxsize=4)
def _route_evaluation(dataset_path_text: str, dataset_mtime_ns: int, service_mtime_ns: int, route_service_mtime_ns: int) -> dict:
    del dataset_mtime_ns, service_mtime_ns, route_service_mtime_ns
    dataset_path = Path(dataset_path_text)
    columns = [
        "origin_port", "destination_port", "planned_distance_km", "alternative_distance_km",
        "planned_transit_hours", "fuel_cost_per_km_usd", "route_operational_risk_score",
        "estimated_route_operational_cost_usd",
    ]
    frame = pd.read_csv(dataset_path, usecols=columns)
    numeric_columns = [column for column in columns if column not in {"origin_port", "destination_port"}]
    frame[numeric_columns] = frame[numeric_columns].apply(pd.to_numeric, errors="coerce")
    frame = frame.dropna(subset=columns).copy()
    frame = frame.loc[(frame["planned_distance_km"] > 0) & (frame["alternative_distance_km"] > 0)].copy()
    if frame.empty:
        raise ValueError("The route evaluation dataset has no valid route records")

    planned = np.asarray(frame["planned_distance_km"], dtype=float)
    alternative = np.asarray(frame["alternative_distance_km"], dtype=float)
    fuel_rate = np.asarray(frame["fuel_cost_per_km_usd"], dtype=float)
    selected = np.minimum(planned, alternative)
    baseline_fuel = planned * fuel_rate
    selected_fuel = selected * fuel_rate
    distance_reduction = float((planned.sum() - selected.sum()) / planned.sum() * 100.0)
    fuel_savings = float((baseline_fuel.sum() - selected_fuel.sum()) / baseline_fuel.sum() * 100.0)
    improvement = float(np.mean(alternative < planned) * 100.0)

    edges = _route_edges(frame)
    nodes, reference = _reference_shortest_distances(edges)
    comparisons = 0
    optimal = 0
    for origin in nodes:
        for destination in nodes:
            if origin == destination or not math.isfinite(reference[(origin, destination)]):
                continue
            result = _search(edges, origin, destination, "shortest", (0.35, 0.40, 0.25))
            comparisons += 1
            if math.isclose(result["distance_km"], reference[(origin, destination)], rel_tol=1e-9, abs_tol=1e-9):
                optimal += 1
    if not comparisons:
        raise ValueError("The route graph has no reachable port pairs")

    return {
        "status": "available",
        "algorithm": "A* (zero heuristic) dataset benchmark",
        "version": "1",
        "evaluation_scope": "Operational efficiency",
        "evaluated_at": _evaluation_timestamp(),
        "metrics": {
            "route_efficiency_pct": optimal / comparisons * 100.0,
            "estimated_fuel_savings_pct": fuel_savings,
            "distance_reduction_pct": distance_reduction,
            "optimization_improvement_pct": improvement,
            "test_rows": len(frame),
            "validation_pairs": comparisons,
            "evaluation_type": "dataset_route_candidate_benchmark",
        },
    }


def route_evaluation_status() -> dict:
    try:
        dataset_path = data_service.dataset_path("logistics")
        with _EVALUATION_LOCK:
            return _route_evaluation(
                str(dataset_path), dataset_path.stat().st_mtime_ns, SERVICE_PATH.stat().st_mtime_ns,
                ROUTE_SERVICE_PATH.stat().st_mtime_ns,
            )
    except (OSError, ValueError, KeyError, TypeError) as exc:
        return {
            "status": "unavailable",
            "algorithm": "A* (zero heuristic) dataset benchmark",
            "version": "1",
            "evaluated_at": None,
            "metrics": None,
            "reason": f"Route evaluation could not be completed: {exc}",
        }
