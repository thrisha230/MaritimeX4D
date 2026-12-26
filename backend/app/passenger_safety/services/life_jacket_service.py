from backend.app.passenger_safety.services.detection import run_detection


def detect_life_jackets(content: bytes, confidence: float) -> dict:
    result = run_detection("life_jacket", content, confidence)
    compliant = sum("not" not in row["class_name"].casefold() for row in result["detections"])
    result["compliant_count"] = compliant
    result["noncompliant_count"] = len(result["detections"]) - compliant
    return result
