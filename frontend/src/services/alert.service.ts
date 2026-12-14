import { api } from './api';
import type { Alert, AlertSubscribePayload } from '../types/alert';

export const alertService = {
  async getAlerts(params?: { zone_id?: string; risk_level?: string; channel?: string }): Promise<Alert[]> {
    const res = await api.get<Alert[]>('/alerts', { params });
    return res.data;
  },

  async getMyAlerts(): Promise<Alert[]> {
    const res = await api.get<Alert[]>('/alerts/my');
    return res.data;
  },

  async getAlert(id: string): Promise<Alert> {
    const res = await api.get<Alert>(`/alerts/${id}`);
    return res.data;
  },

  async subscribe(payload: AlertSubscribePayload): Promise<{ status: string; message: string }> {
    const res = await api.post('/alerts/subscribe', payload);
    return res.data;
  },
};
