from __future__ import annotations

import logging
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, cast

from sqlalchemy import select, update
from sqlalchemy.orm import Session, sessionmaker

from backend.app.core.config import Settings, get_settings
from backend.app.core.exceptions import DomainError
from backend.app.passenger_safety.postgresql.models import (
    PersonTrack, SafetyAlert, SafetyDetection, SafetyIncident, SafetyVideo, VesselLayout,
)
from backend.app.passenger_safety.postgresql.session import get_session_factory
from backend.app.passenger_safety.services.jacket_smoother import JacketStatusSmoother
from backend.app.passenger_safety.services.person_tracker import PersonTracker
from backend.app.passenger_safety.services.roboflow_adapter import (
    Detection, RoboflowDetectionAdapter, model_reference_status,
)


logger = logging.getLogger(__name__)
DetectorFactory = Callable[..., RoboflowDetectionAdapter]


def _finalize_browser_mp4(output_path: Path) -> None:
    """Close the OpenCV output and convert it to H.264 for browser playback."""
    try:
        import imageio_ffmpeg
    except ImportError as exc:
        raise DomainError("imageio-ffmpeg is required to create browser-playable video") from exc
    encoded_path = output_path.with_name(f"{output_path.stem}.encoding.mp4")
    try:
        completed = subprocess.run(
            [
                imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-i", str(output_path),
                "-an", "-c:v", "libx264", "-preset", "veryfast",
                "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(encoded_path),
            ],
            capture_output=True,
            text=True,
            timeout=30 * 60,
            check=False,
        )
        if completed.returncode != 0 or not encoded_path.is_file() or encoded_path.stat().st_size == 0:
            raise DomainError("Processed video could not be encoded for browser playback")
        encoded_path.replace(output_path)
    finally:
        encoded_path.unlink(missing_ok=True)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _life_jacket_status(label: str, settings: Settings) -> str:
    normalized = label.casefold().replace("-", " ").replace("_", " ").strip()
    wearing = {item.casefold().replace("-", " ").replace("_", " ").strip() for item in settings.life_jacket_wearing_classes}
    not_wearing = {item.casefold().replace("-", " ").replace("_", " ").strip() for item in settings.life_jacket_not_wearing_classes}
    if normalized in not_wearing:
        return "NOT_WEARING"
    if normalized in wearing:
        return "WEARING"
    return "UNKNOWN"


def _bbox_dict(detection: Detection) -> dict[str, float]:
    x1, y1, x2, y2 = detection.xyxy
    return {"x1": round(x1, 2), "y1": round(y1, 2), "x2": round(x2, 2), "y2": round(y2, 2)}


def _hazard_kind(label: str) -> str | None:
    normalized = label.casefold()
    return "smoke" if "smoke" in normalized else "fire" if "fire" in normalized else None


def _hazard_color(kind: str) -> tuple[int, int, int]:
    """Return OpenCV BGR colors: red for fire and orange for smoke."""
    return (0, 0, 255) if kind == "fire" else (0, 165, 255)


def _infer_at_working_resolution(detector, frame, max_dimension: int, cv2) -> list[Detection]:
    """Run inference on a bounded image and restore boxes to source coordinates."""
    height, width = frame.shape[:2]
    longest_side = max(width, height)
    if longest_side <= max_dimension:
        return detector.infer(frame)
    scale = max_dimension / longest_side
    resized = cv2.resize(
        frame,
        (max(1, round(width * scale)), max(1, round(height * scale))),
        interpolation=cv2.INTER_AREA,
    )
    detections = detector.infer(resized)
    inverse = 1 / scale
    restored: list[Detection] = []
    for item in detections:
        x1, y1, x2, y2 = item.xyxy
        restored.append(Detection(
            class_name=item.class_name,
            confidence=item.confidence,
            xyxy=(x1 * inverse, y1 * inverse, x2 * inverse, y2 * inverse),
        ))
    return restored


