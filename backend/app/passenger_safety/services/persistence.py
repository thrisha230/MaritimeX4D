from sqlalchemy.orm import Session

from backend.app.db.models import SafetyEvent
from backend.app.passenger_safety.postgresql.models import (
    FireSmokeEvent, LifeJacketEvent, PersonDetectionEvent, SafetyRiskAssessment,
)


def persist_safety_event(
    db: Session, *, event_type: str, result: dict, model_version: str | None = None,
    camera_code: str | None = None, severity: str | None = None, media_reference: str | None = None,
) -> str:
    event = SafetyEvent(
        event_type=event_type, severity=severity, camera_code=camera_code,
        media_reference=media_reference, model_version=model_version, result=result,
    )
    db.add(event)
    db.flush()
    common = {
        "event_id": event.id, "detection_count": len(result.get("detections", [])),
        "image_width": int(result.get("image_width", 0)), "image_height": int(result.get("image_height", 0)),
        "confidence_threshold": float(result.get("confidence_threshold", 0)),
        "detections": result.get("detections", []),
    }
    if event_type == "person_detection":
        db.add(PersonDetectionEvent(**common))
    elif event_type == "fire_smoke":
        db.add(FireSmokeEvent(**common, hazard_detected=bool(common["detection_count"])))
    elif event_type == "life_jacket":
        detections = common["detections"]
        compliant = sum(1 for item in detections if item.get("status") == "WEARING")
        db.add(LifeJacketEvent(**common, compliant_count=compliant, noncompliant_count=len(detections) - compliant))
    elif event_type == "safety_risk":
        db.add(SafetyRiskAssessment(
            event_id=event.id, task_type=result.get("task_type", "classification"),
            risk_class=result.get("risk_class"), risk_score=result.get("risk_score"),
            confidence=result.get("confidence"), feature_order=result.get("feature_order", []),
            input_features=result.get("input_features", {}),
        ))
    db.commit()
    return event.id
