"""Train and evaluate the Stage-2 Random Forest + XGBoost dynamic trigger ensemble."""

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from typing import Any, Dict, Optional
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from xgboost import XGBClassifier

from app.ml.feature_engineering import FEATURE_COLUMNS, compute_feature_baseline

MODELS_DIR_CANDIDATES = [
    Path("backend/app/ml/models"),
    Path(__file__).parent / "models",
]


def _resolve_models_dir() -> Path:
    for candidate in MODELS_DIR_CANDIDATES:
        if candidate.parent.exists():
            return candidate
    return Path(__file__).parent / "models"


def generate_synthetic_dataset(n_samples: int = 1600, seed: int = 42) -> pd.DataFrame:
    """Generate time-ordered synthetic meteorological and soil-moisture records for Uttarakhand."""
    rng = np.random.default_rng(seed)
    start_date = datetime(2025, 5, 1, tzinfo=timezone.utc)
    dates = [start_date + timedelta(hours=i * 6) for i in range(n_samples)]

    # Monsoon seasonality factor (June to September)
    monsoon_factor = np.array([1.85 if d.month in [6, 7, 8, 9] else 0.35 for d in dates])

    rainfall_last_3h = np.maximum(0.0, rng.exponential(scale=4.0 * monsoon_factor, size=n_samples))
    rainfall_last_24h = np.maximum(0.0, rainfall_last_3h * 2.4 + rng.exponential(scale=12.0 * monsoon_factor, size=n_samples))
    rainfall_last_72h = np.maximum(0.0, rainfall_last_24h * 1.7 + rng.exponential(scale=16.0 * monsoon_factor, size=n_samples))
    forecast_rainfall_24h = np.maximum(0.0, rainfall_last_24h * 0.65 + rng.exponential(scale=10.0 * monsoon_factor, size=n_samples))
    max_hourly_rainfall = rainfall_last_3h * 0.6 + rng.uniform(0.0, 14.0, size=n_samples)

    # Soil moisture tracks antecedent 72h rain + monsoon saturation (0.08 to 0.58 m3/m3)
    soil_moisture = np.clip(
        0.14 + 0.0022 * rainfall_last_72h + 0.08 * (monsoon_factor > 1.0) + rng.normal(0.0, 0.04, size=n_samples),
        0.05,
        0.60,
    )
    humidity = np.clip(55.0 + 0.35 * rainfall_last_24h + 15.0 * (monsoon_factor > 1.0) + rng.normal(0.0, 6.0, size=n_samples), 25.0, 100.0)
    temperature_c = np.clip(23.0 - 0.04 * rainfall_last_24h + rng.normal(0.0, 3.5, size=n_samples), 4.0, 38.0)
    wind_speed = np.clip(6.0 + 0.12 * max_hourly_rainfall + rng.exponential(3.0, size=n_samples), 1.0, 55.0)
    historical_incident_count = rng.poisson(lam=2.5, size=n_samples)
    active_verified_reports = rng.poisson(lam=0.4, size=n_samples)

    # Dynamic meteorological trigger formulation
    risk_score_raw = (
        0.026 * rainfall_last_24h
        + 0.018 * forecast_rainfall_24h
        + 0.032 * max_hourly_rainfall
        + 4.5 * np.maximum(0.0, soil_moisture - 0.30)
        + 0.015 * np.maximum(0.0, humidity - 75.0)
        + 0.22 * active_verified_reports
        + 0.06 * np.minimum(6, historical_incident_count)
        - 2.45
    )
    prob = 1.0 / (1.0 + np.exp(-risk_score_raw))
    prob = np.clip(prob + rng.normal(0.0, 0.08, size=n_samples), 0.0, 1.0)
    labels = (prob >= 0.45).astype(int)

    return pd.DataFrame({
        "timestamp": [d.isoformat() for d in dates],
        "rainfall_last_3h": np.round(rainfall_last_3h, 2),
        "rainfall_last_24h": np.round(rainfall_last_24h, 2),
        "rainfall_last_72h": np.round(rainfall_last_72h, 2),
        "forecast_rainfall_24h": np.round(forecast_rainfall_24h, 2),
        "max_hourly_rainfall": np.round(max_hourly_rainfall, 2),
        "soil_moisture": np.round(soil_moisture, 4),
        "humidity": np.round(humidity, 1),
        "temperature_c": np.round(temperature_c, 1),
        "wind_speed": np.round(wind_speed, 1),
        "historical_incident_count": historical_incident_count,
        "active_verified_reports": active_verified_reports,
        "high_risk_event_within_24h": labels,
    })


def _compute_metrics(name: str, y_true: pd.Series, preds: np.ndarray, probs: np.ndarray) -> Dict[str, Any]:
    return {
        "model": name,
        "accuracy": round(float(accuracy_score(y_true, preds)), 4),
        "precision": round(float(precision_score(y_true, preds, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, preds, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, preds, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, probs)), 4) if len(np.unique(y_true)) > 1 else 0.5,
        "confusion_matrix": confusion_matrix(y_true, preds).tolist(),
    }


