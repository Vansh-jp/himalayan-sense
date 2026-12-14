import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import type { RiskMapFeature } from '../types/api';

interface RiskHeatmapLayerProps {
  features: RiskMapFeature[];
  visible: boolean;
}

/**
 * Custom Leaflet Canvas Heatmap overlay rendering radial thermal plumes
 * weighted by hybrid AHP+ML risk score and live rainfall intensity.
 */
export default function RiskHeatmapLayer({ features, visible }: RiskHeatmapLayerProps) {
  const map = useMap();

  useEffect(() => {
    if (!visible || features.length === 0) return;

    const HeatmapOverlay = L.Layer.extend({
      onAdd(leafletMap: L.Map) {
        this._map = leafletMap;
        const canvas = L.DomUtil.create('canvas', 'leaflet-heatmap-layer') as HTMLCanvasElement;
        canvas.style.position = 'absolute';
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '350';
        this._canvas = canvas;

        const pane = leafletMap.getPanes().overlayPane;
        pane.appendChild(canvas);

        leafletMap.on('moveend zoomend resize', this._draw, this);
        this._draw();
      },

      onRemove(leafletMap: L.Map) {
        leafletMap.off('moveend zoomend resize', this._draw, this);
        if (this._canvas && this._canvas.parentNode) {
          this._canvas.parentNode.removeChild(this._canvas);
        }
      },

      _draw() {
        const leafletMap: L.Map = this._map;
        const canvas: HTMLCanvasElement = this._canvas;
        if (!leafletMap || !canvas) return;

        const size = leafletMap.getSize();
        const topLeft = leafletMap.containerPointToLayerPoint([0, 0]);
        L.DomUtil.setPosition(canvas, topLeft);
        canvas.width = size.x;
        canvas.height = size.y;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, size.x, size.y);

        const zoom = leafletMap.getZoom();
        const baseRadius = Math.max(40, Math.min(135, (zoom - 8) * 22));

        for (const zone of features) {
          const intensity = Math.max(0.15, Math.min(1.0, zone.risk_score / 100));
          const points: [number, number][] = [[zone.latitude, zone.longitude]];

          const ring = zone.boundary_geojson?.geometry?.coordinates?.[0];
          if (Array.isArray(ring)) {
            for (const coord of ring as [number, number][]) {
              if (Array.isArray(coord) && coord.length >= 2) {
                points.push([coord[1], coord[0]]);
              }
            }
          }

          for (let i = 0; i < points.length; i += 1) {
            const [lat, lon] = points[i];
            const pt = leafletMap.latLngToContainerPoint([lat, lon]);
            const radius = i === 0 ? baseRadius * 1.15 : baseRadius * 0.72;
            const alpha = (i === 0 ? 0.52 : 0.24) * intensity;

            const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, radius);
            if (zone.risk_score >= 75) {
              grad.addColorStop(0, `rgba(239, 68, 68, ${alpha})`);
              grad.addColorStop(0.5, `rgba(249, 115, 22, ${alpha * 0.65})`);
              grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
            } else if (zone.risk_score >= 50) {
              grad.addColorStop(0, `rgba(249, 115, 22, ${alpha})`);
              grad.addColorStop(0.5, `rgba(234, 179, 8, ${alpha * 0.6})`);
              grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
            } else if (zone.risk_score >= 25) {
              grad.addColorStop(0, `rgba(234, 179, 8, ${alpha})`);
              grad.addColorStop(1, 'rgba(234, 179, 8, 0)');
            } else {
              grad.addColorStop(0, `rgba(34, 197, 94, ${alpha * 0.7})`);
              grad.addColorStop(1, 'rgba(34, 197, 94, 0)');
            }

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
    });

    const layer = new (HeatmapOverlay as unknown as new () => L.Layer)();
    layer.addTo(map);

    return () => {
      map.removeLayer(layer);
    };
  }, [map, features, visible]);

  return null;
}
