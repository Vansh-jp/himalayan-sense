"""Stage-2 Dynamic ML Ensemble Inference (Random Forest + XGBoost)."""

import logging
from pathlib import Path
from typing import Any, Dict, Optional
import joblib
from app.ml.feature_engineering import extract_features_vector

logger = logging.getLogger(__name__)

_MODEL_CACHE: Optional[Dict[str, Any]] = None


def reload_models() -> Optional[Dict[str, Any]]:
    """Clear the cached ensemble artifact and reload from disk."""
    global _MODEL_CACHE
    _MODEL_CACHE = None
    return load_trained_model()


def load_trained_model() -> Optional[Dict[str, Any]]:
    """Load Random Forest + XGBoost ensemble artifact from backend/app/ml/models/."""
    global _MODEL_CACHE
    if _MODEL_CACHE is not None:
        return _MODEL_CACHE

    possible_dirs = [
        Path("backend/app/ml/models"),
        Path("app/ml/models"),
        Path(__file__).parent / "models",
    ]

    for model_dir in possible_dirs:
        bundle_path = model_dir / "risk_model.joblib"
        if bundle_path.exists():
            try:
                loaded = joblib.load(bundle_path)
                # Also allow standalone rf_model / xgb_model files to hydrate bundle
                rf_path = model_dir / "rf_model.joblib"
                xgb_path = model_dir / "xgb_model.joblib"
                if "rf_model" not in loaded and rf_path.exists():
                    loaded["rf_model"] = joblib.load(rf_path)
                if "xgb_model" not in loaded and xgb_path.exists():
                    loaded["xgb_model"] = joblib.load(xgb_path)
                _MODEL_CACHE = loaded
                logger.info(f"Loaded ML ensemble from {bundle_path}")
                return _MODEL_CACHE
            except Exception as exc:
                logger.warning(f"Error loading ML ensemble from {bundle_path}: {exc}")

    return None


def predict_risk(features_dict: Dict[str, Any]) -> Dict[str, Any]:
    """Predict dynamic landslide trigger probability using RF + XGBoost ensemble.

    Fails gracefully to a deterministic meteorological heuristic if artifacts are unavailable
    or inference raises an exception.
    """
    artifact = load_trained_model()
    features_df = extract_features_vector(features_dict)

    if artifact and ("rf_model" in artifact or "xgb_model" in artifact or "model" in artifact):
        weights = artifact.get("ensemble_weights", {"rf": 0.45, "xgb": 0.55})
        w_rf = float(weights.get("rf", 0.45))
        w_xgb = float(weights.get("xgb", 0.55))

        rf_model = artifact.get("rf_model")
        xgb_model = artifact.get("xgb_model") or artifact.get("model")

        rf_prob: Optional[float] = None
        xgb_prob: Optional[float] = None

        try:
            if rf_model is not None:
                rf_prob = float(rf_model.predict_proba(features_df)[0][1])
            if xgb_model is not None:
                xgb_prob = float(xgb_model.predict_proba(features_df)[0][1])

            if rf_prob is not None and xgb_prob is not None:
                weight_sum = (w_rf + w_xgb) or 1.0
                ensemble_prob = (w_rf * rf_prob + w_xgb * xgb_prob) / weight_sum
            elif xgb_prob is not None:
                ensemble_prob = xgb_prob
            elif rf_prob is not None:
                ensemble_prob = rf_prob
            else:
                raise ValueError("No valid estimators in loaded artifact")

            ensemble_prob = max(0.0, min(1.0, float(ensemble_prob)))
            is_high_risk = bool(ensemble_prob >= 0.45)

            return {
                "available": True,
                "model_name": artifact.get("model_name", "RF+XGBoost Ensemble"),
                "model_version": artifact.get("model_version", "ensemble_rf_xgb_v1"),
                "risk_probability": round(ensemble_prob, 4),
                "rf_probability": round(rf_prob, 4) if rf_prob is not None else None,
                "xgb_probability": round(xgb_prob, 4) if xgb_prob is not None else None,
                "ensemble_weights": {"rf": w_rf, "xgb": w_xgb},
                "is_high_risk": is_high_risk,
                "metrics": artifact.get("ensemble_metrics", artifact.get("metrics", {})),
            }
        except Exception as exc:
            logger.warning(f"ML ensemble prediction failed, falling back to heuristic: {exc}")

    # Graceful heuristic fallback if model artifacts are missing or corrupted
    rain_24h = float(features_dict.get("rainfall_last_24h", 0.0))
    forecast = float(features_dict.get("forecast_rainfall_24h", 0.0))
    soil_moisture = float(features_dict.get("soil_moisture", 0.25))
    reports = int(features_dict.get("active_verified_reports", 0))

    fallback_score = min(
        1.0,
        rain_24h * 0.006 + forecast * 0.005 + max(0.0, soil_moisture - 0.20) * 0.7 + reports * 0.18,
    )
    return {
        "available": False,
        "model_name": "heuristic_fallback",
        "model_version": "fallback_v1",
        "risk_probability": round(fallback_score, 4),
        "rf_probability": None,
        "xgb_probability": None,
        "ensemble_weights": {"rf": 0.0, "xgb": 0.0},
        "is_high_risk": bool(fallback_score >= 0.45),
        "metrics": {},
    }
