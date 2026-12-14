from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class RiskAssessmentBase(BaseModel):
    zone_id: UUID
    risk_type: str = Field("combined", pattern="^(landslide|flood|road_block|combined)$")
    risk_score: float = Field(..., ge=0.0, le=100.0)
    risk_level: str = Field(..., pattern="^(green|yellow|orange|red)$")
    ahp_score: float = Field(0.0, ge=0.0, le=1.0)
    ml_probability: float = Field(0.0, ge=0.0, le=1.0)
    rf_probability: Optional[float] = Field(None, ge=0.0, le=1.0)
    xgb_probability: Optional[float] = Field(None, ge=0.0, le=1.0)
    model_version: str = "hybrid_ahp_ml_v1"
    explanation: Dict[str, Any]


class RiskAssessmentCreate(RiskAssessmentBase):
    pass


class RiskAssessmentOut(RiskAssessmentBase):
    id: UUID
    assessed_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RiskMapFeature(BaseModel):
    zone_id: UUID
    name: str
    district: str
    latitude: float
    longitude: float
    risk_level: str  # green, yellow, orange, red
    risk_color: str  # hex color code
    risk_score: float
    ahp_score: float = 0.0
    ml_probability: float = 0.0
    rf_probability: Optional[float] = None
    xgb_probability: Optional[float] = None
    primary_risk_type: str
    rainfall_last_24h_mm: float
    forecast_rainfall_24h_mm: float
    soil_moisture: float = 0.25
    slope_deg: float = 22.0
    elevation_m: float = 750.0
    soil_type: str = "loamy"
    land_cover: str = "mixed_forest"
    active_incidents: int
    last_updated: datetime
    explanation_summary: str
    boundary_geojson: Dict[str, Any]


class RiskMapResponse(BaseModel):
    count: int
    timestamp: datetime
    features: List[RiskMapFeature]


class RiskRecalculateResponse(BaseModel):
    status: str
    zones_evaluated: int
    assessments_created: int
    alerts_generated: int
    timestamp: datetime


class BatchRiskJobResponse(BaseModel):
    task_id: str
    status: str
    execution_mode: str  # celery | background
    message: str


class BatchRiskJobStatus(BaseModel):
    task_id: str
    status: str  # pending | running | completed | failed
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
