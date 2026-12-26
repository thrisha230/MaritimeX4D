from backend.app.passenger_safety.services.detection import run_detection


def detect_fire_smoke(content: bytes, confidence: float) -> dict:
    result = run_detection("fire_smoke", content, confidence)
    result["hazard_detected"] = bool(result["detections"])
    return result
