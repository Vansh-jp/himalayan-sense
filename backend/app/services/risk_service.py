"""Two-Stage Hybrid Risk Service: Stage-1 AHP (0.40) + Stage-2 RF/XGBoost ML Ensemble (0.60)."""

from datetime import datetime, timezone
import logging
from typing import Any, Dict, List
from sqlalchemy.orm import Session
from app.crud.crud_incident import get_incidents
from app.crud.crud_risk import create_risk_assessment, get_latest_risk_for_zone
from app.crud.crud_weather import get_latest_reading_for_zone, get_recent_readings_for_zone
from app.crud.crud_zone import get_zones
from app.ml.ahp import compute_ahp_susceptibility
from app.ml.predict import predict_risk
from app.models.risk import RiskAssessment
from app.models.zone import Zone
from app.schemas.risk import RiskAssessmentCreate, RiskMapFeature
from app.services.alert_service import create_risk_alert_if_needed
from app.services.ws_manager import ws_manager

logger = logging.getLogger(__name__)

ML_WEIGHT = 0.60
AHP_WEIGHT = 0.40

COLOR_MAP = {
    "green": "#22c55e",
    "yellow": "#eab308",
    "orange": "#f97316",
    "red": "#ef4444",
}


def extract_zone_ml_features(db: Session, zone: Zone) -> Dict[str, Any]:
    """Gather fast-changing meteorological triggers and active reports for a zone."""
    latest_weather = get_latest_reading_for_zone(db, zone.id)
    recent_readings = get_recent_readings_for_zone(db, zone.id, hours=24)
    recent_readings_72h = get_recent_readings_for_zone(db, zone.id, hours=72)
    recent_readings_3h = get_recent_readings_for_zone(db, zone.id, hours=3)

    rainfall_24h = sum(r.precipitation_mm for r in recent_readings) if recent_readings else 0.0
    rainfall_72h = sum(r.precipitation_mm for r in recent_readings_72h) if recent_readings_72h else rainfall_24h
    rainfall_3h = sum(r.precipitation_mm for r in recent_readings_3h) if recent_readings_3h else 0.0
    forecast_24h = (
        float(latest_weather.forecast_precipitation_24h_mm)
        if latest_weather and latest_weather.forecast_precipitation_24h_mm
        else 0.0
    )
    max_hourly_rain = max([r.precipitation_mm for r in recent_readings], default=0.0)
    soil_moisture = (
        float(latest_weather.soil_moisture)
        if latest_weather and latest_weather.soil_moisture is not None
        else min(0.55, 0.20 + rainfall_72h * 0.002)
    )
    humidity = float(latest_weather.humidity) if latest_weather and latest_weather.humidity is not None else 70.0
    temperature_c = (
        float(latest_weather.temperature_c) if latest_weather and latest_weather.temperature_c is not None else 22.0
    )
    wind_speed = float(latest_weather.wind_speed) if latest_weather and latest_weather.wind_speed is not None else 8.0

    active_incidents = get_incidents(db, zone_id=zone.id, limit=200)
    verified_reports = [i for i in active_incidents if i.status in ["verified", "in_progress"]]

    return {
        "rainfall_last_3h": rainfall_3h,
        "rainfall_last_24h": rainfall_24h,
        "rainfall_last_72h": rainfall_72h,
        "forecast_rainfall_24h": forecast_24h,
        "max_hourly_rainfall": max_hourly_rain,
        "soil_moisture": soil_moisture,
        "humidity": humidity,
        "temperature_c": temperature_c,
        "wind_speed": wind_speed,
        "historical_incident_count": zone.historical_incident_count,
        "active_verified_reports": len(verified_reports),
        "_verified_reports": verified_reports,
        "_active_incidents": active_incidents,
    }


def _score_to_level(score: float) -> str:
    if score < 25.0:
        return "green"
    if score < 50.0:
        return "yellow"
    if score < 75.0:
        return "orange"
    return "red"


