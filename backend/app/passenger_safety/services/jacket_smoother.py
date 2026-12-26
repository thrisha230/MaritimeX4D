"""Per-track temporal smoothing for Roboflow life-jacket classifications."""

from __future__ import annotations

from collections import defaultdict, deque
from dataclasses import dataclass


VALID_STATUSES = frozenset({"WEARING", "NOT_WEARING", "UNKNOWN"})


@dataclass(frozen=True)
class SmoothedJacketStatus:
    status: str
    confidence: float
    observations: int


class JacketStatusSmoother:
    """Smooth jacket status independently for every video-scoped track ID.

    Recent observations drive the label drawn on each frame, while aggregate
    observations determine the final per-video dashboard result. Unknown or
    low-consensus histories remain explicitly uncertain.
    """

    def __init__(self, *, window_size: int, min_observations: int, consensus_ratio: float) -> None:
        if window_size < 1:
            raise ValueError("window_size must be positive")
        if min_observations < 1 or min_observations > window_size:
            raise ValueError("min_observations must be between 1 and window_size")
        if not 0.5 <= consensus_ratio <= 1:
            raise ValueError("consensus_ratio must be between 0.5 and 1")
        self.window_size = window_size
        self.min_observations = min_observations
        self.consensus_ratio = consensus_ratio
        self._windows: dict[int, deque[tuple[str, float]]] = defaultdict(
            lambda: deque(maxlen=self.window_size)
        )
        self._aggregate: dict[int, list[tuple[str, float]]] = defaultdict(list)

    def observe(self, track_id: int, status: str, confidence: float) -> SmoothedJacketStatus:
        normalized = status if status in VALID_STATUSES else "UNKNOWN"
        bounded_confidence = min(1.0, max(0.0, float(confidence)))
        observation = (normalized, bounded_confidence)
        self._windows[track_id].append(observation)
        self._aggregate[track_id].append(observation)
        return self._resolve(self._windows[track_id])

    def final_statuses(self) -> dict[int, SmoothedJacketStatus]:
        return {
            track_id: self._resolve(observations)
            for track_id, observations in self._aggregate.items()
        }

    def _resolve(self, observations: list[tuple[str, float]] | deque[tuple[str, float]]) -> SmoothedJacketStatus:
        known = [(status, confidence) for status, confidence in observations if status != "UNKNOWN"]
        if len(known) < self.min_observations:
            return SmoothedJacketStatus("UNKNOWN", 0.0, len(observations))

        weights = {
            status: sum(confidence for observed, confidence in known if observed == status)
            for status in ("WEARING", "NOT_WEARING")
        }
        winner = max(weights, key=lambda s: weights[s])
        total_weight = sum(weights.values())
        consensus = weights[winner] / total_weight if total_weight else 0.0
        if consensus < self.consensus_ratio:
            return SmoothedJacketStatus("UNKNOWN", consensus, len(observations))
        return SmoothedJacketStatus(winner, consensus, len(observations))