def _add_incident_and_alert(
    db: Session, *, video: SafetyVideo, incident_type: str, severity: str,
    confidence: float | None, timestamp_seconds: float | None, message: str, details: dict,
    zone_code: str | None = None,
) -> SafetyIncident:
    incident = SafetyIncident(
        video_id=video.id, incident_type=incident_type, severity=severity, confidence=confidence,
        timestamp_seconds=timestamp_seconds, camera_code=video.camera_code, zone_code=zone_code,
        status="AI_DETECTED", details=details,
    )
    db.add(incident)
    db.flush()
    db.add(SafetyAlert(
        incident_id=incident.id, alert_type=incident_type, severity=severity,
        message=message, acknowledged=False,
    ))
    return incident


def process_video_job(
    video_id: str, *, session_factory: sessionmaker[Session] | None = None,
    detector_factory: DetectorFactory = RoboflowDetectionAdapter,
) -> None:
    """Process one persisted job sequentially; safe to call from a durable queue worker."""
    settings = get_settings()
    factory = session_factory or get_session_factory()
    capture = writer = life_detector = fire_detector = None
    output_path: Path | None = None
    with factory() as db:
        video = db.get(SafetyVideo, video_id)
        if video is None:
            logger.warning("Passenger Safety job no longer exists: %s", video_id)
            return
        claim = db.execute(
            update(SafetyVideo)
            .where(SafetyVideo.id == video_id, SafetyVideo.status == "PENDING")
            .values(status="PROCESSING", started_at=utcnow(), progress_pct=1, error_message=None)
        )
        if getattr(claim, "rowcount", 0) != 1:
            db.rollback()
            return
        db.commit()
        db.refresh(video)
        try:
            task_type = (video.model_status or {}).get("task_type", "life_jacket")
            if task_type not in {"life_jacket", "fire_smoke"}:
                raise DomainError("Unsupported Passenger Safety video task")
            life_status = model_reference_status(settings.life_jacket_model_id)
            fire_status = model_reference_status(settings.fire_smoke_model_id)
            video.model_status = {
                "task_type": task_type,
                "life_jacket": life_status,
                "fire_smoke": fire_status,
            }
            db.commit()

            if task_type == "life_jacket":
                try:
                    life_detector = detector_factory(
                        api_url=settings.roboflow_inference_url, api_key=settings.roboflow_api_key,
                        model_id=settings.life_jacket_model_id,
                        confidence=settings.passenger_safety_detection_confidence,
                    )
                except Exception as exc:
                    # Local Roboflow service is not running — mark job as unavailable
                    # rather than failing hard, so the video record is still accessible.
                    db.rollback()
                    video = db.get(SafetyVideo, video_id)
                    if video is not None:
                        video.status = "UNAVAILABLE"
                        video.completed_at = utcnow()
                        video.error_message = (
                            "Local Roboflow inference service is not running. "
                            "Start it with: python scripts/run_local_roboflow.py"
                            f" (Original error: {exc})"
                        )
                        db.commit()
                    logger.warning("Local Roboflow service unavailable for video %s: %s", video_id, exc)
                    return
            if task_type == "fire_smoke":
                try:
                    fire_detector = detector_factory(
                        api_url=settings.roboflow_inference_url,
                        api_key=settings.roboflow_fire_smoke_api_key or settings.roboflow_api_key,
                        model_id=settings.fire_smoke_model_id,
                        confidence=settings.passenger_safety_detection_confidence,
                    )
                except Exception as exc:
                    db.rollback()
                    video = db.get(SafetyVideo, video_id)
                    if video is not None:
                        video.status = "UNAVAILABLE"
                        video.completed_at = utcnow()
                        video.error_message = (
                            "Local Roboflow inference service is not running. "
                            "Start it with: python scripts/run_local_roboflow.py"
                            f" (Original error: {exc})"
                        )
                        db.commit()
                    logger.warning("Local Roboflow service unavailable for video %s: %s", video_id, exc)
                    return

            try:
                import cv2
            except ImportError as exc:
                raise DomainError("opencv-python-headless is required for video processing") from exc

            input_path = Path(video.input_path)
            if not input_path.is_file():
                raise DomainError("Uploaded video file is unavailable")
            capture = cv2.VideoCapture(str(input_path))
            if not capture.isOpened():
                raise DomainError("Uploaded file is not a readable video")
            fps = float(capture.get(cv2.CAP_PROP_FPS) or 0)
            width = int(capture.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
            height = int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
            total_frames = int(capture.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
            if fps <= 0 or width <= 0 or height <= 0:
                raise DomainError("Video metadata is invalid or unsupported")

            output_dir = settings.passenger_safety_storage_root / "processed"
            output_dir.mkdir(parents=True, exist_ok=True)
            output_path = output_dir / f"{video.id}.mp4"
            fourcc_fn = getattr(cv2.VideoWriter, "fourcc", None) or getattr(cv2, "VideoWriter_fourcc", None)
            fourcc_val = cast(int, fourcc_fn(*"mp4v")) if callable(fourcc_fn) else 0x7634706d
            output_fps = min(fps, settings.passenger_safety_output_fps)
            writer = cv2.VideoWriter(str(output_path), fourcc_val, output_fps, (width, height))
            if not writer.isOpened():
                raise DomainError("Processed video encoder could not be initialized")
            tracker = PersonTracker(
                activation_threshold=settings.passenger_safety_track_activation_threshold,
                lost_track_buffer=settings.passenger_safety_lost_track_buffer, frame_rate=fps,
            )
            jacket_smoother = JacketStatusSmoother(
                window_size=settings.life_jacket_smoothing_window,
                min_observations=settings.life_jacket_smoothing_min_observations,
                consensus_ratio=settings.life_jacket_smoothing_consensus_ratio,
            )

            frame_number = 0
            output_frame_interval = fps / output_fps
            next_output_frame = 0.0
            progress_interval = max(30, round(fps * 2))
            inference_stride = (
                settings.fire_smoke_frame_stride
                if task_type == "fire_smoke"
                else settings.passenger_safety_frame_stride
            )
            fire_counts: dict[str, int] = {"fire": 0, "smoke": 0}
            hazard_detection_counts: dict[str, int] = {"fire": 0, "smoke": 0}
            hazard_max_confidence: dict[str, float] = {"fire": 0.0, "smoke": 0.0}
            hazard_first_timestamp: dict[str, float | None] = {"fire": None, "smoke": None}
            fire_incidents: set[str] = set()
            detection_count = 0
            active_life_annotations: list[tuple[Detection, int | None, str]] = []
            active_hazard_annotations: list[tuple[Detection, str]] = []
            last_observed_status: dict[int, str] = {}
            mapped_zone = None
            if video.camera_code:
                layouts = db.scalars(select(VesselLayout).where(VesselLayout.active.is_(True))).all()
                for layout in layouts:
                    zone = (layout.camera_zones or {}).get(video.camera_code)
                    if zone:
                        mapped_zone = str(zone)
                        break

            while True:
                ok, frame = capture.read()
                if not ok:
                    break
                timestamp = frame_number / fps
                if frame_number % inference_stride == 0:
                    life_detections = (
                        _infer_at_working_resolution(
                            life_detector, frame, settings.passenger_safety_inference_max_dimension, cv2,
                        )
                        if life_detector is not None else []
                    )
                    # The custom model is trained for exactly two actionable
                    # classes. Never track or annotate background/unmapped
                    # predictions as passengers.
                    life_detections = [
                        detection for detection in life_detections
                        if _life_jacket_status(detection.class_name, settings) in {"WEARING", "NOT_WEARING"}
                    ]
                    tracked = tracker.update(life_detections)
                    active_life_annotations = []
                    for detection, track_id in tracked:
                        observed_status = _life_jacket_status(detection.class_name, settings)
                        smoothed = (
                            jacket_smoother.observe(track_id, observed_status, detection.confidence)
                            if track_id is not None else None
                        )
                        if track_id is not None:
                            last_observed_status[track_id] = observed_status
                        # Smoothing reports UNKNOWN during its warm-up window.
                        # Display the model's valid binary class until a stable
                        # smoothed result is available, never UNCERTAIN.
                        status = (
                            smoothed.status
                            if smoothed is not None and smoothed.status in {"WEARING", "NOT_WEARING"}
                            else observed_status
                        )
                        bbox = _bbox_dict(detection)
                        db.add(SafetyDetection(
                            video_id=video.id, detector="life_jacket", class_name=detection.class_name,
                            confidence=detection.confidence, frame_number=frame_number,
                            timestamp_seconds=timestamp, bbox=bbox, track_id=track_id,
                        ))
                        if track_id is not None:
                            db.add(PersonTrack(
                                video_id=video.id, track_id=track_id, frame_number=frame_number,
                                timestamp_seconds=timestamp, bbox=bbox, life_jacket_status=status,
                                confidence=detection.confidence,
                            ))
                        active_life_annotations.append((detection, track_id, status))
                        detection_count += 1

                    if fire_detector is not None:
                        hazards = _infer_at_working_resolution(
                            fire_detector, frame, settings.passenger_safety_inference_max_dimension, cv2,
                        )
                        present = set()
                        active_hazard_annotations = []
                        for detection in hazards:
                            kind = _hazard_kind(detection.class_name)
                            if kind is None:
                                continue
                            present.add(kind)
                            active_hazard_annotations.append((detection, kind))
                            hazard_detection_counts[kind] += 1
                            hazard_max_confidence[kind] = max(hazard_max_confidence[kind], detection.confidence)
                            if hazard_first_timestamp[kind] is None:
                                hazard_first_timestamp[kind] = timestamp
                            bbox = _bbox_dict(detection)
                            db.add(SafetyDetection(
                                video_id=video.id, detector="fire_smoke", class_name=detection.class_name,
                                confidence=detection.confidence, frame_number=frame_number,
                                timestamp_seconds=timestamp, bbox=bbox,
                            ))
                        for kind in fire_counts:
                            fire_counts[kind] = fire_counts[kind] + 1 if kind in present else 0
                            if fire_counts[kind] >= settings.fire_smoke_temporal_frames and kind not in fire_incidents:
                                confirmed = max(
                                    (item for item in hazards if kind in item.class_name.casefold()),
                                    key=lambda item: item.confidence,
                                )
                                _add_incident_and_alert(
                                    db, video=video, incident_type=kind.upper(), severity="CRITICAL",
                                    confidence=confirmed.confidence, timestamp_seconds=timestamp,
                                    message=(
                                        f"AI detected {kind.upper()} at {timestamp:.2f}s in "
                                        f"{video.original_filename} ({confirmed.confidence:.1%} confidence)"
                                    ),
                                    details={
                                        "class": kind.upper(),
                                        "confidence": confirmed.confidence,
                                        "timestamp_seconds": timestamp,
                                        "confirmation_frames": settings.fire_smoke_temporal_frames,
                                        "operator_confirmed": False,
                                        "zone_mapping": "configured" if mapped_zone else "unavailable",
                                    },
                                    zone_code=mapped_zone,
                                )
                                fire_incidents.add(kind)

                # Generate a lightweight annotated preview at a capped FPS.
                # Its duration matches the source, but avoids encoding the same
                # sampled prediction dozens of times on high-FPS input.
                if frame_number + 1e-9 >= next_output_frame:
                    for detection, track_id, status in active_life_annotations:
                        color = (30, 190, 80) if status == "WEARING" else (30, 30, 230) if status == "NOT_WEARING" else (0, 190, 240)
                        x1, y1, x2, y2 = map(int, detection.xyxy)
                        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
                        jacket_label = "WEARING" if status == "WEARING" else "NOT WEARING"
                        label = f"Person ID: {track_id if track_id is not None else '-'} | Jacket: {jacket_label} | {detection.confidence:.0%}"
                        cv2.putText(frame, label, (max(0, x1), max(18, y1 - 6)), cv2.FONT_HERSHEY_SIMPLEX, .48, color, 2)

                    for detection, kind in active_hazard_annotations:
                        color = _hazard_color(kind)
                        x1, y1, x2, y2 = map(int, detection.xyxy)
                        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 3)
                        cv2.putText(
                            frame, f"{kind.upper()} {detection.confidence:.0%}",
                            (max(0, x1), max(18, y1 - 6)), cv2.FONT_HERSHEY_SIMPLEX, .55, color, 2,
                        )
                    writer.write(frame)
                    next_output_frame += output_frame_interval
                frame_number += 1
                if frame_number % progress_interval == 0:
                    video.progress_pct = min(99, round((frame_number / total_frames) * 100, 1)) if total_frames else 50
                    db.commit()

            if frame_number == 0:
                raise DomainError("Uploaded video contains no readable frames")
            # A job must not become COMPLETED while the MP4 container is still
            # open. Finalize it first, then convert MPEG-4 Part 2 to the H.264
            # profile supported by current browsers.
            writer.release()
            writer = None
            _finalize_browser_mp4(output_path)
            final_status = {
                track_id: (
                    result.status
                    if result.status in {"WEARING", "NOT_WEARING"}
                    else last_observed_status.get(track_id, "UNKNOWN")
                )
                for track_id, result in jacket_smoother.final_statuses().items()
            }
            wearing_tracks = {track_id for track_id, value in final_status.items() if value == "WEARING"}
            noncompliant_tracks = {track_id for track_id, value in final_status.items() if value == "NOT_WEARING"}
            unknown_tracks = {track_id for track_id, value in final_status.items() if value == "UNKNOWN"}
            if noncompliant_tracks:
                _add_incident_and_alert(
                    db, video=video, incident_type="LIFE_JACKET_NONCOMPLIANCE", severity="HIGH",
                    confidence=None, timestamp_seconds=None,
                    message=f"{len(noncompliant_tracks)} tracked passenger(s) may not be wearing life jackets",
                    details={"track_ids": sorted(noncompliant_tracks), "operator_confirmed": False},
                )
            all_known = wearing_tracks | noncompliant_tracks
            compliance = round(len(wearing_tracks) / len(all_known) * 100, 1) if all_known else None
            video.summary = {
                "task_type": task_type,
                "frames_processed": frame_number, "detection_count": detection_count,
                "tracked_people": len(all_known | unknown_tracks), "wearing_life_jacket": len(wearing_tracks),
                "not_wearing_life_jacket": len(noncompliant_tracks), "unknown_status": len(unknown_tracks),
                "compliance_pct": compliance, "hazards": sorted(fire_incidents),
                "fire_detections": hazard_detection_counts["fire"],
                "smoke_detections": hazard_detection_counts["smoke"],
                "fire_max_confidence": round(hazard_max_confidence["fire"], 4),
                "smoke_max_confidence": round(hazard_max_confidence["smoke"], 4),
                "fire_first_timestamp_seconds": hazard_first_timestamp["fire"],
                "smoke_first_timestamp_seconds": hazard_first_timestamp["smoke"],
                "total_unique_passengers": len(all_known | unknown_tracks),
                "wearing_jackets": len(wearing_tracks),
                "not_wearing_jackets": len(noncompliant_tracks),
                "uncertain": len(unknown_tracks),
                "safety_compliance_percentage": compliance,
                "safety_violations": len(noncompliant_tracks),
            }
            video.output_path = str(output_path)
            video.status, video.progress_pct, video.completed_at = "COMPLETED", 100, utcnow()
            db.commit()
        except Exception as exc:
            db.rollback()
            video = db.get(SafetyVideo, video_id)
            if video is not None:
                video.status = "FAILED"
                video.completed_at = utcnow()
                exc_str = str(exc)
                if "Local Roboflow inference request failed" in exc_str or "roboflow" in exc_str.lower():
                    video.error_message = (
                        "Local Roboflow inference service is not running on port 9001. "
                        "Start it with: python scripts/run_local_roboflow.py"
                    )
                elif isinstance(exc, DomainError):
                    video.error_message = str(exc)
                else:
                    video.error_message = "Video processing failed; consult server logs"
                db.commit()
            if writer is not None:
                writer.release()
                writer = None
            if output_path is not None:
                output_path.unlink(missing_ok=True)
            logger.exception("Passenger Safety video processing failed for %s", video_id)
        finally:
            if capture is not None:
                capture.release()
            if writer is not None:
                writer.release()
            for detector in (life_detector, fire_detector):
                close = getattr(detector, "close", None)
                if callable(close):
                    close()
