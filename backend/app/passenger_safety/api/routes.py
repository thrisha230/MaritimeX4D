from __future__ import annotations

from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.app.auth.rbac import require_permission
from backend.app.core.config import get_settings
from backend.app.core.exceptions import DomainError, ResourceNotFoundError
from backend.app.db.models import SafetyEvent, User
from backend.app.passenger_safety.postgresql.models import (
    EvacuationEvent, EvacuationRoute, PersonTrack, SafetyAlert, SafetyDetection,
    SafetyIncident, SafetyVideo, VesselLayout,
)
from backend.app.passenger_safety.postgresql.session import get_db
from backend.app.passenger_safety.schemas.api import EvacuationRequest, VesselLayoutCreate
from backend.app.passenger_safety.schemas.safety_risk import SafetyRiskRequest
from backend.app.passenger_safety.services.evacuation_service import calculate_safe_path
from backend.app.passenger_safety.services.fire_smoke_service import detect_fire_smoke
from backend.app.passenger_safety.services.life_jacket_service import detect_life_jackets
from backend.app.passenger_safety.services.model_loader import safety_artifact_status
from backend.app.passenger_safety.services.persistence import persist_safety_event
from backend.app.passenger_safety.services.person_detection_service import detect_people
from backend.app.passenger_safety.services.presentation import alert_dict, incident_dict, video_dict
from backend.app.passenger_safety.services.roboflow_adapter import model_reference_status


router = APIRouter(tags=["passenger safety"])
read = require_permission("read")
operate = require_permission("safety:operate")
VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov"}
VIDEO_CONTENT_TYPES = {
    "video/mp4", "application/mp4", "video/x-msvideo", "video/avi",
    "video/quicktime", "application/octet-stream",
}


def _video_or_404(db: Session, video_id: str) -> SafetyVideo:
    video = db.get(SafetyVideo, video_id)
    if video is None:
        raise ResourceNotFoundError("Passenger Safety video was not found")
    return video


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "models": {task: safety_artifact_status(task) for task in (
            "person_detection", "fire_smoke", "life_jacket", "safety_risk",
        )},
        "worker": "PostgreSQL persistent queue",
    }


@router.get("/models")
def models(_: User = Depends(read)) -> dict:
    import httpx as _httpx
    settings = get_settings()
    hosted = settings.roboflow_inference_mode == "hosted"
    life_status = model_reference_status(settings.life_jacket_model_id)
    fire_status = model_reference_status(settings.fire_smoke_model_id)
    if hosted:
        configured = (
            settings.roboflow_inference_url.rstrip('/') == "https://serverless.roboflow.com"
            and bool(settings.roboflow_api_key.strip())
            and life_status["available"] and fire_status["available"]
        )
        roboflow_status = "configured" if configured else "not_configured"
        notice = None if configured else "Roboflow hosted inference requires the official endpoint, API keys and model IDs."
    else:
        try:
            resp = _httpx.get(f"{settings.roboflow_inference_url}/health", timeout=1.5)
            roboflow_status = "running" if resp.is_success else "unreachable"
        except Exception:
            roboflow_status = "not_running"
        notice = None if roboflow_status == "running" else "Local Roboflow inference is unavailable on port 9001."
    return {
        "life_jacket": life_status,
        "fire_smoke": fire_status,
        "inference_url": settings.roboflow_inference_url,
        "inference_mode": settings.roboflow_inference_mode,
        "inference_service_status": roboflow_status,
        "inference_service_notice": notice,
        "demo_mode": False,
        "credentials_exposed": False,
    }


