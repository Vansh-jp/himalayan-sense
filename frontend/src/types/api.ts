export interface ApiError {
  detail: string | { msg: string; loc: string[] }[];
}

export interface RiskMapFeature {
  zone_id: string;
  name: string;
  district: string;
  latitude: number;
  longitude: number;
  risk_level: 'green' | 'yellow' | 'orange' | 'red';
  risk_color: string;
  risk_score: number;
  ahp_score: number;
  ml_probability: number;
  rf_probability?: number | null;
  xgb_probability?: number | null;
  primary_risk_type: string;
  rainfall_last_24h_mm: number;
  forecast_rainfall_24h_mm: number;
  soil_moisture: number;
  slope_deg: number;
  elevation_m: number;
  soil_type: string;
  land_cover: string;
  active_incidents: number;
  last_updated: string;
  explanation_summary: string;
  boundary_geojson: {
    type: 'Feature';
    geometry: {
      type: 'Polygon' | 'MultiPolygon';
      coordinates: number[][][] | number[][][][];
    };
    properties?: Record<string, unknown>;
  };
}

export interface RiskMapWebSocketMessage {
  event: 'risk_map_snapshot' | 'risk_map_update' | 'zone_risk_update' | 'pong';
  count?: number;
  timestamp: string;
  features?: RiskMapFeature[];
}

export interface RiskMapResponse {
  count: number;
  timestamp: string;
  features: RiskMapFeature[];
}