def calculate_zone_risk(db: Session, zone: Zone, broadcast: bool = False) -> RiskAssessment:
    """Calculate Two-Stage Hybrid Risk (0.60 * ML_Prob + 0.40 * AHP_Score) for a zone."""
    features = extract_zone_ml_features(db, zone)
    verified_reports = features.pop("_verified_reports")
    features.pop("_active_incidents")

    rainfall_24h = float(features["rainfall_last_24h"])
    forecast_24h = float(features["forecast_rainfall_24h"])
    soil_moisture = float(features["soil_moisture"])

    verified_landslides = [i for i in verified_reports if i.category == "landslide"]
    verified_floods = [i for i in verified_reports if i.category == "flood"]

    # Stage 1: Static Geophysical Susceptibility via AHP (Slope, Elevation, Soil, Land Cover)
    ahp_result = compute_ahp_susceptibility(
        slope_deg=getattr(zone, "slope_deg", 22.0),
        elevation_m=getattr(zone, "elevation_m", 750.0),
        soil_type=getattr(zone, "soil_type", "loamy"),
        land_cover=getattr(zone, "land_cover", "mixed_forest"),
        terrain_baseline=zone.terrain_susceptibility_score,
    )
    ahp_score = float(ahp_result["ahp_score"])

    # Stage 2: Dynamic Meteorological ML Ensemble (Random Forest + XGBoost)
    ml_result = predict_risk(features)
    ml_prob = float(ml_result.get("risk_probability", 0.0))

    # Hybrid Blending: Risk = 0.60 * ML_Prob + 0.40 * AHP_Score
    blended_prob = (ML_WEIGHT * ml_prob) + (AHP_WEIGHT * ahp_score)
    base_score = min(100.0, max(0.0, blended_prob * 100.0))

    override_reasons: List[str] = []
    final_score = base_score

    # Terrain stability mitigation when static AHP is low during moderate rain
    if (rainfall_24h >= 35.0 or forecast_24h >= 35.0) and ahp_score < 0.35:
        final_score *= 0.85
        override_reasons.append("Terrain mitigation applied (low AHP susceptibility & stable geology)")

    risk_level = _score_to_level(final_score)

    # Strict domain safety overrides (never compromised)
    if len(verified_landslides) >= 2:
        if risk_level in ["green", "yellow"]:
            risk_level = "orange"
            final_score = max(final_score, 55.0)
        override_reasons.append(
            f"{len(verified_landslides)} verified active landslides in zone (Minimum Orange applied)"
        )

    if len(verified_floods) >= 3:
        if risk_level in ["green", "yellow"]:
            risk_level = "orange"
            final_score = max(final_score, 55.0)
        override_reasons.append(
            f"{len(verified_floods)} verified active flash-floods in zone (Minimum Orange applied)"
        )

    if forecast_24h > 70.0:
        risk_level = "red"
        final_score = max(final_score, 82.0)
        override_reasons.append(
            f"Dangerous 24h precipitation forecast ({forecast_24h:.1f} mm > 70 mm) (Minimum Red applied)"
        )

    if ml_result.get("is_high_risk") and risk_level == "green":
        risk_level = "yellow"
        final_score = max(final_score, 35.0)
        override_reasons.append(
            f"ML Ensemble ({ml_result.get('model_name')}) flagged elevated trigger probability ({ml_prob:.2f})"
        )

    primary_risk_type = "landslide"
    if len(verified_floods) > len(verified_landslides):
        primary_risk_type = "flood"
    elif any(i.category == "road_block" for i in verified_reports):
        primary_risk_type = "road_block"

    explanation = {
        "formula": "Risk = 0.60 * ML_Prob + 0.40 * AHP_Score",
        "weights": {"ml": ML_WEIGHT, "ahp": AHP_WEIGHT},
        "ahp": ahp_result,
        "ml_inference": ml_result,
        "components": {
            "ahp_score": round(ahp_score, 4),
            "ml_probability": round(ml_prob, 4),
            "rf_probability": ml_result.get("rf_probability"),
            "xgb_probability": ml_result.get("xgb_probability"),
            "blended_probability": round(blended_prob, 4),
            "rainfall_24h_mm": round(rainfall_24h, 2),
            "forecast_rainfall_24h_mm": round(forecast_24h, 2),
            "soil_moisture": round(soil_moisture, 4),
            "verified_citizen_reports_count": len(verified_reports),
            "base_score": round(base_score, 2),
            "final_score": round(final_score, 2),
        },
        "override_reasons": override_reasons,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
    }

    assessment_in = RiskAssessmentCreate(
        zone_id=zone.id,
        risk_type=primary_risk_type,
        risk_score=round(final_score, 2),
        risk_level=risk_level,
        ahp_score=round(ahp_score, 4),
        ml_probability=round(ml_prob, 4),
        rf_probability=ml_result.get("rf_probability"),
        xgb_probability=ml_result.get("xgb_probability"),
        model_version=ml_result.get("model_version", "hybrid_ahp_ml_v1"),
        explanation=explanation,
    )
    assessment = create_risk_assessment(db, assessment_in)
    create_risk_alert_if_needed(db, zone, assessment)

    if broadcast:
        broadcast_risk_map_snapshot(db, event_type="zone_risk_update")

    return assessment


