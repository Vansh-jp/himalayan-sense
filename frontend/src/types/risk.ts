export type RiskLevel = 'green' | 'yellow' | 'orange' | 'red';

export type TerrainBaseLayer = 'street' | 'topo' | 'satellite';

export interface BatchRiskJobResponse {
  task_id: string;
  status: string;
  execution_mode: 'celery' | 'background' | string;
  message: string;
}

export interface BatchRiskJobStatus {
  task_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | string;
  result?: Record<string, unknown> | null;
  error?: string | null;
}
