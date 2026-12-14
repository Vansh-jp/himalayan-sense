import { useState, useEffect, useCallback } from 'react';
import type { Incident } from '../types/incident';
import { incidentService, type IncidentFilterParams } from '../services/incident.service';

export function useIncidents(initialFilters?: IncidentFilterParams) {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [filters, setFilters] = useState<IncidentFilterParams>(initialFilters || {});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await incidentService.getIncidents(filters);
      setIncidents(data);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to fetch incidents';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  return { incidents, filters, setFilters, loading, error, refetch: fetchIncidents };
}