async def _run_image_detection(
    *, task: str, file: UploadFile, confidence: float, camera_code: str | None, db: Session,
) -> dict:
    if file.content_type not in {"image/jpeg", "image/png", "image/webp", "application/octet-stream"}:
        if file.content_type in {"video/mp4", "application/mp4"}:
            raise DomainError(
                "This endpoint accepts still images only. Upload MP4 passenger videos to POST /api/v1/safety/videos"
            )
        raise DomainError("Upload Content-Type must be JPEG, PNG, or WebP")
    try:
        content = await file.read(20 * 1024 * 1024 + 1)
    finally:
        await file.close()
    if len(content) > 20 * 1024 * 1024:
        raise DomainError("Image exceeds the 20 MB upload limit")
    runners = {
        "person_detection": detect_people,
        "fire_smoke": detect_fire_smoke,
        "life_jacket": detect_life_jackets,
    }
    result = runners[task](content, confidence)
    severity = "CRITICAL" if task == "fire_smoke" and result.get("hazard_detected") else None
    event_id = persist_safety_event(
        db, event_type=task, result=result, model_version=result["model_version"],
        camera_code=camera_code.strip() if camera_code else None, severity=severity,
    )
    return {"event_id": event_id, **result}


@router.post(
    "/person/detect",
    summary="Detect people in a still image",
    description="Accepts JPEG, PNG, or WebP images. For MP4 processing, use POST /api/v1/safety/videos.",
)
async def person_detect(file: UploadFile = File(...), confidence: float = Form(default=0.35, ge=0, le=1), camera_code: str | None = Form(default=None), db: Session = Depends(get_db), _: User = Depends(operate)) -> dict:
    return await _run_image_detection(task="person_detection", file=file, confidence=confidence, camera_code=camera_code, db=db)


@router.post("/fire-smoke/detect")
async def fire_smoke_detect(file: UploadFile = File(...), confidence: float = Form(default=0.35, ge=0, le=1), camera_code: str | None = Form(default=None), db: Session = Depends(get_db), _: User = Depends(operate)) -> dict:
    return await _run_image_detection(task="fire_smoke", file=file, confidence=confidence, camera_code=camera_code, db=db)


@router.post("/life-jacket/detect")
async def life_jacket_detect(file: UploadFile = File(...), confidence: float = Form(default=0.35, ge=0, le=1), camera_code: str | None = Form(default=None), db: Session = Depends(get_db), _: User = Depends(operate)) -> dict:
    return await _run_image_detection(task="life_jacket", file=file, confidence=confidence, camera_code=camera_code, db=db)


@router.post("/risk/assess")
def risk_assess(payload: SafetyRiskRequest, db: Session = Depends(get_db), _: User = Depends(operate)) -> dict:
    from backend.app.passenger_safety.services.safety_risk_service import assess_safety_risk
    result = {"task": "safety_risk", **assess_safety_risk(payload.features)}
    event_id = persist_safety_event(db, event_type="safety_risk", result=result, model_version=result["model_version"])
    return {"event_id": event_id, **result}


def _legacy_events(db: Session, event_type: str, limit: int) -> list[dict]:
    rows = db.scalars(select(SafetyEvent).where(SafetyEvent.event_type == event_type).order_by(SafetyEvent.created_at.desc()).limit(limit)).all()
    return [{"id": row.id, "event_type": row.event_type, "severity": row.severity, "camera_code": row.camera_code, "model_version": row.model_version, "result": row.result, "acknowledged": row.acknowledged, "created_at": row.created_at} for row in rows]


@router.get("/fire")
def fire_events(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db), _: User = Depends(read)) -> list[dict]:
    return _legacy_events(db, "fire_smoke", limit)


@router.get("/smoke")
def smoke_events(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db), _: User = Depends(read)) -> list[dict]:
    return _legacy_events(db, "fire_smoke", limit)


@router.get("/life-jacket")
def life_jacket_events(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db), _: User = Depends(read)) -> list[dict]:
    return _legacy_events(db, "life_jacket", limit)


