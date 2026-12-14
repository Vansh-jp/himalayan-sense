# HimalayaSense Machine Learning & AHP Hybrid Engine

## 1. Two-Stage Hybrid Blending Architecture

Risk evaluation blends slow-changing geophysical susceptibility with fast-changing meteorological triggers:

$$\text{Risk} = 0.60 \times \text{ML\_Prob} + 0.40 \times \text{AHP\_Score}$$

- **Stage 1 — AHP (`app/ml/ahp.py`)**: Computes static terrain susceptibility (`ahp_score` in `[0.0, 1.0]`) from **Slope**, **Elevation**, **Soil Type**, and **Land Cover** using Saaty's pairwise comparison matrix (`CR < 0.10`).
- **Stage 2 — ML Ensemble (`app/ml/predict.py`)**: Soft-voting ensemble combining **Random Forest** and **XGBoost** trained on dynamic meteorological & trigger features (`rainfall_last_3h`, `rainfall_last_24h`, `rainfall_last_72h`, `forecast_rainfall_24h`, `max_hourly_rainfall`, `soil_moisture`, `humidity`, `temperature_c`, `wind_speed`, `historical_incident_count`, `active_verified_reports`).
- **Risk Service (`app/services/risk_service.py`)**: Applies the `0.60 * ML_Prob + 0.40 * AHP_Score` blend, enforces domain safety overrides (verified landslides/floods or >70mm forecast), persists assessment breakdown, and broadcasts updates over WebSockets.

## 2. Training, Artifacts & MLOps

- **Artifacts Directory**: `backend/app/ml/models/` (`rf_model.joblib`, `xgb_model.joblib`, `risk_model.joblib`, `model_metrics.json`)
- **Feature Engineering**: `backend/app/ml/feature_engineering.py`
- **Drift Detection & Retraining**: `backend/app/ml/mlops.py` compares live zone features against training baseline statistics (z-shift & PSI estimate), logs runs in `ml_model_runs`, and supports automated RF + XGBoost retraining with hot cache reload.
