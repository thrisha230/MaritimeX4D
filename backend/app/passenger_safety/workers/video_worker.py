from __future__ import annotations

import logging
import time

from sqlalchemy import select

from backend.app.passenger_safety.postgresql.models import SafetyVideo
from backend.app.passenger_safety.postgresql.session import get_session_factory
from backend.app.passenger_safety.services.video_processor import process_video_job


logger = logging.getLogger(__name__)


def run_worker(*, poll_seconds: float = 2.0, once: bool = False) -> None:
    """Poll the PostgreSQL-backed queue; unfinished PENDING jobs survive restarts."""
    factory = get_session_factory()
    while True:
        with factory() as db:
            video_id = db.scalar(
                select(SafetyVideo.id).where(SafetyVideo.status == "PENDING").order_by(SafetyVideo.created_at).limit(1)
            )
        if video_id:
            process_video_job(video_id, session_factory=factory)
        elif once:
            return
        else:
            time.sleep(poll_seconds)


if __name__ == "__main__":
    run_worker()
