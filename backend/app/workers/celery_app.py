"""Celery application configuration for asynchronous ML batch predictions & ingestion."""

from app.core.config import settings

try:
    from celery import Celery

    celery_app = Celery(
        "himalayasense",
        broker=settings.CELERY_BROKER_URL,
        backend=settings.CELERY_RESULT_BACKEND,
        include=["app.workers.tasks"],
    )
    celery_app.conf.update(
        task_serializer="json",
        accept_content=["json"],
        result_serializer="json",
        timezone="UTC",
        enable_utc=True,
        task_track_started=True,
        broker_connection_retry_on_startup=False,
    )
except ImportError:  # pragma: no cover - optional fallback when celery not installed
    celery_app = None