@router.post(
    "/videos",
    status_code=status.HTTP_202_ACCEPTED,
    summary="Upload and process a passenger-safety video",
    description="Queues an MP4, AVI, or MOV for Roboflow inference and annotated-video generation.",
)
@router.post("/videos/upload", status_code=status.HTTP_202_ACCEPTED, include_in_schema=False)
async def upload_video(
    background_tasks: BackgroundTasks, file: UploadFile = File(...), camera_code: str | None = Form(default=None),
    task_type: str = Form(default="life_jacket"),
    db: Session = Depends(get_db), user: User = Depends(operate),
) -> dict:
    settings = get_settings()
    if task_type not in {"life_jacket", "fire_smoke"}:
        raise DomainError("Video task_type must be life_jacket or fire_smoke")
    original_name = Path(file.filename or "upload.mp4").name
    extension = Path(original_name).suffix.casefold()
    if extension not in VIDEO_EXTENSIONS:
        raise DomainError("Only MP4, AVI, and MOV video uploads are accepted")
    if file.content_type not in VIDEO_CONTENT_TYPES:
        raise DomainError("Upload Content-Type must be MP4, AVI, or QuickTime video")
    upload_dir = settings.passenger_safety_storage_root / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid4()}{extension}"
    destination = upload_dir / stored_name
    max_bytes = settings.passenger_safety_max_upload_mb * 1024 * 1024
    size = 0
    try:
        with destination.open("xb") as output:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > max_bytes:
                    raise DomainError(f"Video exceeds the {settings.passenger_safety_max_upload_mb} MB upload limit")
                output.write(chunk)
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    finally:
        await file.close()
    if size == 0:
        destination.unlink(missing_ok=True)
        raise DomainError("Uploaded video is empty")
    video = SafetyVideo(
        original_filename=original_name, stored_filename=stored_name, input_path=str(destination),
        content_type=file.content_type or "video/mp4", size_bytes=size, status="PENDING",
        uploaded_by=user.username, camera_code=camera_code.strip() if camera_code else None,
        model_status={
            "task_type": task_type,
            "inference_mode": settings.roboflow_inference_mode,
            "life_jacket": model_reference_status(settings.life_jacket_model_id),
            "fire_smoke": model_reference_status(settings.fire_smoke_model_id),
        },
    )
    db.add(video)
    db.commit()
    db.refresh(video)
    # Production uses the same PostgreSQL job record as the durable worker. The
    # in-process kick starts immediately; the worker CLI recovers pending jobs
    # after process restarts.
    if settings.database_url:
        from backend.app.passenger_safety.services.video_processor import process_video_job
        background_tasks.add_task(process_video_job, video.id)
    return {**video_dict(video), "message": "Video queued for automatic processing"}


@router.get("/videos")
def list_videos(
    limit: int = Query(default=50, ge=1, le=200), db: Session = Depends(get_db), _: User = Depends(read),
) -> list[dict]:
    rows = db.scalars(select(SafetyVideo).order_by(SafetyVideo.created_at.desc()).limit(limit)).all()
    return [video_dict(row) for row in rows]


@router.get("/videos/{video_id}/status")
def video_status(video_id: str, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    return video_dict(_video_or_404(db, video_id))


@router.get("/videos/{video_id}/result")
def video_result(video_id: str, db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    video = _video_or_404(db, video_id)
    detections = db.scalars(
        select(SafetyDetection).where(SafetyDetection.video_id == video_id)
        .order_by(SafetyDetection.frame_number, SafetyDetection.id)
    ).all()
    tracks = db.scalars(
        select(PersonTrack).where(PersonTrack.video_id == video_id)
        .order_by(PersonTrack.frame_number, PersonTrack.track_id)
    ).all()
    return {
        "video": video_dict(video),
        "detections": [{
            "id": row.id, "detector": row.detector, "class_name": row.class_name,
            "confidence": row.confidence, "frame_number": row.frame_number,
            "timestamp_seconds": row.timestamp_seconds, "bbox": row.bbox, "track_id": row.track_id,
        } for row in detections],
        "tracks": [{
            "track_id": row.track_id, "frame_number": row.frame_number,
            "timestamp_seconds": row.timestamp_seconds, "bbox": row.bbox,
            "life_jacket_status": row.life_jacket_status, "confidence": row.confidence,
        } for row in tracks],
    }


@router.get("/videos/{video_id}/download")
def download_video(video_id: str, db: Session = Depends(get_db), _: User = Depends(read)) -> FileResponse:
    video = _video_or_404(db, video_id)
    if video.status != "COMPLETED" or not video.output_path:
        raise DomainError("Processed video is not available yet")
    path = Path(video.output_path)
    if not path.is_file():
        raise ResourceNotFoundError("Processed video file is unavailable")
    return FileResponse(path, media_type="video/mp4", filename=f"processed-{Path(video.original_filename).stem}.mp4")


@router.get("/incidents")
def incidents(
    limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db), _: User = Depends(read),
) -> list[dict]:
    rows = db.scalars(select(SafetyIncident).order_by(SafetyIncident.created_at.desc()).limit(limit)).all()
    return [incident_dict(row) for row in rows]


@router.get("/events")
def safety_events(
    limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db), _: User = Depends(read),
) -> list[dict]:
    rows = db.scalars(select(SafetyEvent).order_by(SafetyEvent.created_at.desc()).limit(limit)).all()
    return [{
        "id": row.id, "event_type": row.event_type, "severity": row.severity,
        "camera_code": row.camera_code, "media_reference": row.media_reference,
        "model_version": row.model_version, "result": row.result,
        "acknowledged": row.acknowledged, "created_at": row.created_at,
    } for row in rows]


