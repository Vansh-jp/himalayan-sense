from datetime import datetime, timezone
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.crud.crud_weather import create_weather_reading
from app.ml.ahp import compute_ahp_susceptibility, compute_ahp_weights
from app.ml.predict import predict_risk
from app.schemas.weather import WeatherReadingCreate
from app.services.risk_service import calculate_zone_risk


def test_ahp_weights_and_consistency():
    weights, cr = compute_ahp_weights()
    assert abs(sum(weights.values()) - 1.0) < 0.01
    assert cr < 0.10


def test_ahp_susceptibility_ordering():
    high_risk_terrain = compute_ahp_susceptibility(
        slope_deg=44.0,
        elevation_m=1750.0,
        soil_type="loose_colluvial",
        land_cover="barren_scar",
    )
    low_risk_terrain = compute_ahp_susceptibility(
        slope_deg=5.0,
        elevation_m=350.0,
        soil_type="hard_rock",
        land_cover="dense_forest",
    )
    assert high_risk_terrain["is_consistent"] is True
    assert high_risk_terrain["ahp_score"] > low_risk_terrain["ahp_score"] + 0.4


def test_ml_ensemble_prediction_and_graceful_fallback():
    features = {
        "rainfall_last_3h": 18.0,
        "rainfall_last_24h": 65.0,
        "rainfall_last_72h": 120.0,
        "forecast_rainfall_24h": 50.0,
        "max_hourly_rainfall": 22.0,
        "soil_moisture": 0.48,
        "humidity": 92.0,
        "temperature_c": 19.0,
        "wind_speed": 14.0,
        "historical_incident_count": 5,
        "active_verified_reports": 2,
    }
    res = predict_risk(features)
    assert res["available"] is True
    assert res["rf_probability"] is not None
    assert res["xgb_probability"] is not None
    assert 0.0 <= res["risk_probability"] <= 1.0

    # Verify graceful fallback when model artifact is missing
    with patch("app.ml.predict.load_trained_model", return_value=None):
        fallback = predict_risk(features)
        assert fallback["available"] is False
        assert fallback["model_name"] == "heuristic_fallback"
        assert 0.0 <= fallback["risk_probability"] <= 1.0


def test_two_stage_hybrid_blending_formula(db, sample_zone):
    assessment = calculate_zone_risk(db, sample_zone)
    assert assessment.explanation["formula"] == "Risk = 0.60 * ML_Prob + 0.40 * AHP_Score"
    expected_blend = 0.60 * assessment.ml_probability + 0.40 * assessment.ahp_score
    assert abs(assessment.explanation["components"]["blended_probability"] - expected_blend) < 0.01


def test_risk_websocket_streaming(client: TestClient, sample_zone):
    with client.websocket_connect("/api/v1/risk/ws") as websocket:
        snapshot = websocket.receive_json()
        assert snapshot["event"] == "risk_map_snapshot"
        assert snapshot["count"] >= 1
        feat = snapshot["features"][0]
        assert "ahp_score" in feat
        assert "ml_probability" in feat

        websocket.send_text("ping")
        pong = websocket.receive_json()
        assert pong["event"] == "pong"

        websocket.send_text("refresh")
        refreshed = websocket.receive_json()
        assert refreshed["event"] == "risk_map_snapshot"


def test_async_batch_evaluation_endpoint(client: TestClient, sample_zone):
    resp = client.post("/api/v1/risk/batch-evaluate")
    assert resp.status_code == 202
    data = resp.json()
    assert "task_id" in data
    assert data["execution_mode"] in ["background", "celery"]

    status_resp = client.get(f"/api/v1/risk/tasks/{data['task_id']}")
    assert status_resp.status_code == 200
    assert status_resp.json()["task_id"] == data["task_id"]


def test_mlops_status_drift_and_retrain(
    client: TestClient,
    admin_token_headers,
    citizen_token_headers,
    db,
    sample_zone,
):
    # Citizen forbidden
    forbidden = client.get("/api/v1/mlops/status", headers=citizen_token_headers)
    assert forbidden.status_code == 403

    # Admin status
    status_resp = client.get("/api/v1/mlops/status", headers=admin_token_headers)
    assert status_resp.status_code == 200
    status_data = status_resp.json()
    assert status_data["model_loaded"] is True
    assert "rf_metrics" in status_data
    assert "xgb_metrics" in status_data

    # Inject extreme rainfall/soil moisture to verify drift detection
    create_weather_reading(
        db,
        WeatherReadingCreate(
            zone_id=sample_zone.id,
            timestamp=datetime.now(timezone.utc),
            precipitation_mm=180.0,
            soil_moisture=0.59,
            forecast_precipitation_24h_mm=220.0,
            source="test-drift",
        ),
    )

    drift_resp = client.post("/api/v1/mlops/drift-check", headers=admin_token_headers)
    assert drift_resp.status_code == 200
    drift_data = drift_resp.json()
    assert drift_data["drift_detected"] is True
    assert len(drift_data["drifted_features"]) >= 1

    # Retrain ensemble
    retrain_resp = client.post("/api/v1/mlops/retrain", headers=admin_token_headers)
    assert retrain_resp.status_code == 200
    retrain_data = retrain_resp.json()
    assert retrain_data["status"] == "completed"
    assert retrain_data["ensemble_metrics"]["roc_auc"] > 0.5
