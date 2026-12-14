export interface ModelMetrics {
  model: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number;
  confusion_matrix: number[][];
}

export interface FeatureDriftItem {
  feature: string;
  baseline_mean: number;
  baseline_std: number;
  live_mean: number;
  z_shift: number;
  psi_estimate: number;
  drifted: boolean;
}

export interface DriftCheckResponse {
  checked_at: string;
  sample_size: number;
  drift_detected: boolean;
  overall_drift_score: number;
  threshold: number;
  drifted_features: string[];
  features: FeatureDriftItem[];
  recommendation: string;
}

export interface RetrainResponse {
  status: string;
  execution_mode: string;
  task_id?: string | null;
  model_version?: string | null;
  rf_metrics?: ModelMetrics | null;
  xgb_metrics?: ModelMetrics | null;
  ensemble_metrics?: ModelMetrics | null;
  trained_at?: string | null;
}

export interface MLModelRun {
  id: string;
  run_type: string;
  model_version: string;
  drift_detected: boolean;
  drift_score: number;
  rf_recall?: number | null;
  xgb_recall?: number | null;
  ensemble_f1?: number | null;
  ensemble_roc_auc?: number | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface MLOpsStatusResponse {
  model_loaded: boolean;
  model_version: string;
  trained_at?: string | null;
  ensemble_weights: { rf: number; xgb: number; [key: string]: number };
  rf_metrics: Partial<ModelMetrics>;
  xgb_metrics: Partial<ModelMetrics>;
  ensemble_metrics: Partial<ModelMetrics>;
  feature_names: string[];
  recent_runs: MLModelRun[];
}