@router.get("/alerts")
def alerts(
    active_only: bool = False, db: Session = Depends(get_db), _: User = Depends(read),
) -> list[dict]:
    statement = select(SafetyAlert).order_by(SafetyAlert.created_at.desc())
    if active_only:
        statement = statement.where(SafetyAlert.acknowledged.is_(False))
    return [alert_dict(row) for row in db.scalars(statement).all()]


@router.post("/alerts/{alert_id}/acknowledge")
@router.put("/alerts/{alert_id}/acknowledge", include_in_schema=False)
def acknowledge_alert(
    alert_id: str, db: Session = Depends(get_db), user: User = Depends(operate),
) -> dict:
    alert = db.get(SafetyAlert, alert_id)
    if alert is None:
        raise ResourceNotFoundError("Safety alert was not found")
    if not alert.acknowledged:
        from backend.app.db.models import utcnow
        alert.acknowledged = True
        alert.acknowledged_by = user.username
        alert.acknowledged_at = utcnow()
        if alert.incident_id:
            incident = db.get(SafetyIncident, alert.incident_id)
            if incident:
                incident.status = "OPERATOR_ACKNOWLEDGED"
        db.commit()
        db.refresh(alert)
    return alert_dict(alert)


@router.post("/vessel-layouts", status_code=status.HTTP_201_CREATED)
def create_layout(
    payload: VesselLayoutCreate, db: Session = Depends(get_db), _: User = Depends(operate),
) -> dict:
    layout = VesselLayout(**payload.model_dump())
    db.add(layout)
    db.commit()
    db.refresh(layout)
    return {"id": layout.id, **payload.model_dump(), "active": layout.active, "created_at": layout.created_at}


@router.get("/vessel-layouts")
def list_layouts(db: Session = Depends(get_db), _: User = Depends(read)) -> list[dict]:
    rows = db.scalars(select(VesselLayout).where(VesselLayout.active.is_(True)).order_by(VesselLayout.created_at.desc())).all()
    return [{
        "id": row.id, "vessel_code": row.vessel_code, "name": row.name, "deck_code": row.deck_code,
        "graph": row.graph, "camera_zones": row.camera_zones,
        "approved_procedure_reference": row.approved_procedure_reference,
    } for row in rows]


@router.post("/evacuation/calculate")
def calculate_evacuation(
    payload: EvacuationRequest, db: Session = Depends(get_db), user: User = Depends(operate),
) -> dict:
    layout = db.get(VesselLayout, payload.layout_id)
    if layout is None or not layout.active:
        raise ResourceNotFoundError("Active vessel layout was not found")
    blocked = set(payload.hazard_nodes)
    if payload.incident_id:
        incident = db.get(SafetyIncident, payload.incident_id)
        if incident is None:
            raise ResourceNotFoundError("Safety incident was not found")
        if incident.zone_code:
            blocked.add(incident.zone_code)
        elif not blocked:
            raise DomainError("Incident has no configured vessel zone; provide validated hazard nodes")
    result = calculate_safe_path(layout.graph, payload.source_node, blocked)
    route = EvacuationRoute(
        layout_id=layout.id, source_node=payload.source_node, destination_node=result["destination"],
        path=result["path"], distance=result["distance"], blocked_nodes=sorted(blocked),
        advisory_warning=result["warning"],
    )
    db.add(route)
    db.flush()
    event = EvacuationEvent(
        layout_id=layout.id, route_id=route.id, incident_id=payload.incident_id,
        requested_by=user.username, hazard_nodes=sorted(blocked), status="ADVISORY",
    )
    db.add(event)
    db.commit()
    return {
        "route_id": route.id, "event_id": event.id, "layout_id": layout.id,
        "source_node": payload.source_node, **result, "blocked_nodes": sorted(blocked),
        "approved_procedure_reference": layout.approved_procedure_reference,
        "operator_confirmed": False,
    }


