from __future__ import annotations

from backend.app.passenger_safety.postgresql.models import SafetyAlert, SafetyIncident, SafetyVideo


def video_dict(video: SafetyVideo) -> dict:
    return {
        "id": video.id, "original_filename": video.original_filename, "status": video.status,
        "progress_pct": video.progress_pct, "size_bytes": video.size_bytes,
        "error_message": video.error_message, "model_status": video.model_status or {},
        "summary": video.summary or {}, "created_at": video.created_at,
        "started_at": video.started_at, "completed_at": video.completed_at,
    }


def incident_dict(item: SafetyIncident) -> dict:
    return {
        "id": item.id, "video_id": item.video_id, "incident_type": item.incident_type,
        "severity": item.severity, "confidence": item.confidence,
        "timestamp_seconds": item.timestamp_seconds, "camera_code": item.camera_code,
        "zone_code": item.zone_code, "status": item.status, "details": item.details,
        "created_at": item.created_at,
    }


def alert_dict(item: SafetyAlert) -> dict:
    return {
        "id": item.id, "incident_id": item.incident_id, "alert_type": item.alert_type,
        "severity": item.severity, "message": item.message, "acknowledged": item.acknowledged,
        "acknowledged_by": item.acknowledged_by, "acknowledged_at": item.acknowledged_at,
        "created_at": item.created_at,
    }
