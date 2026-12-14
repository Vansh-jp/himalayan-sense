import { useCallback, useEffect, useRef, useState } from 'react';
import type { RiskMapFeature, RiskMapWebSocketMessage } from '../types/api';

function resolveRiskWebSocketUrl(): string {
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
  try {
    const url = new URL(apiBase, window.location.origin);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const basePath = url.pathname.replace(/\/$/, '');
    return `${url.origin}${basePath}/risk/ws`;
  } catch {
    return 'ws://localhost:8000/api/v1/risk/ws';
  }
}

export function useRiskWebSocket(onFeaturesUpdate?: (features: RiskMapFeature[]) => void) {
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);
  const [liveFeatures, setLiveFeatures] = useState<RiskMapFeature[] | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const retriesRef = useRef(0);
  const callbackRef = useRef(onFeaturesUpdate);
  useEffect(() => {
    callbackRef.current = onFeaturesUpdate;
  }, [onFeaturesUpdate]);

  const requestRefresh = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send('refresh');
    }
  }, []);

  useEffect(() => {
    let active = true;

    const cleanupTimers = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (pingTimerRef.current !== null) {
        window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
    };

    const connect = () => {
      if (!active) return;
      const wsUrl = resolveRiskWebSocketUrl();

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!active) return;
          retriesRef.current = 0;
          setConnected(true);
          pingTimerRef.current = window.setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send('ping');
            }
          }, 25000);
        };

        ws.onmessage = (event) => {
          if (!active) return;
          try {
            const payload: RiskMapWebSocketMessage = JSON.parse(event.data);
            if (
              payload.features &&
              (payload.event === 'risk_map_snapshot' ||
                payload.event === 'risk_map_update' ||
                payload.event === 'zone_risk_update')
            ) {
              setLiveFeatures(payload.features);
              setLastUpdate(payload.timestamp);
              callbackRef.current?.(payload.features);
            }
          } catch (err) {
            console.error('Malformed WebSocket risk message:', err);
          }
        };

        ws.onclose = () => {
          if (!active) return;
          setConnected(false);
          cleanupTimers();
          const backoffMs = Math.min(15000, 1000 * Math.pow(2, retriesRef.current));
          retriesRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(connect, backoffMs);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setConnected(false);
      }
    };

    connect();

    return () => {
      active = false;
      cleanupTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  return { connected, lastUpdate, liveFeatures, requestRefresh };
}
