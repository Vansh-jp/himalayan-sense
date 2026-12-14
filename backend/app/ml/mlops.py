"""MLOps Integration: Feature Drift Detection & Automated RF/XGBoost Retraining Pipeline."""

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import numpy as np
import pandas as pd
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.crud.crud_zone import get_zones
from app.ml.feature_engineering import FEATURE_COLUMNS, compute_feature_baseline
from app.ml.predict import load_trained_model, reload_models
from app.ml.train_model import train_and_evaluate_models
from app.models.ml_run import MLModelRun
from app.services.risk_service import extract_zone_ml_features


def _load_metrics_json() -> Dict[str, Any]:
    for candidate in [
        Path("backend/app/ml/models/model_metrics.json"),
        Path("app/ml/models/model_metrics.json"),
        Path(__file__).parent / "models" / "model_metrics.json",
    ]:
        if candidate.exists():
            try:
                return json.loads(candidate.read_text(encoding="utf-8"))
            except Exception:
                pass
    return {}


def get_mlops_status(db: Session) -> Dict[str, Any]:
    """Return active RF + XGBoost ensemble metadata, metrics, and recent MLOps runs."""
    artifact = load_trained_model() or {}
    meta = _load_metrics_json()

    recent_runs = (
        db.query(MLModelRun)
        .order_by(desc(MLModelRun.created_at))
        .limit(10)
        .all()
    )

    return {
        "model_loaded": bool(artifact),
        "model_version": artifact.get("model_version") or meta.get("model_version", "uninitialized"),
        "trained_at": artifact.get("trained_at") or meta.get("trained_at"),
        "ensemble_weights": artifact.get("ensemble_weights") or meta.get("ensemble_weights", {"rf": 0.45, "xgb": 0.55}),
        "rf_metrics": artifact.get("rf_metrics") or meta.get("rf_metrics", {}),
        "xgb_metrics": artifact.get("xgb_metrics") or meta.get("xgb_metrics", {}),
        "ensemble_metrics": artifact.get("ensemble_metrics") or meta.get("ensemble_metrics", {}),
        "feature_names": artifact.get("feature_names") or meta.get("feature_names", FEATURE_COLUMNS),
        "recent_runs": recent_runs,
    }


def detect_feature_drift(db: Session, z_threshold: float = 2.0) -> Dict[str, Any]:
    """Compare live meteorological/trigger feature distribution against training baseline."""
    artifact = load_trained_model() or {}
    meta = _load_metrics_json()
    baseline: Dict[str, Dict[str, float]] = (
        artifact.get("feature_baseline") or meta.get("feature_baseline") or {}
    )
    model_version = artifact.get("model_version") or meta.get("model_version", "unknown")

    zones = get_zones(db, limit=200)
    live_rows: List[Dict[str, Any]] = []
    for zone in zones:
        feat = extract_zone_ml_features(db, zone)
        feat.pop("_verified_reports", None)
        feat.pop("_active_incidents", None)
        live_rows.append(feat)

    live_df = pd.DataFrame(live_rows, columns=FEATURE_COLUMNS) if live_rows else pd.DataFrame(columns=FEATURE_COLUMNS)

    feature_items: List[Dict[str, Any]] = []
    drifted_features: List[str] = []
    z_shifts: List[float] = []

    for col in FEATURE_COLUMNS:
        ref = baseline.get(col, {"mean": 0.0, "std": 1.0})
        base_mean = float(ref.get("mean", 0.0))
        base_std = max(1e-4, float(ref.get("std", 1.0)))

        if not live_df.empty and col in live_df.columns:
            live_mean = float(live_df[col].astype(float).mean())
        else:
            live_mean = base_mean

        z_shift = abs(live_mean - base_mean) / base_std
        # Lightweight Gaussian-approximated PSI proxy for single-batch monitoring
        psi_est = round(min(2.0, 0.5 * (z_shift ** 2) * 0.25), 4)
        is_drifted = z_shift >= z_threshold

        if is_drifted:
            drifted_features.append(col)
        z_shifts.append(z_shift)

        feature_items.append(
            {
                "feature": col,
                "baseline_mean": round(base_mean, 4),
                "baseline_std": round(base_std, 4),
                "live_mean": round(live_mean, 4),
                "z_shift": round(float(z_shift), 4),
                "psi_estimate": psi_est,
                "drifted": is_drifted,
            }
        )

    overall_drift_score = round(float(np.mean(z_shifts)) if z_shifts else 0.0, 4)
    drift_detected = len(drifted_features) > 0 or overall_drift_score >= z_threshold

    recommendation = (
        f"Retraining recommended: drift detected in {', '.join(drifted_features)}."
        if drifted_features
        else "Feature distributions remain aligned with training baseline."
    )

    checked_at = datetime.now(timezone.utc)
    run_log = MLModelRun(
        run_type="drift_check",
        model_version=model_version,
        drift_detected=drift_detected,
        drift_score=overall_drift_score,
        details={
            "sample_size": len(live_rows),
            "drifted_features": drifted_features,
            "threshold": z_threshold,
        },
    )
    db.add(run_log)
    db.commit()

    return {
        "checked_at": checked_at,
        "sample_size": len(live_rows),
        "drift_detected": drift_detected,
        "overall_drift_score": overall_drift_score,
        "threshold": z_threshold,
        "drifted_features": drifted_features,
        "features": feature_items,
        "recommendation": recommendation,
    }


def run_automated_retrain(db: Session, seed: Optional[int] = None) -> Dict[str, Any]:
    """Retrain RandomForest + XGBoost ensemble, hot-reload cache, and record MLOps run."""
    zones = get_zones(db, limit=200)
    extra_rows: List[Dict[str, Any]] = []
    for zone in zones:
        feat = extract_zone_ml_features(db, zone)
        verified_reports = feat.pop("_verified_reports", [])
        feat.pop("_active_incidents", None)
        label = 1 if (len(verified_reports) >= 1 or feat["rainfall_last_24h"] >= 45.0 or feat["soil_moisture"] >= 0.42) else 0
        feat["high_risk_event_within_24h"] = label
        extra_rows.append(feat)

    extra_df = pd.DataFrame(extra_rows) if extra_rows else None
    used_seed = seed if seed is not None else int(datetime.now(timezone.utc).timestamp()) % 10000
    artifact = train_and_evaluate_models(extra_df=extra_df, seed=used_seed)
    reload_models()

    rf_metrics = artifact["rf_metrics"]
    xgb_metrics = artifact["xgb_metrics"]
    ensemble_metrics = artifact["ensemble_metrics"]

    run_log = MLModelRun(
        run_type="retrain",
        model_version=artifact["model_version"],
        drift_detected=False,
        drift_score=0.0,
        rf_recall=rf_metrics.get("recall"),
        xgb_recall=xgb_metrics.get("recall"),
        ensemble_f1=ensemble_metrics.get("f1"),
        ensemble_roc_auc=ensemble_metrics.get("roc_auc"),
        details={
            "ensemble_weights": artifact["ensemble_weights"],
            "live_samples_augmented": len(extra_rows),
            "rf_metrics": rf_metrics,
            "xgb_metrics": xgb_metrics,
            "ensemble_metrics": ensemble_metrics,
        },
    )
    db.add(run_log)
    db.commit()

    return {
        "status": "completed",
        "execution_mode": "sync",
        "model_version": artifact["model_version"],
        "rf_metrics": rf_metrics,
        "xgb_metrics": xgb_metrics,
        "ensemble_metrics": ensemble_metrics,
        "trained_at": datetime.now(timezone.utc),
    }