@router.get("/command-center")
def command_center(db: Session = Depends(get_db), _: User = Depends(read)) -> dict:
    videos = db.scalars(select(SafetyVideo).order_by(SafetyVideo.created_at.desc()).limit(20)).all()
    incidents_rows = db.scalars(select(SafetyIncident).order_by(SafetyIncident.created_at.desc()).limit(20)).all()
    alert_rows = db.scalars(select(SafetyAlert).order_by(SafetyAlert.created_at.desc()).limit(20)).all()
    total = db.scalar(select(func.count()).select_from(SafetyVideo)) or 0
    completed = db.scalar(select(func.count()).select_from(SafetyVideo).where(SafetyVideo.status == "COMPLETED")) or 0
    pending = db.scalar(select(func.count()).select_from(SafetyVideo).where(SafetyVideo.status.in_(["PENDING", "PROCESSING"]))) or 0
    active_alerts = db.scalar(select(func.count()).select_from(SafetyAlert).where(SafetyAlert.acknowledged.is_(False))) or 0
    summaries = [
        summary or {} for summary in db.scalars(
            select(SafetyVideo.summary).where(SafetyVideo.status == "COMPLETED")
        ).all()
    ]
    wearing = sum(int(item.get("wearing_life_jacket", 0)) for item in summaries)
    not_wearing = sum(int(item.get("not_wearing_life_jacket", 0)) for item in summaries)
    uncertain = sum(int(item.get("unknown_status", 0)) for item in summaries)
    total_unique = wearing + not_wearing + uncertain
    compliance = round(wearing / (wearing + not_wearing) * 100, 1) if wearing + not_wearing else None
    fire_detections = sum(int(item.get("fire_detections", 0)) for item in summaries)
    smoke_detections = sum(int(item.get("smoke_detections", 0)) for item in summaries)
    jacket_videos = sum(item.get("task_type", "life_jacket") == "life_jacket" for item in summaries)
    fire_smoke_videos = sum(item.get("task_type") == "fire_smoke" for item in summaries)
    settings = get_settings()
    routes = db.scalars(select(EvacuationRoute).order_by(EvacuationRoute.created_at.desc()).limit(10)).all()
    return {
        "stats": {
            "total_videos": total, "completed_videos": completed, "pending_jobs": pending,
            "active_alerts": active_alerts, "wearing_life_jacket": wearing,
            "not_wearing_life_jacket": not_wearing, "unknown_status": uncertain,
            "total_unique_passengers": total_unique, "safety_violations": not_wearing,
            "compliance_pct": compliance,
            "fire_detections": fire_detections, "smoke_detections": smoke_detections,
            "life_jacket_videos": jacket_videos, "fire_smoke_videos": fire_smoke_videos,
        },
        "model_status": {
            "life_jacket": model_reference_status(settings.life_jacket_model_id),
            "fire_smoke": model_reference_status(settings.fire_smoke_model_id),
        },
        "recent_videos": [video_dict(row) for row in videos],
        "recent_incidents": [incident_dict(row) for row in incidents_rows],
        "alerts": [alert_dict(row) for row in alert_rows],
        "evacuation_recommendations": [{
            "id": row.id, "layout_id": row.layout_id, "source_node": row.source_node,
            "destination_node": row.destination_node, "path": row.path, "distance": row.distance,
            "blocked_nodes": row.blocked_nodes, "warning": row.advisory_warning,
            "created_at": row.created_at,
        } for row in routes],
        "detection_notice": "AI detections remain unconfirmed until acknowledged by an authorized operator.",
    }
