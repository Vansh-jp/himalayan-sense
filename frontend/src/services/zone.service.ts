import { api } from './api';
import type { Zone } from '../types/zone';
import type { RiskMapResponse } from '../types/api';
import type { BatchRiskJobResponse, BatchRiskJobStatus } from '../types/risk';

export const zoneService = {
  async getZones(): Promise<Zone[]> {
    const res = await api.get<Zone[]>('/zones');
    return res.data;
  },

  async getZone(id: string): Promise<Zone> {
    const res = await api.get<Zone>(`/zones/${id}`);
    return res.data;
  },

  async getRiskMap(): Promise<RiskMapResponse> {
    const res = await api.get<RiskMapResponse>('/risk/map');
    return res.data;
  },

  async recalculateRisk(): Promise<{ status: string; zones_evaluated: number; alerts_generated: number }> {
    const res = await api.post('/risk/recalculate');
    return res.data;
  },

  async triggerBatchEvaluation(): Promise<BatchRiskJobResponse> {
    const res = await api.post<BatchRiskJobResponse>('/risk/batch-evaluate');
    return res.data;
  },

  async getBatchTaskStatus(taskId: string): Promise<BatchRiskJobStatus> {
    const res = await api.get<BatchRiskJobStatus>(`/risk/tasks/${taskId}`);
    return res.data;
  },
};