def train_and_evaluate_models(
    extra_df: Optional[pd.DataFrame] = None,
    seed: int = 42,
) -> Dict[str, Any]:
    """Train RandomForest + XGBoost soft-voting ensemble and save artifacts to backend/app/ml/models/."""
    df = generate_synthetic_dataset(n_samples=2000, seed=seed)
    if extra_df is not None and not extra_df.empty:
        aligned_extra = extra_df.copy()
        for col in FEATURE_COLUMNS:
            if col not in aligned_extra.columns:
                aligned_extra[col] = 0.0
        if "high_risk_event_within_24h" in aligned_extra.columns:
            df = pd.concat([df, aligned_extra[FEATURE_COLUMNS + ["high_risk_event_within_24h"]]], ignore_index=True)

    # Save sample dataset if path is writable
    sample_path = Path("data/sample/synthetic_landslide_data.csv")
    try:
        sample_path.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(sample_path, index=False)
    except Exception:
        pass

    # Time-ordered split: 80% train, 20% test
    split_idx = int(len(df) * 0.8)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]

    X_train = train_df[FEATURE_COLUMNS]
    y_train = train_df["high_risk_event_within_24h"]
    X_test = test_df[FEATURE_COLUMNS]
    y_test = test_df["high_risk_event_within_24h"]

    # 1. Random Forest Classifier
    rf_model = RandomForestClassifier(
        n_estimators=160,
        max_depth=8,
        min_samples_split=4,
        class_weight="balanced",
        random_state=seed,
    )
    rf_model.fit(X_train, y_train)
    rf_probs = rf_model.predict_proba(X_test)[:, 1]
    rf_preds = (rf_probs >= 0.45).astype(int)
    rf_metrics = _compute_metrics("RandomForest", y_test, rf_preds, rf_probs)

    # 2. XGBoost Classifier
    pos_count = max(1, int(sum(y_train)))
    neg_count = max(1, len(y_train) - pos_count)
    scale_pos = neg_count / float(pos_count)

    xgb_model = XGBClassifier(
        n_estimators=140,
        max_depth=5,
        learning_rate=0.08,
        scale_pos_weight=scale_pos,
        eval_metric="logloss",
        random_state=seed,
    )
    xgb_model.fit(X_train, y_train)
    xgb_probs = xgb_model.predict_proba(X_test)[:, 1]
    xgb_preds = (xgb_probs >= 0.45).astype(int)
    xgb_metrics = _compute_metrics("XGBoost", y_test, xgb_preds, xgb_probs)

    # 3. Soft-voting Ensemble (recall-informed weighting)
    total_recall = rf_metrics["recall"] + xgb_metrics["recall"]
    if total_recall > 0:
        w_rf = round(rf_metrics["recall"] / total_recall, 4)
        w_xgb = round(1.0 - w_rf, 4)
    else:
        w_rf, w_xgb = 0.5, 0.5

    ensemble_probs = w_rf * rf_probs + w_xgb * xgb_probs
    ensemble_preds = (ensemble_probs >= 0.45).astype(int)
    ensemble_metrics = _compute_metrics("RF+XGBoost Ensemble", y_test, ensemble_preds, ensemble_probs)

    trained_at = datetime.now(timezone.utc).isoformat()
    model_version = f"ensemble_rf_xgb_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"
    feature_baseline = compute_feature_baseline(X_train)
    ensemble_weights = {"rf": w_rf, "xgb": w_xgb}

    save_dir = _resolve_models_dir()
    save_dir.mkdir(parents=True, exist_ok=True)

    # Save individual models and unified ensemble artifact
    joblib.dump(rf_model, save_dir / "rf_model.joblib")
    joblib.dump(xgb_model, save_dir / "xgb_model.joblib")

    artifact = {
        "rf_model": rf_model,
        "xgb_model": xgb_model,
        "model": xgb_model,  # legacy compatibility key
        "model_name": "RF+XGBoost Ensemble",
        "model_version": model_version,
        "ensemble_weights": ensemble_weights,
        "feature_names": FEATURE_COLUMNS,
        "feature_baseline": feature_baseline,
        "metrics": ensemble_metrics,
        "rf_metrics": rf_metrics,
        "xgb_metrics": xgb_metrics,
        "ensemble_metrics": ensemble_metrics,
        "trained_at": trained_at,
    }
    joblib.dump(artifact, save_dir / "risk_model.joblib")

    meta_file = save_dir / "model_metrics.json"
    with open(meta_file, "w", encoding="utf-8") as f:
        json.dump(
            {
                "model_version": model_version,
                "trained_at": trained_at,
                "ensemble_weights": ensemble_weights,
                "best_model": ensemble_metrics,
                "ensemble_metrics": ensemble_metrics,
                "rf_metrics": rf_metrics,
                "xgb_metrics": xgb_metrics,
                "feature_names": FEATURE_COLUMNS,
                "feature_baseline": feature_baseline,
            },
            f,
            indent=2,
        )

    return artifact


if __name__ == "__main__":
    res = train_and_evaluate_models()
    print(f"[HimalayaSense ML] Trained {res['model_version']}")
    print("RF Metrics:", res["rf_metrics"])
    print("XGB Metrics:", res["xgb_metrics"])
    print("Ensemble Metrics:", res["ensemble_metrics"])
