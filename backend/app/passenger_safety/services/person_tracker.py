from __future__ import annotations

from typing import Any

import numpy as np

from backend.app.core.exceptions import DependencyUnavailableError
from backend.app.passenger_safety.services.roboflow_adapter import Detection


class PersonTracker:
    """One ByteTrack instance scoped to exactly one video-processing job."""

    def __init__(self, *, activation_threshold: float, lost_track_buffer: int, frame_rate: float) -> None:
        try:
            import supervision as sv
        except ImportError as exc:
            raise DependencyUnavailableError(
                "supervision is not installed",
                details={"state": "DEPENDENCY_MISSING", "package": "supervision"},
            ) from exc
        self._sv = sv
        self._tracker = sv.ByteTrack(
            track_activation_threshold=activation_threshold,
            lost_track_buffer=lost_track_buffer,
            frame_rate=max(1, round(frame_rate)),
        )

    def update(self, detections: list[Detection]) -> list[tuple[Detection, int | None]]:
        if not detections:
            empty = self._sv.Detections.empty()
            self._tracker.update_with_detections(empty)
            return []
        sv_detections = self._sv.Detections(
            xyxy=np.asarray([item.xyxy for item in detections], dtype=np.float32),
            confidence=np.asarray([item.confidence for item in detections], dtype=np.float32),
            class_id=np.arange(len(detections), dtype=int),
        )
        tracked = self._tracker.update_with_detections(sv_detections)
        results: list[tuple[Detection, int | None]] = []
        for index, tracker_id in zip(tracked.class_id, tracked.tracker_id):
            results.append((detections[int(index)], int(tracker_id) if tracker_id is not None else None))
        return results

