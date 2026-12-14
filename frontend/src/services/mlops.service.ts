import { api } from './api';
import type { DriftCheckResponse, MLOpsStatusResponse, RetrainResponse } from '../types/mlops';

export const mlopsService = {
  async getStatus(): Promise<MLOpsStatusResponse> {
    const res = await api.get<MLOpsStatusResponse>('/mlops/status');
    return res.data;
  },

  async runDriftCheck(zThreshold = 2.0): Promise<DriftCheckResponse> {
    const res = await api.post<DriftCheckResponse>(`/mlops/drift-check?z_threshold=${zThreshold}`);
    return res.data;
  },

  async triggerRetrain(asyncMode = false): Promise<RetrainResponse> {
    const res = await api.post<RetrainResponse>(`/mlops/retrain?async_mode=${asyncMode}`);
    return res.data;
  },
};
