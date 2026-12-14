"""Feature engineering for Stage-2 dynamic ML meteorological triggers."""

from typing import Any, Dict, List
import numpy as np
import pandas as pd

FEATURE_COLUMNS: List[str] = [
    "rainfall_last_3h",
    "rainfall_last_24h",
    "rainfall_last_72h",
    "forecast_rainfall_24h",
    "max_hourly_rainfall",
    "soil_moisture",
    "humidity",
    "temperature_c",
    "wind_speed",
    "historical_incident_count",
    "active_verified_reports",
]


def _build_feature_row(data: Dict[str, Any]) -> Dict[str, float | int]:
    return {
        "rainfall_last_3h": float(data.get("rainfall_last_3h", 0.0)),
        "rainfall_last_24h": float(data.get("rainfall_last_24h", 0.0)),
        "rainfall_last_72h": float(data.get("rainfall_last_72h", 0.0)),
        "forecast_rainfall_24h": float(data.get("forecast_rainfall_24h", 0.0)),
        "max_hourly_rainfall": float(data.get("max_hourly_rainfall", 0.0)),
        "soil_moisture": float(data.get("soil_moisture", 0.25)),
        "humidity": float(data.get("humidity", 70.0)),
        "temperature_c": float(data.get("temperature_c", 22.0)),
        "wind_speed": float(data.get("wind_speed", 8.0)),
        "historical_incident_count": int(data.get("historical_incident_count", 0)),
        "active_verified_reports": int(data.get("active_verified_reports", 0)),
    }


def extract_features_vector(data: Dict[str, Any]) -> pd.DataFrame:
    """Prepare a single sample DataFrame aligned with dynamic ML ensemble features."""
    return pd.DataFrame([_build_feature_row(data)], columns=FEATURE_COLUMNS)


def extract_features_batch(records: List[Dict[str, Any]]) -> pd.DataFrame:
    """Prepare a multi-row DataFrame aligned with dynamic ML ensemble features."""
    if not records:
        return pd.DataFrame(columns=FEATURE_COLUMNS)
    rows = [_build_feature_row(rec) for rec in records]
    return pd.DataFrame(rows, columns=FEATURE_COLUMNS)


def compute_feature_baseline(df: pd.DataFrame) -> Dict[str, Dict[str, float]]:
    """Compute reference distribution stats per feature for MLOps drift detection."""
    baseline: Dict[str, Dict[str, float]] = {}
    for col in FEATURE_COLUMNS:
        if col not in df.columns or df[col].empty:
            continue
        series = df[col].astype(float)
        std_val = float(series.std(ddof=0))
        baseline[col] = {
            "mean": round(float(series.mean()), 4),
            "std": round(std_val if std_val > 1e-6 else 1.0, 4),
            "p10": round(float(np.percentile(series, 10)), 4),
            "p50": round(float(np.percentile(series, 50)), 4),
            "p90": round(float(np.percentile(series, 90)), 4),
        }
    return baseline
