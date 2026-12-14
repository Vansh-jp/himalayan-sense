from datetime import datetime
from typing import Any, Dict, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class ZoneBase(BaseModel):
    name: str = Field(..., max_length=150)
    district: str = Field("Dehradun", max_length=100)
    state: str = Field("Uttarakhand", max_length=100)
    zone_type: str = Field("ward", pattern="^(ward|route|village)$")
    latitude: float
    longitude: float
    boundary_geojson: Dict[str, Any]
    terrain_susceptibility_score: float = Field(0.5, ge=0.0, le=1.0)
    historical_incident_count: int = Field(0, ge=0)
    slope_deg: float = Field(22.0, ge=0.0, le=90.0)
    elevation_m: float = Field(750.0, ge=0.0, le=9000.0)
    soil_type: str = Field("loamy", max_length=60)
    land_cover: str = Field("mixed_forest", max_length=60)
    distance_to_river_m: float = Field(600.0, ge=0.0)
    road_density: float = Field(2.5, ge=0.0)


class ZoneCreate(ZoneBase):
    pass


class ZoneUpdate(BaseModel):
    name: Optional[str] = None
    zone_type: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    boundary_geojson: Optional[Dict[str, Any]] = None
    terrain_susceptibility_score: Optional[float] = None
    historical_incident_count: Optional[int] = None
    slope_deg: Optional[float] = Field(None, ge=0.0, le=90.0)
    elevation_m: Optional[float] = Field(None, ge=0.0, le=9000.0)
    soil_type: Optional[str] = None
    land_cover: Optional[str] = None
    distance_to_river_m: Optional[float] = Field(None, ge=0.0)
    road_density: Optional[float] = Field(None, ge=0.0)


class ZoneOut(ZoneBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ZoneRiskSummary(BaseModel):
    id: UUID
    name: str
    district: str
    latitude: float
    longitude: float
    current_risk_level: str  # green | yellow | orange | red
    risk_color: str
    risk_score: float
    ahp_score: float = 0.0
    ml_probability: float = 0.0
    rf_probability: Optional[float] = None
    xgb_probability: Optional[float] = None
    primary_risk_type: str
    recent_rainfall_24h_mm: float
    forecast_rainfall_24h_mm: float
    soil_moisture: Optional[float] = None
    slope_deg: float = 22.0
    elevation_m: float = 750.0
    soil_type: str = "loamy"
    land_cover: str = "mixed_forest"
    active_incident_count: int
    last_updated: datetime
    boundary_geojson: Dict[str, Any]
