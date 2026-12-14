from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict


class FeatureDriftItem(BaseModel):
    feature: str
    baseline_mean: float
    baseline_std: float
    live_mean: float
    z_shift: float
    psi_estimate: float
    drifted: bool


class DriftCheckResponse(BaseModel):
    checked_at: datetime
    sample_size: int
    drift_detected: bool
    overall_drift_score: float
    threshold: float
    drifted_features: List[str]
    features: List[FeatureDriftItem]
    recommendation: str


class RetrainResponse(BaseModel):
    status: str
    execution_mode: str
    task_id: Optional[str] = None
    model_version: Optional[str] = None
    rf_metrics: Optional[Dict[str, Any]] = None
    xgb_metrics: Optional[Dict[str, Any]] = None
    ensemble_metrics: Optional[Dict[str, Any]] = None
    trained_at: Optional[datetime] = None


class MLModelRunOut(BaseModel):
    id: UUID
    run_type: str
    model_version: str
    drift_detected: bool
    drift_score: float
    rf_recall: Optional[float] = None
    xgb_recall: Optional[float] = None
    ensemble_f1: Optional[float] = None
    ensemble_roc_auc: Optional[float] = None
    details: Dict[str, Any]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MLOpsStatusResponse(BaseModel):
    model_loaded: bool
    model_version: str
    trained_at: Optional[str] = None
    ensemble_weights: Dict[str, float]
    rf_metrics: Dict[str, Any]
    xgb_metrics: Dict[str, Any]
    ensemble_metrics: Dict[str, Any]
    feature_names: List[str]
    recent_runs: List[MLModelRunOut]
