from datetime import datetime, timezone
import uuid
from sqlalchemy import Boolean, Column, DateTime, Float, JSON, String, Uuid
from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class MLModelRun(Base):
    """Audit trail for MLOps drift checks and automated RF/XGBoost retraining runs."""

    __tablename__ = "ml_model_runs"

    id = Column(Uuid, primary_key=True, default=uuid.uuid4, index=True)
    run_type = Column(String(30), nullable=False, index=True)  # drift_check | retrain
    model_version = Column(String(80), nullable=False)
    drift_detected = Column(Boolean, default=False, nullable=False)
    drift_score = Column(Float, default=0.0, nullable=False)
    rf_recall = Column(Float, nullable=True)
    xgb_recall = Column(Float, nullable=True)
    ensemble_f1 = Column(Float, nullable=True)
    ensemble_roc_auc = Column(Float, nullable=True)
    details = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
