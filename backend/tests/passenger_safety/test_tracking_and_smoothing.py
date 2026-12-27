import httpx
import numpy as np
import pytest

from backend.app.core.config import get_settings
from backend.app.core.exceptions import DependencyUnavailableError
from backend.app.passenger_safety.services.jacket_smoother import JacketStatusSmoother
from backend.app.passenger_safety.services.person_tracker import PersonTracker
from backend.app.passenger_safety.services.roboflow_adapter import Detection, RoboflowDetectionAdapter
from backend.app.passenger_safety.services.video_processor import _life_jacket_status


def test_actual_roboflow_classes_map_to_jacket_status():
    settings = get_settings()
    assert _life_jacket_status("person wearing life jacket", settings) == "WEARING"
    assert _life_jacket_status("person not wearing life jacket", settings) == "NOT_WEARING"
    assert _life_jacket_status("unmapped class", settings) == "UNKNOWN"


def test_temporal_smoothing_prevents_single_frame_status_flip():
    smoother = JacketStatusSmoother(window_size=7, min_observations=3, consensus_ratio=0.6)
    assert smoother.observe(1, "WEARING", 0.9).status == "UNKNOWN"
    assert smoother.observe(1, "WEARING", 0.9).status == "UNKNOWN"
    assert smoother.observe(1, "NOT_WEARING", 0.9).status == "WEARING"
    assert smoother.observe(1, "WEARING", 0.9).status == "WEARING"

    for status in ("WEARING", "NOT_WEARING") * 3:
        result = smoother.observe(2, status, 0.9)
    assert result.status == "UNKNOWN"
    assert smoother.final_statuses()[1].status == "WEARING"
    assert smoother.final_statuses()[2].status == "UNKNOWN"


def test_bytetrack_keeps_id_across_frames_and_brief_gap():
    tracker = PersonTracker(activation_threshold=0.1, lost_track_buffer=30, frame_rate=30)
    observed_ids = []
    for offset in range(4):
        rows = tracker.update([
            Detection("person wearing life jacket", 0.95, (10 + offset, 10, 60 + offset, 100))
        ])
        observed_ids.append(rows[0][1])
    tracker.update([])
    rows = tracker.update([Detection("person wearing life jacket", 0.95, (15, 10, 65, 100))])
    observed_ids.append(rows[0][1])

    assert observed_ids[0] is not None
    assert len(set(observed_ids)) == 1

    new_video_tracker = PersonTracker(activation_threshold=0.1, lost_track_buffer=30, frame_rate=30)
    new_video_id = new_video_tracker.update([
        Detection("person wearing life jacket", 0.95, (10, 10, 60, 100))
    ])[0][1]
    assert new_video_id == observed_ids[0]


@pytest.mark.parametrize("api_url,inference_mode", [
    ("http://127.0.0.1:9001", "local"),
    ("https://serverless.roboflow.com", "hosted"),
])
def test_roboflow_adapter_parses_combined_person_jacket_predictions(api_url, inference_mode):
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["Authorization"] == "Bearer backend-secret"
        assert request.url.params["confidence"] == "35"
        assert "api_key" not in request.url.params
        assert str(request.url).startswith(f"{api_url}/life-jacket/4?")
        return httpx.Response(200, json={
            "predictions": [{
                "class": "person not wearing life jacket",
                "confidence": 0.91,
                "x": 50,
                "y": 60,
                "width": 40,
                "height": 80,
            }]
        })

    adapter = RoboflowDetectionAdapter(
        api_url=api_url,
        api_key="backend-secret",
        model_id="life-jacket/4",
        confidence=0.35,
        inference_mode=inference_mode,
    )
    adapter.client.close()
    adapter.client = httpx.Client(
        transport=httpx.MockTransport(handler),
        headers={"Authorization": "Bearer backend-secret"},
    )
    try:
        detections = adapter.infer(np.zeros((120, 100, 3), dtype=np.uint8))
    finally:
        adapter.close()

    assert detections == [Detection(
        class_name="person not wearing life jacket",
        confidence=0.91,
        xyxy=(30.0, 20.0, 70.0, 100.0),
    )]


def test_roboflow_adapter_requires_explicit_hosted_mode():
    with pytest.raises(DependencyUnavailableError) as caught:
        RoboflowDetectionAdapter(
            api_url="https://serverless.roboflow.com",
            api_key="backend-secret",
            model_id="life-jacket/4",
            confidence=0.35,
        )
    assert caught.value.details["state"] == "LOCAL_INFERENCE_REQUIRED"


def test_hosted_roboflow_rejects_untrusted_endpoint():
    with pytest.raises(DependencyUnavailableError):
        RoboflowDetectionAdapter(
            api_url="https://example.com", api_key="backend-secret",
            model_id="life-jacket/4", confidence=0.35, inference_mode="hosted",
        )
