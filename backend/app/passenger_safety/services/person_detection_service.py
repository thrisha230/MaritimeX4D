from backend.app.passenger_safety.services.detection import run_detection


def detect_people(content: bytes, confidence: float) -> dict:
    return run_detection("person_detection", content, confidence)
