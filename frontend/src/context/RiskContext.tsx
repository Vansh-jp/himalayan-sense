import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { RiskMapFeature } from '../types/api';
import { zoneService } from '../services/zone.service';
import { useRiskWebSocket } from '../hooks/useRiskWebSocket';

interface RiskContextType {
  features: RiskMapFeature[];
  loading: boolean;
  wsConnected: boolean;
  lastUpdate: string | null;
  selectedZone: RiskMapFeature | null;
  setSelectedZone: (zone: RiskMapFeature | null) => void;
  refreshRisk: () => Promise<void>;
}

const RiskContext = createContext<RiskContextType>({
  features: [],
  loading: false,
  wsConnected: false,
  lastUpdate: null,
  selectedZone: null,
  setSelectedZone: () => {},
  refreshRisk: async () => {},
});

export function RiskProvider({ children }: { children: ReactNode }) {
  const [features, setFeatures] = useState<RiskMapFeature[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedZone, setSelectedZone] = useState<RiskMapFeature | null>(null);

  const handleWsUpdate = useCallback((wsFeatures: RiskMapFeature[]) => {
    setFeatures(wsFeatures);
    setSelectedZone((prev) =>
      prev ? wsFeatures.find((z) => z.zone_id === prev.zone_id) || prev : null
    );
  }, []);

  const { connected: wsConnected, lastUpdate } = useRiskWebSocket(handleWsUpdate);

  const refreshRisk = useCallback(async () => {
    setLoading(true);
    try {
      const data = await zoneService.getRiskMap();
      setFeatures(data.features);
    } catch (e) {
      console.error('Error refreshing risk data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshRisk();
  }, [refreshRisk]);

  return (
    <RiskContext.Provider
      value={{
        features,
        loading,
        wsConnected,
        lastUpdate,
        selectedZone,
        setSelectedZone,
        refreshRisk,
      }}
    >
      {children}
    </RiskContext.Provider>
  );
}

export function useRisk() {
  return useContext(RiskContext);
}
