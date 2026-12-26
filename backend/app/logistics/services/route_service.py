from __future__ import annotations

import heapq
import math
from collections import defaultdict

from sqlalchemy.orm import Session

from backend.app.core.exceptions import ArtifactUnavailableError, DependencyUnavailableError, DomainError, ResourceNotFoundError
from backend.app.logistics.schemas.common import RouteEdge
from backend.app.logistics.schemas.routing import RouteOptimizationRequest
from backend.app.logistics.services.persistence import persist_result
from backend.app.logistics.services.feature_engineering import build_feature_frame
from backend.app.logistics.services.model_loader import load_artifact


def _clean(value: float) -> float:
    return 0.0 if value == 0 else float(value)


def _predict_edge_transit_times(edges: list[RouteEdge]) -> tuple[list[RouteEdge], dict]:
    """Return route edges whose transit time comes from the validated ML artifact."""
    try:
        artifact = load_artifact("route_optimization")
    except ArtifactUnavailableError as exc:
        return edges, {
            "task": "route_optimization",
            "status": "unavailable",
            "reason": str(exc),
            "prediction_role": "provided_edge_transit_time_fallback",
        }
    predicted_edges: list[RouteEdge] = []
    for edge in edges:
        features = build_feature_frame(
            {"planned_distance_km": edge.distance_km}, artifact.feature_order
        )
        prediction = float(artifact.model.predict(features)[0])
        if not math.isfinite(prediction):
            raise DomainError("Route optimization model produced a non-finite transit time")
        predicted_edges.append(edge.model_copy(update={"transit_hours": max(prediction, 1e-6)}))
    return predicted_edges, {
        "task": "route_optimization",
        "algorithm": artifact.metadata["algorithm"],
        "version": artifact.metadata["version"],
        "target": artifact.metadata["target"],
        "feature_order": artifact.feature_order,
        "prediction_role": "edge_transit_time",
    }


def _edge_cost(edge: RouteEdge, objective: str, maxima: dict[str, float], weights: tuple[float, float, float]) -> float:
    if objective == "shortest":
        return edge.distance_km
    if objective == "safest":
        return edge.risk_score + edge.distance_km / maxima["distance"] * 1e-6
    time_weight, risk_weight, cost_weight = weights
    total = time_weight + risk_weight + cost_weight
    if total <= 0:
        raise DomainError("BEST route weights must sum to more than zero")
    return (
        time_weight / total * edge.transit_hours / maxima["time"]
        + risk_weight / total * edge.risk_score / maxima["risk"]
        + cost_weight / total * edge.operational_cost_usd / maxima["cost"]
    )


def _search(edges: list[RouteEdge], origin: str, destination: str, objective: str, weights: tuple[float, float, float]) -> dict:
    if origin == destination:
        return {
            "objective": objective, "path": [origin], "waypoints": [{"port": origin, "latitude": None, "longitude": None}],
            "distance_km": 0.0, "predicted_transit_hours": 0.0, "route_risk": 0.0,
            "operational_cost_usd": 0.0, "objective_score": 0.0, "algorithm": "A* (zero heuristic)",
            "explanation": "Origin and destination are identical.",
        }
    graph: dict[str, list[tuple[str, RouteEdge]]] = defaultdict(list)
    coordinates: dict[str, tuple[float | None, float | None]] = {}
    nodes: set[str] = set()
    for edge in edges:
        graph[edge.source].append((edge.destination, edge))
        nodes.update((edge.source, edge.destination))
        coordinates[edge.source] = (edge.source_latitude, edge.source_longitude)
        coordinates[edge.destination] = (edge.destination_latitude, edge.destination_longitude)
        if edge.bidirectional:
            graph[edge.destination].append((edge.source, edge))
    if origin not in nodes:
        raise ResourceNotFoundError(f"Unknown origin port: {origin}")
    if destination not in nodes:
        raise ResourceNotFoundError(f"Unknown destination port: {destination}")
    maxima = {
        "distance": max(edge.distance_km for edge in edges),
        "time": max(edge.transit_hours for edge in edges),
        "risk": max(max(edge.risk_score, 1e-9) for edge in edges),
        "cost": max(max(edge.operational_cost_usd, 1e-9) for edge in edges),
    }
    queue: list[tuple[float, str]] = [(0.0, origin)]
    distance = {origin: 0.0}
    previous: dict[str, tuple[str, RouteEdge]] = {}
    while queue:
        current_cost, current = heapq.heappop(queue)
        if current == destination:
            break
        if current_cost > distance[current]:
            continue
        for neighbor, edge in graph[current]:
            candidate = current_cost + _edge_cost(edge, objective, maxima, weights)
            if candidate < distance.get(neighbor, math.inf):
                distance[neighbor] = candidate
                previous[neighbor] = (current, edge)
                heapq.heappush(queue, (candidate, neighbor))
    if destination not in previous:
        raise ResourceNotFoundError(f"No route from {origin} to {destination}")
    path = [destination]
    selected: list[RouteEdge] = []
    while path[-1] != origin:
        prior, edge = previous[path[-1]]
        selected.append(edge)
        path.append(prior)
    path.reverse()
    selected.reverse()
    total_distance = sum(edge.distance_km for edge in selected)
    total_time = sum(edge.transit_hours for edge in selected)
    total_cost = sum(edge.operational_cost_usd for edge in selected)
    weighted_risk = sum(edge.risk_score * edge.distance_km for edge in selected) / total_distance
    return {
        "objective": objective,
        "path": path,
        "waypoints": [{"port": port, "latitude": coordinates.get(port, (None, None))[0], "longitude": coordinates.get(port, (None, None))[1]} for port in path],
        "distance_km": _clean(total_distance),
        "predicted_transit_hours": _clean(total_time),
        "route_risk": _clean(weighted_risk),
        "operational_cost_usd": _clean(total_cost),
        "objective_score": _clean(distance[destination]),
        "algorithm": "A* (zero heuristic)",
        "explanation": f"A* minimized the documented {objective.upper()} edge objective over the supplied route graph.",
    }


def optimize_routes(payload: RouteOptimizationRequest, db: Session) -> dict:
    if not payload.edges:
        raise DependencyUnavailableError(
            "A navigable route graph is not present in the repository and no request graph was supplied",
            details={"state": "BLOCKED_BY_DATA"},
        )
    model_edges, model_binding = _predict_edge_transit_times(payload.edges)
    weights = (payload.best_time_weight, payload.best_risk_weight, payload.best_cost_weight)
    routes = {name: _search(model_edges, payload.origin, payload.destination, name, weights) for name in ("shortest", "safest", "best")}
    for route in routes.values():
        route["transit_time_source"] = model_binding["prediction_role"]
        route["model_version"] = model_binding.get("version")
    result = {
        "origin": payload.origin,
        "destination": payload.destination,
        "routes": routes,
        "best_weights": {"time": weights[0], "risk": weights[1], "cost": weights[2]},
        "model_binding": model_binding,
    }
    result["record_id"] = persist_result(
        db, task="route_optimization", subject_id=payload.vessel_id,
        method="A* (zero heuristic) + route transit-time source", version=model_binding.get("version", "fallback"), inputs=payload.model_dump(), result=result,
        validation={
            "evaluation_type": "OBJECTIVE_VALIDATION",
            "edge_count": len(payload.edges),
            "model_task": model_binding["task"],
        },
    )
    return result
