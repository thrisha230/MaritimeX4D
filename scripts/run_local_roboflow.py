"""Localhost-only Roboflow RF-DETR inference service for Passenger Safety."""
from __future__ import annotations

import asyncio
import base64
import os
import shutil
import sys
import threading
from functools import lru_cache
from pathlib import Path

if sys.platform == "win32":
    try:
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    except Exception:
        pass

import cv2
import numpy as np
import uvicorn
from fastapi import FastAPI, HTTPException, Request

# inference-models defaults to /tmp/cache, which resolves to C:\tmp on
# Windows and may not be writable. Configure a project-local cache before the
# package imports its configuration constants.
PROJECT_ROOT = Path(__file__).resolve().parents[1]
INFERENCE_CACHE = PROJECT_ROOT / ".inference-cache"
INFERENCE_CACHE.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("INFERENCE_HOME", str(INFERENCE_CACHE))
from inference_models import AutoModel


def load_backend_environment() -> None:
    """Load missing local settings without logging or overwriting secrets."""
    env_path = PROJECT_ROOT / "backend" / ".env"
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_backend_environment()
LIFE_JACKET_MODEL_ID = os.environ.get("LIFE_JACKET_MODEL_ID", "").strip()
FIRE_SMOKE_MODEL_ID = os.environ.get("FIRE_SMOKE_MODEL_ID", "").strip()
ROBOFLOW_API_KEY = os.environ.get("ROBOFLOW_API_KEY", "").strip()
ROBOFLOW_FIRE_SMOKE_API_KEY = os.environ.get("ROBOFLOW_FIRE_SMOKE_API_KEY", "").strip()
MODEL_API_KEYS = {
    LIFE_JACKET_MODEL_ID: ROBOFLOW_API_KEY,
    FIRE_SMOKE_MODEL_ID: ROBOFLOW_FIRE_SMOKE_API_KEY or ROBOFLOW_API_KEY,
}
MODEL_API_KEYS.pop("", None)

app = FastAPI(title="MaritimeX Local Roboflow Inference", docs_url=None, redoc_url=None)


@lru_cache(maxsize=2)
def get_model(model_id: str):
    api_key = MODEL_API_KEYS.get(model_id, "")
    if model_id not in MODEL_API_KEYS:
        raise RuntimeError(f"Model is not configured: {model_id}")
    if not api_key:
        raise RuntimeError(f"Roboflow API key is not configured for model: {model_id}")
    if os.name == "nt":
        # Standard Windows sessions cannot create symlinks unless Developer
        # Mode/elevation is enabled. Roboflow's cache uses symlinks only for
        # deduplication, so fall back to a regular file copy on WinError 1314.
        from inference_models.models.auto_loaders import core as loader_core
        from inference_models.errors import CorruptedModelPackageError

        original_handler = loader_core.handle_symlink_creation

        def copy_when_symlinks_are_unavailable(*args, **kwargs):
            try:
                return original_handler(*args, **kwargs)
            except OSError as exc:
                if getattr(exc, "winerror", None) != 1314:
                    raise
                target_path = kwargs.get("target_path", args[0] if args else None)
                link_name = kwargs.get("link_name", args[1] if len(args) > 1 else None)
                if not target_path or not link_name:
                    raise
                os.makedirs(os.path.dirname(os.path.abspath(link_name)), exist_ok=True)
                shutil.copy2(target_path, link_name)

        loader_core.handle_symlink_creation = copy_when_symlinks_are_unavailable
        original_identity_materializer = loader_core._materialize_package_artifact_identities

        def validate_windows_copies(package_dir, declarations):
            try:
                return original_identity_materializer(package_dir, declarations)
            except CorruptedModelPackageError:
                # Preserve integrity checks while allowing exact regular-file
                # copies in place of privileged Windows symlinks.
                identities = []
                for declaration in declarations:
                    package_path = os.path.join(package_dir, declaration["file_handle"])
                    if not os.path.isfile(package_path):
                        raise
                    md5_hash = declaration.get("md5_hash")
                    if md5_hash and loader_core._md5_file(package_path) != md5_hash:
                        raise
                    identities.append({
                        **declaration,
                        "sha256_hash": None if md5_hash else loader_core._sha256_file(package_path),
                    })
                return identities

        loader_core._materialize_package_artifact_identities = validate_windows_copies
    return AutoModel.from_pretrained(model_id, api_key=api_key, backend="torch")


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "configured_models": sorted(MODEL_API_KEYS),
        "loaded_model_count": get_model.cache_info().currsize,
    }


_INFERENCE_LOCK = threading.Lock()
_MODEL_LOAD_LOCKS = {model_id: threading.Lock() for model_id in MODEL_API_KEYS}


def _load_model_once(model_id: str):
    """Coalesce slow first loads so retries do not load the same model twice."""
    lock = _MODEL_LOAD_LOCKS[model_id]
    with lock:
        return get_model(model_id)


def _predict_sync(model, frame: np.ndarray, confidence: int) -> list[dict]:
    with _INFERENCE_LOCK:
        prediction = model(frame)[0]
    detections = prediction.to_supervision()
    class_names = model.class_names
    rows = []
    for index, (xyxy, score, class_id) in enumerate(
        zip(detections.xyxy, detections.confidence, detections.class_id)
    ):
        if float(score) < confidence / 100.0:
            continue
        x1, y1, x2, y2 = (float(value) for value in xyxy)
        rows.append({
            "x": (x1 + x2) / 2,
            "y": (y1 + y2) / 2,
            "width": x2 - x1,
            "height": y2 - y1,
            "confidence": float(score),
            "class": (
                str(class_names[int(class_id)])
                if class_id is not None and 0 <= int(class_id) < len(class_names)
                else "unknown"
            ),
        })
    return rows


async def infer_model(requested_model: str, request: Request, confidence: int) -> dict:
    if requested_model not in MODEL_API_KEYS:
        raise HTTPException(status_code=404, detail="Model is not configured on this local server")
    try:
        encoded = (await request.body()).strip()
        image_bytes = base64.b64decode(encoded, validate=True)
        frame = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Invalid encoded image")
        # Loading RF-DETR weights can be slow on the first request. Keep that
        # work off the event loop so health checks and other routes stay alive.
        model = await asyncio.to_thread(_load_model_once, requested_model)
        rows = await asyncio.to_thread(_predict_sync, model, frame, confidence)
        return {"predictions": rows, "model_id": requested_model, "inference_mode": "local"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Local model inference failed: {exc}") from exc


@app.post("/{project}/{version}")
async def infer_versioned(project: str, version: int, request: Request, confidence: int = 35) -> dict:
    return await infer_model(f"{project}/{version}", request, confidence)


@app.post("/{model_id}")
async def infer_trained_model(model_id: str, request: Request, confidence: int = 35) -> dict:
    return await infer_model(model_id, request, confidence)


if __name__ == "__main__":
    if sys.platform == "win32":
        try:
            asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
        except Exception:
            pass
    while True:
        try:
            uvicorn.run(app, host="127.0.0.1", port=9001, loop="asyncio", log_level="info")
            break
        except (OSError, Exception) as exc:
            import time
            time.sleep(1)
