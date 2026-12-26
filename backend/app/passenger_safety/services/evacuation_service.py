from __future__ import annotations

import heapq
from math import inf

from backend.app.core.exceptions import DomainError


ADVISORY = (
    "AI-generated candidate route only. Validate against the vessel's approved emergency "
    "procedures and directions from the master and safety officers before use."
)


def calculate_safe_path(graph: dict, source: str, blocked_nodes: set[str]) -> dict:
    nodes = graph.get("nodes") or []
    edges = graph.get("edges") or []
    node_ids = {str(node.get("id")) for node in nodes}
    if source not in node_ids:
        raise DomainError("Source node does not exist in the vessel layout")
    exits = {str(node["id"]) for node in nodes if node.get("type") in {"exit", "muster_station"}}
    if not exits:
        raise DomainError("Vessel layout has no configured exit or muster station")
    if source in blocked_nodes:
        raise DomainError("Source node is inside a blocked hazard zone")

    adjacency: dict[str, list[tuple[str, float]]] = {node_id: [] for node_id in node_ids}
    for edge in edges:
        start, end = str(edge.get("from")), str(edge.get("to"))
        if start not in node_ids or end not in node_ids:
            raise DomainError("Vessel layout contains an edge with an unknown node")
        weight = float(edge.get("distance", 1))
        if weight <= 0:
            raise DomainError("Vessel passage distances must be positive")
        if edge.get("blocked") or start in blocked_nodes or end in blocked_nodes:
            continue
        adjacency[start].append((end, weight))
        if not edge.get("one_way", False):
            adjacency[end].append((start, weight))

    queue = [(0.0, source, [source])]
    best = {node_id: inf for node_id in node_ids}
    best[source] = 0.0
    while queue:
        distance, node, path = heapq.heappop(queue)
        if distance != best[node]:
            continue
        if node in exits:
            return {"path": path, "distance": distance, "destination": node, "warning": ADVISORY}
        for neighbor, weight in adjacency[node]:
            candidate = distance + weight
            if candidate < best[neighbor]:
                best[neighbor] = candidate
                heapq.heappush(queue, (candidate, neighbor, [*path, neighbor]))
    raise DomainError("No candidate evacuation route avoids the configured hazard zones")

