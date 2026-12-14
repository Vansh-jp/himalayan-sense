import type { RiskLevel } from '../utils/riskHelpers';

export interface ZoneGeometry {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][];
}

export interface Zone {
  id: string;
  name: string;
  district: string;
  state: string;
  zone_type: 'ward' | 'route' | 'village';
  latitude: number;
  longitude: number;
  boundary_geojson: {
    type: 'Feature';
    geometry: ZoneGeometry;
    properties?: Record<string, unknown>;
  };
  terrain_susceptibility_score: number;
  historical_incident_count: number;
  slope_deg?: number;
  elevation_m?: number;
  soil_type?: string;
  land_cover?: string;
  distance_to_river_m?: number;
  road_density?: number;
  current_risk?: {
    risk_score: number;
    ahp_score?: number;
    ml_probability?: number;
    rf_probability?: number | null;
    xgb_probability?: number | null;
    risk_level: RiskLevel;
    risk_type: string;
    model_version: string;
    explanation: {
      metrics: {
        rainfall_24h_mm: number;
        forecast_24h_mm: number;
        terrain_susceptibility: number;
        historical_incidents: number;
        active_verified_incidents: number;
      };
      primary_hazard: string;
      override_applied?: string | null;
    };
    assessed_at: string;
  };
}