"""Celery worker tasks and resilient local-fallback dispatcher."""

from datetime import datetime, timezone
import logging
from typing import Any, Dict, Optional
import uuid
from fastapi import BackgroundTasks
from app.core.config import settings
from app.core.database import SessionLocal
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)

# In-memory job tracker used when Redis/Celery broker is disabled or unreachable in dev/tests
_LOCAL_TASK_STORE: Dict[str, Dict[str, Any]] = {}


def _execute_batch_risk_sync() -> Dict[str, Any]:
    from app.services.risk_service import recalculate_all_zones_risk

    db = SessionLocal()
    try:
        res = recalculate_all_zones_risk(db)
        return {
            "status": res["status"],
            "zones_evaluated": res["zones_evaluated"],
            "assessments_created": res["assessments_created"],
            "alerts_generated": res["alerts_generated"],
            "timestamp": res["timestamp"].isoformat(),
        }
    finally:
        db.close()


def _execute_weather_ingest_sync() -> Dict[str, Any]:
    from app.services.weather_service import ingest_weather_for_all_zones

    db = SessionLocal()
    try:
        return ingest_weather_for_all_zones(db)
    finally:
        db.close()


def _execute_retrain_sync() -> Dict[str, Any]:
    from app.ml.mlops import run_automated_retrain

    db = SessionLocal()
    try:
        res = run_automated_retrain(db)
        if isinstance(res.get("trained_at"), datetime):
            res["trained_at"] = res["trained_at"].isoformat()
        return res
    finally:
        db.close()


def _execute_drift_check_sync() -> Dict[str, Any]:
    from app.ml.mlops import detect_feature_drift

    db = SessionLocal()
    try:
        res = detect_feature_drift(db)
        if isinstance(res.get("checked_at"), datetime):
            res["checked_at"] = res["checked_at"].isoformat()
        return res
    finally:
        db.close()


if celery_app is not None:

    @celery_app.task(name="himalayasense.batch_risk_evaluation")
    def batch_risk_evaluation_task() -> Dict[str, Any]:
        return _execute_batch_risk_sync()

    @celery_app.task(name="himalayasense.weather_ingestion")
    def weather_ingestion_task() -> Dict[str, Any]:
        return _execute_weather_ingest_sync()

    @celery_app.task(name="himalayasense.ml_retrain")
    def ml_retrain_task() -> Dict[str, Any]:
        return _execute_retrain_sync()

    @celery_app.task(name="himalayasense.drift_detection")
    def drift_detection_task() -> Dict[str, Any]:
        return _execute_drift_check_sync()


def _run_local_job(task_id: str, fn) -> None:
    _LOCAL_TASK_STORE[task_id] = {"task_id": task_id, "status": "running", "result": None, "error": None}
    try:
        result = fn()
        _LOCAL_TASK_STORE[task_id] = {
            "task_id": task_id,
            "status": "completed",
            "result": result,
            "error": None,
        }
    except Exception as exc:
        logger.error(f"Local background task {task_id} failed: {exc}")
        _LOCAL_TASK_STORE[task_id] = {
            "task_id": task_id,
            "status": "failed",
            "result": None,
            "error": str(exc),
        }


def dispatch_batch_risk_job(background_tasks: BackgroundTasks) -> Dict[str, str]:
    """Dispatch heavy ML batch evaluation via Celery/Redis when enabled, else FastAPI BackgroundTasks."""
    if settings.CELERY_ENABLED and celery_app is not None:
        try:
            async_res = batch_risk_evaluation_task.delay()
            return {
                "task_id": str(async_res.id),
                "status": "pending",
                "execution_mode": "celery",
                "message": "Batch AHP+ML evaluation queued on Celery/Redis worker.",
            }
        except Exception as exc:
            logger.warning(f"Celery broker unavailable ({exc}), falling back to BackgroundTasks.")

    task_id = f"bg-{uuid.uuid4().hex[:12]}"
    _LOCAL_TASK_STORE[task_id] = {"task_id": task_id, "status": "pending", "result": None, "error": None}
    background_tasks.add_task(_run_local_job, task_id, _execute_batch_risk_sync)
    return {
        "task_id": task_id,
        "status": "pending",
        "execution_mode": "background",
        "message": "Batch AHP+ML evaluation queued in FastAPI background worker.",
    }


def dispatch_retrain_job(background_tasks: BackgroundTasks) -> Dict[str, str]:
    """Dispatch RF + XGBoost retraining asynchronously via Celery or BackgroundTasks."""
    if settings.CELERY_ENABLED and celery_app is not None:
        try:
            async_res = ml_retrain_task.delay()
            return {
                "task_id": str(async_res.id),
                "status": "queued",
                "execution_mode": "celery",
            }
        except Exception as exc:
            logger.warning(f"Celery broker unavailable ({exc}), falling back to BackgroundTasks.")

    task_id = f"retrain-{uuid.uuid4().hex[:12]}"
    _LOCAL_TASK_STORE[task_id] = {"task_id": task_id, "status": "pending", "result": None, "error": None}
    background_tasks.add_task(_run_local_job, task_id, _execute_retrain_sync)
    return {
        "task_id": task_id,
        "status": "queued",
        "execution_mode": "background",
    }


def get_task_status(task_id: str) -> Optional[Dict[str, Any]]:
    """Retrieve status/result for either a local background task or a Celery AsyncResult."""
    if task_id in _LOCAL_TASK_STORE:
        return _LOCAL_TASK_STORE[task_id]

    if celery_app is not None and settings.CELERY_ENABLED:
        try:
            res = celery_app.AsyncResult(task_id)
            state_map = {
                "PENDING": "pending",
                "STARTED": "running",
                "RETRY": "running",
                "SUCCESS": "completed",
                "FAILURE": "failed",
            }
            mapped = state_map.get(res.state, res.state.lower())
            return {
                "task_id": task_id,
                "status": mapped,
                "result": res.result if res.successful() else None,
                "error": str(res.result) if res.failed() else None,
            }
        except Exception as exc:
            logger.debug(f"Celery status lookup error for {task_id}: {exc}")

    return None