def build_risk_map_features(db: Session, limit: int = 100) -> List[RiskMapFeature]:
    """Build normalized RiskMapFeature list for REST and WebSocket risk map feeds."""
    zones = get_zones(db, limit=limit)
    features: List[RiskMapFeature] = []

    for zone in zones:
        risk = get_latest_risk_for_zone(db, zone.id)
        if not risk:
            risk = calculate_zone_risk(db, zone, broadcast=False)

        recent_readings = get_recent_readings_for_zone(db, zone.id, hours=24)
        rain_24h = sum(r.precipitation_mm for r in recent_readings) if recent_readings else 0.0
        latest_weather = get_latest_reading_for_zone(db, zone.id)
        forecast_24h = (
            float(latest_weather.forecast_precipitation_24h_mm)
            if latest_weather and latest_weather.forecast_precipitation_24h_mm
            else 0.0
        )
        soil_moisture = (
            float(latest_weather.soil_moisture)
            if latest_weather and latest_weather.soil_moisture is not None
            else 0.25
        )

        active_incidents = get_incidents(db, zone_id=zone.id, limit=200)
        active_count = len([i for i in active_incidents if i.status in ["submitted", "verified", "in_progress"]])

        explanation_dict = risk.explanation if isinstance(risk.explanation, dict) else {}
        reasons = explanation_dict.get("override_reasons", [])
        summary_note = (
            "; ".join(reasons)
            if reasons
            else f"Hybrid Score {risk.risk_score:.1f}/100 (ML {risk.ml_probability:.2f} | AHP {risk.ahp_score:.2f})"
        )

        features.append(
            RiskMapFeature(
                zone_id=zone.id,
                name=zone.name,
                district=zone.district,
                latitude=zone.latitude,
                longitude=zone.longitude,
                risk_level=risk.risk_level,
                risk_color=COLOR_MAP.get(risk.risk_level, "#22c55e"),
                risk_score=risk.risk_score,
                ahp_score=risk.ahp_score,
                ml_probability=risk.ml_probability,
                rf_probability=risk.rf_probability,
                xgb_probability=risk.xgb_probability,
                primary_risk_type=risk.risk_type,
                rainfall_last_24h_mm=round(rain_24h, 2),
                forecast_rainfall_24h_mm=round(forecast_24h, 2),
                soil_moisture=round(soil_moisture, 4),
                slope_deg=getattr(zone, "slope_deg", 22.0),
                elevation_m=getattr(zone, "elevation_m", 750.0),
                soil_type=getattr(zone, "soil_type", "loamy"),
                land_cover=getattr(zone, "land_cover", "mixed_forest"),
                active_incidents=active_count,
                last_updated=risk.assessed_at,
                explanation_summary=summary_note,
                boundary_geojson=zone.boundary_geojson,
            )
        )

    return features


def broadcast_risk_map_snapshot(db: Session, event_type: str = "risk_map_update") -> None:
    """Push current risk map snapshot to all connected WebSocket clients."""
    if ws_manager.active_count == 0:
        return
    try:
        features = build_risk_map_features(db)
        payload = {
            "event": event_type,
            "count": len(features),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "features": [f.model_dump(mode="json") for f in features],
        }
        ws_manager.broadcast_sync(payload)
    except Exception as exc:
        logger.warning(f"Failed to broadcast risk snapshot over WebSocket: {exc}")


def recalculate_all_zones_risk(db: Session) -> Dict[str, Any]:
    zones = get_zones(db, limit=200)
    created = 0
    for zone in zones:
        try:
            calculate_zone_risk(db, zone, broadcast=False)
            created += 1
        except Exception as e:
            logger.error(f"Error evaluating risk for zone {zone.name}: {e}")

    broadcast_risk_map_snapshot(db, event_type="risk_map_update")

    return {
        "status": "success",
        "zones_evaluated": len(zones),
        "assessments_created": created,
        "alerts_generated": created,
        "timestamp": datetime.now(timezone.utc),
    }
