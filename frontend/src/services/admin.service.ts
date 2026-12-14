import { api } from './api';

export interface AnalyticsOverviewData {
  total_incidents: number;
  pending_verification: number;
  active_incidents: number;
  resolved_incidents: number;
  rejected_incidents: number;
  avg_resolution_time_hours: number;
  total_zones: number;
  high_or_severe_risk_zones: number;
  total_alerts_24h: number;
}

export interface AnalyticsIncidentsData {
  by_category: { category: string; count: number }[];
  by_zone: { zone_name: string; count: number }[];
  by_status: Record<string, number>;
  timeline_7d: { date: string; count: number }[];
}

export interface AnalyticsRiskData {
  distribution: { level: string; count: number; color: string }[];
  zones: {
    zone_name: string;
    risk_level: string;
    risk_score: number;
    rainfall_24h_mm: number;
    active_incidents: number;
  }[];
  rainfall_vs_incidents: {
    zone_name: string;
    rainfall_24h_mm: number;
    incident_count: number;
  }[];
}

export const adminService = {
  async getOverview(): Promise<AnalyticsOverviewData> {
    const res = await api.get<AnalyticsOverviewData>('/admin/analytics/overview');
    return res.data;
  },

  async getIncidentsAnalytics(): Promise<AnalyticsIncidentsData> {
    const res = await api.get<AnalyticsIncidentsData>('/admin/analytics/incidents');
    return res.data;
  },

  async getRiskAnalytics(): Promise<AnalyticsRiskData> {
    const res = await api.get<AnalyticsRiskData>('/admin/analytics/risk');
    return res.data;
  },
};
