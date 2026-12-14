import { useCallback, useEffect, useState } from 'react';
import { mlopsService } from '../services/mlops.service';
import type { DriftCheckResponse, MLOpsStatusResponse, RetrainResponse } from '../types/mlops';

export function useMLOps() {
  const [status, setStatus] = useState<MLOpsStatusResponse | null>(null);
  const [driftReport, setDriftReport] = useState<DriftCheckResponse | null>(null);
  const [retrainResult, setRetrainResult] = useState<RetrainResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingDrift, setCheckingDrift] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await mlopsService.getStatus();
      setStatus(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load MLOps status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const runDriftCheck = useCallback(async () => {
    setCheckingDrift(true);
    setError(null);
    try {
      const report = await mlopsService.runDriftCheck();
      setDriftReport(report);
      await fetchStatus();
      return report;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Drift check failed');
      return null;
    } finally {
      setCheckingDrift(false);
    }
  }, [fetchStatus]);

  const triggerRetrain = useCallback(async () => {
    setRetraining(true);
    setError(null);
    try {
      const res = await mlopsService.triggerRetrain(false);
      setRetrainResult(res);
      await fetchStatus();
      return res;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Model retraining failed');
      return null;
    } finally {
      setRetraining(false);
    }
  }, [fetchStatus]);

  return {
    status,
    driftReport,
    retrainResult,
    loading,
    checkingDrift,
    retraining,
    error,
    fetchStatus,
    runDriftCheck,
    triggerRetrain,
  };
}
