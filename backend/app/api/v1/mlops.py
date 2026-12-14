"""Admin MLOps API endpoints for drift detection, model health, and automated retraining."""

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_admin
from app.ml.mlops import detect_feature_drift, get_mlops_status, run_automated_retrain
from app.models.user import User
from app.schemas.mlops import DriftCheckResponse, MLOpsStatusResponse, RetrainResponse
from app.workers.tasks import dispatch_retrain_job

router = APIRouter(prefix="/mlops", tags=["MLOps"])


@router.get("/status", response_model=MLOpsStatusResponse)
def read_mlops_status(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Return active RF + XGBoost ensemble metrics, weights, and recent MLOps runs."""
    return get_mlops_status(db)


@router.post("/drift-check", response_model=DriftCheckResponse)
def trigger_drift_check(
    z_threshold: float = Query(2.0, ge=0.5, le=10.0),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Evaluate feature distribution shift across active zones against training baseline."""
    return detect_feature_drift(db, z_threshold=z_threshold)


@router.post("/retrain", response_model=RetrainResponse)
def trigger_model_retraining(
    background_tasks: BackgroundTasks,
    async_mode: bool = Query(False),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Retrain Random Forest + XGBoost ensemble and hot-reload inference cache."""
    if async_mode:
        job = dispatch_retrain_job(background_tasks)
        return RetrainResponse(
            status=job["status"],
            execution_mode=job["execution_mode"],
            task_id=job["task_id"],
        )

    return run_automated_retrain(db)
