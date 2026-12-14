import { useState, useEffect, useCallback } from 'react';
import type { Zone } from '../types/zone';
import type { RiskMapFeature } from '../types/api';
import { zoneService } from '../services/zone.service';
import { useRiskWebSocket } from './useRiskWebSocket';

export function useZones() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [riskMap, setRiskMap] = useState<RiskMapFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleWsFeatures = useCallback((wsFeatures: RiskMapFeature[]) => {
    setRiskMap(wsFeatures);
    setLoading(false);
  }, []);

  const {
    connected: wsConnected,
    lastUpdate: wsLastUpdate,
    requestRefresh: requestWsRefresh,
  } = useRiskWebSocket(handleWsFeatures);

  const fetchZonesAndMap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [zonesData, mapData] = await Promise.all([
        zoneService.getZones(),
        zoneService.getRiskMap(),
      ]);
      setZones(zonesData);
      setRiskMap(mapData.features);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to fetch zones data';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchZonesAndMap();
  }, [fetchZonesAndMap]);

  return {
    zones,
    riskMap,
    loading,
    error,
    wsConnected,
    wsLastUpdate,
    requestWsRefresh,
    refetch: fetchZonesAndMap,
  };
}
