from __future__ import annotations

import base64
import re
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlparse

import cv2
import httpx

from backend.app.core.exceptions import DependencyUnavailableError


VERSIONED_MODEL_ID = re.compile(r"^[^/\s]+/\d+$")
TRAINED_MODEL_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")


def model_reference_status(model_id: str) -> dict[str, Any]:
    value = model_id.strip()
    if not value:
        return {"available": False, "state": "NOT_CONFIGURED", "message": "Model ID is not configured"}
    if not (VERSIONED_MODEL_ID.fullmatch(value) or TRAINED_MODEL_ID.fullmatch(value)):
        return {
            "available": False,
            "state": "MODEL_VERSION_REQUIRED",
            "message": "Use a Roboflow trained model ID or project/version reference",
            "configured_reference": value,
        }
    return {"available": True, "state": "CONFIGURED", "model_id": value}


@dataclass(frozen=True)
class Detection:
    class_name: str
    confidence: float
    xyxy: tuple[float, float, float, float]


class RoboflowDetectionAdapter:
    """Adapter for the localhost-only native Roboflow Inference service."""

    def __init__(self, *, api_url: str, api_key: str, model_id: str, confidence: float) -> None:
        status = model_reference_status(model_id)
        if not status["available"]:
            raise DependencyUnavailableError(status["message"], details=status)
        if not api_key.strip():
            raise DependencyUnavailableError(
                "ROBOFLOW_API_KEY is not configured",
                details={"state": "NOT_CONFIGURED", "dependency": "roboflow"},
            )
        self.api_key = api_key
        self.model_id = model_id
        self.confidence = confidence
        parsed = urlparse(api_url)
        if parsed.scheme != "http" or parsed.hostname not in {"127.0.0.1", "localhost", "::1"}:
            raise DependencyUnavailableError(
                "Passenger Safety is configured for local inference only; "
                "ROBOFLOW_INFERENCE_URL must point to localhost",
                details={"state": "LOCAL_INFERENCE_REQUIRED", "dependency": "roboflow"},
            )
        self.endpoint = f"{api_url.rstrip('/')}/{model_id}"
        self._request_timeout = httpx.Timeout(600.0, connect=5.0)
        self.client = httpx.Client(
            headers={"Authorization": f"Bearer {api_key.strip()}"},
            timeout=self._request_timeout,
        )

    def infer(self, frame: Any) -> list[Detection]:
        encoded_ok, encoded_frame = cv2.imencode(".jpg", frame)
        if not encoded_ok:
            raise DependencyUnavailableError(
                "Could not encode the video frame for Roboflow inference",
                details={"state": "FRAME_ENCODING_FAILED", "dependency": "roboflow"},
            )

        image_payload = base64.b64encode(encoded_frame.tobytes()).decode("ascii")
        response = None
        try:
            for attempt in range(3):
                try:
                    response = self.client.post(
                        self.endpoint,
                        params={"confidence": round(self.confidence * 100)},
                        content=image_payload,
                        headers={"Content-Type": "application/x-www-form-urlencoded"},
                    )
                    response.raise_for_status()
                    result = response.json()
                    self._request_timeout = httpx.Timeout(60.0, connect=5.0)
                    self.client.timeout = self._request_timeout
                    break
                except (httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError):
                    if attempt == 2:
                        raise
                    try:
                        self.client.close()
                    except Exception:
                        pass
                    self.client = httpx.Client(
                        headers={"Authorization": f"Bearer {self.api_key.strip()}"},
                        timeout=self._request_timeout,
                    )
                    time.sleep(0.5 * (2 ** attempt))
        except (httpx.HTTPError, ValueError) as exc:
            response = exc.response if isinstance(exc, httpx.HTTPStatusError) else None
            status_code = response.status_code if response is not None else None
            response_detail = None
            if response is not None:
                try:
                    response_detail = response.json().get("detail")
                except (ValueError, AttributeError):
                    response_detail = response.text[:500]
            message = "Local Roboflow inference request failed"
            if isinstance(exc, httpx.ConnectError):
                message = "Cannot connect to local Roboflow inference on port 9001. Start scripts/run_local_roboflow.py."
            elif isinstance(exc, httpx.ReadTimeout):
                message = "Local Roboflow inference timed out while loading or running the model."
            elif status_code == 403:
                message = "Roboflow did not authorize the private model download or local deployment"
            raise DependencyUnavailableError(
                message,
                details={
                    "state": "INFERENCE_REQUEST_FAILED",
                    "dependency": "roboflow",
                    "model_id": self.model_id,
                    "status_code": status_code,
                    "server_detail": response_detail,
                },
            ) from exc

        if isinstance(result, list):
            result = result[0] if result else {}
        detections: list[Detection] = []
        for prediction in result.get("predictions", []):
            confidence = float(prediction.get("confidence", 0))
            if confidence < self.confidence:
                continue
            x, y = float(prediction["x"]), float(prediction["y"])
            width, height = float(prediction["width"]), float(prediction["height"])
            detections.append(Detection(
                class_name=str(prediction.get("class", "unknown")),
                confidence=confidence,
                xyxy=(x - width / 2, y - height / 2, x + width / 2, y + height / 2),
            ))
        return detections

    def close(self) -> None:
        self.client.close()
