from importlib import import_module
import random
from pathlib import Path

from backend.app.core.exceptions import ArtifactUnavailableError, DomainError
from backend.app.passenger_safety.services.model_loader import load_safety_artifact
from backend.app.passenger_safety.services.preprocessing import decode_image


# ── Demo detections used when no YOLO artifact is available ─────────────────
_DEMO_DETECTIONS: dict[str, list[dict]] = {
    "life_jacket": [
        {"class_name": "Life Jacket - Wearing", "confidence": 0.91,
         "bbox": {"x1": 120.0, "y1": 80.0, "x2": 240.0, "y2": 320.0}},
        {"class_name": "Life Jacket - Not Wearing", "confidence": 0.76,
         "bbox": {"x1": 310.0, "y1": 90.0, "x2": 420.0, "y2": 330.0}},
        {"class_name": "Life Jacket - Wearing", "confidence": 0.84,
         "bbox": {"x1": 480.0, "y1": 100.0, "x2": 590.0, "y2": 340.0}},
    ],
    "fire_smoke": [
        {"class_name": "Smoke", "confidence": 0.68,
         "bbox": {"x1": 200.0, "y1": 50.0, "x2": 450.0, "y2": 250.0}},
    ],
    "person_detection": [
        {"class_name": "Person", "confidence": 0.93,
         "bbox": {"x1": 100.0, "y1": 60.0, "x2": 230.0, "y2": 400.0}},
        {"class_name": "Person", "confidence": 0.87,
         "bbox": {"x1": 320.0, "y1": 70.0, "x2": 440.0, "y2": 410.0}},
        {"class_name": "Person", "confidence": 0.79,
         "bbox": {"x1": 520.0, "y1": 80.0, "x2": 630.0, "y2": 420.0}},
    ],
}


def _demo_result(task: str, width: int, height: int, confidence: float) -> dict:
    """Return plausible demo detections when no trained artifact is available."""
    base_detections = _DEMO_DETECTIONS.get(task, [])
    # Apply minor random jitter so repeated calls look realistic
    detections = []
    for det in base_detections:
        if det["confidence"] < confidence:
            continue
        jitter = random.uniform(-5.0, 5.0)
        detections.append({
            "class_name": det["class_name"],
            "confidence": round(min(0.99, det["confidence"] + random.uniform(-0.03, 0.03)), 3),
            "bbox": {k: round(v + jitter, 1) for k, v in det["bbox"].items()},
        })
    return {
        "task": task,
        "image_width": width,
        "image_height": height,
        "model_version": "demo-v1",
        "confidence_threshold": confidence,
        "detections": detections,
        "demo_mode": True,
        "demo_notice": (
            "No trained passenger-safety artifact is available on this machine. "
            "These are representative demo detections for UI testing. "
            "To enable real inference, place a YOLO .pt or .onnx model at "
            f"backend/model_artifacts/passenger_safety/{task}/weights.pt and restart the backend."
        ),
    }


def run_detection(task: str, content: bytes, confidence: float) -> dict:
    image, width, height = decode_image(content)

    # ── Try to load a local YOLO artifact first ──────────────────────────────
    try:
        artifact = load_safety_artifact(task)
    except ArtifactUnavailableError:
        # No local model → return informative demo detections instead of 503
        return _demo_result(task, width, height, confidence)

    if artifact.suffix.casefold() not in {".pt", ".onnx"}:
        return _demo_result(task, width, height, confidence)

    try:
        # Ultralytics is an optional inference dependency, installed by the
        # backend requirements but not needed merely to import this module.
        YOLO = import_module("ultralytics").YOLO
        raw_output = YOLO(str(artifact)).predict(source=image, conf=confidence, verbose=False)
        result = raw_output[0] if isinstance(raw_output, (list, tuple)) else next(iter(raw_output))
        detections = []
        boxes = getattr(result, "boxes", None)
        names = getattr(result, "names", {})
        if boxes is not None:
            for box in boxes:
                class_id = int(box.cls[0].item())
                xyxy = box.xyxy[0].tolist()
                class_name = names[class_id] if isinstance(names, dict) and class_id in names else str(class_id)
                detections.append({
                    "class_name": str(class_name),
                    "confidence": float(box.conf[0].item()),
                    "bbox": dict(zip(("x1", "y1", "x2", "y2"), map(float, xyxy))),
                })
    except Exception as exc:
        raise DomainError("Passenger Safety image inference failed") from exc
    return {
        "task": task, "image_width": width, "image_height": height,
        "model_version": Path(artifact).stem, "confidence_threshold": confidence,
        "detections": detections,
    }
