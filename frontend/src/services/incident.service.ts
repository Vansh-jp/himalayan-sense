import { api } from './api';
import type { Incident, IncidentStatus } from '../types/incident';

export interface IncidentFilterParams {
  status?: string;
  category?: string;
  zone_id?: string;
  severity?: string;
  limit?: number;
}

export interface IncidentCreateInput {
  category: string;
  description: string;
  latitude: number;
  longitude: number;
  landmark?: string | null;
  severity: string;
  zone_id?: string | null;
  photo_url?: string | null;
}

export const incidentService = {
  async getIncidents(params?: IncidentFilterParams): Promise<Incident[]> {
    const res = await api.get<Incident[]>('/incidents', { params });
    return res.data;
  },

  async getIncident(id: string): Promise<Incident> {
    const res = await api.get<Incident>(`/incidents/${id}`);
    return res.data;
  },

  async createIncident(payload: IncidentCreateInput): Promise<Incident> {
    const res = await api.post<Incident>('/incidents', payload);
    return res.data;
  },

  async uploadPhoto(file: File): Promise<{ photo_url: string; filename: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post<{ photo_url: string; filename: string }>('/incidents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },

  async updateStatus(
    id: string,
    status: IncidentStatus,
    admin_note?: string
  ): Promise<Incident> {
    const res = await api.patch<Incident>(`/incidents/${id}/status`, {
      status,
      admin_note,
    });
    return res.data;
  },

  async getNearby(lat: number, lon: number, radiusKm: number = 10): Promise<Incident[]> {
    const res = await api.get<Incident[]>('/incidents/nearby', {
      params: { latitude: lat, longitude: lon, radius_km: radiusKm },
    });
    return res.data;
  },
};
