import { useState } from 'react';
import { MapContainer, TileLayer, Polygon, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import Layout from '../components/Layout';
import RiskHeatmapLayer from '../components/RiskHeatmapLayer';
import { useZones } from '../hooks/useZones';
import { useIncidents } from '../hooks/useIncidents';
import { zoneService } from '../services/zone.service';
import type { RiskMapFeature } from '../types/api';
import type { Incident } from '../types/incident';
import type { TerrainBaseLayer } from '../types/risk';
import {
  CloudRain,
  RefreshCw,
  Info,
  Calendar,
  Layers,
  Flame,
  Mountain,
  Radio,
  Cpu,
  Droplets,
  Sliders,
} from 'lucide-react';
import { formatDate } from '../utils/formatters';

// Fix Leaflet marker icons in React
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const BASE_TILE_CONFIG: Record<TerrainBaseLayer, { label: string; url: string; attribution: string }> = {
  topo: {
    label: 'Topo Terrain',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM | Style: &copy; OpenTopoMap',
  },
  street: {
    label: 'Street Map',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
  },
};

function createIncidentIcon(_category: string, severity: string) {
  const bg = severity === 'high' ? '#ef4444' : severity === 'medium' ? '#f97316' : '#eab308';
  return L.divIcon({
    className: 'custom-incident-marker',
    html: `<div style="background-color: ${bg}; width: 22px; height: 22px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 6px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; color: white; font-size: 11px; font-weight: bold;">!</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

export default function MapPage() {
  const { riskMap, loading: zonesLoading, wsConnected, wsLastUpdate, refetch: refetchMap } = useZones();
  const { incidents } = useIncidents({ limit: 100 });
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [showIncidents, setShowIncidents] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [is3DTerrain, setIs3DTerrain] = useState<boolean>(false);
  const [baseLayer, setBaseLayer] = useState<TerrainBaseLayer>('topo');
  const [recalculating, setRecalculating] = useState<boolean>(false);
  const [batchStatus, setBatchStatus] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState<string>('all');

  const selectedZone: RiskMapFeature | null = selectedZoneId
    ? riskMap.find((z) => z.zone_id === selectedZoneId) || null
    : null;
  const setSelectedZone = (zone: RiskMapFeature | null) => setSelectedZoneId(zone ? zone.zone_id : null);

  const handleRecalculate = async () => {
    setRecalculating(true);
    setBatchStatus('Queuing batch AHP+ML job...');
    try {
      const job = await zoneService.triggerBatchEvaluation();
      setBatchStatus(`Queued (${job.execution_mode}): ${job.task_id}`);
      // Poll briefly for background/Celery completion if WS hasn't pushed yet
      for (let attempt = 0; attempt < 8; attempt += 1) {
        await new Promise((r) => setTimeout(r, 650));
        const st = await zoneService.getBatchTaskStatus(job.task_id);
        if (st.status === 'completed') {
          await refetchMap();
          setBatchStatus('Batch AHP+ML completed');
          break;
        }
        if (st.status === 'failed') {
          setBatchStatus(st.error || 'Batch job failed');
          break;
        }
      }
    } catch {
      // Fallback to direct synchronous recalculate
      try {
        await zoneService.recalculateRisk();
        await refetchMap();
        setBatchStatus('Sync recalculation completed');
      } catch (err) {
        console.error(err);
        setBatchStatus(null);
      }
    } finally {
      setRecalculating(false);
    }
  };

  const filteredZones = riskMap.filter((z) => {
    if (levelFilter === 'all') return true;
    if (levelFilter === 'high') return z.risk_level === 'orange' || z.risk_level === 'red';
    return z.risk_level === levelFilter;
  });

  const activeTile = BASE_TILE_CONFIG[baseLayer];

  return (
    <Layout>
      <div className="flex-1 flex flex-col relative h-[calc(100vh-64px)]">
        {/* Top Control Bar */}
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 z-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-white flex items-center">
              <Layers className="w-4 h-4 mr-1.5 text-amber-400" />
              Filter:
            </span>
            <div className="flex items-center space-x-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
              {['all', 'high', 'red', 'orange', 'yellow', 'green'].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setLevelFilter(lvl)}
                  className={`px-2.5 py-1 rounded-md font-medium capitalize transition ${
                    levelFilter === lvl
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            {/* Terrain Base Layer Switcher */}
            <div className="flex items-center space-x-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
              {(['topo', 'street', 'satellite'] as TerrainBaseLayer[]).map((layerKey) => (
                <button
                  key={layerKey}
                  onClick={() => setBaseLayer(layerKey)}
                  className={`px-2.5 py-1 rounded-md font-medium transition ${
                    baseLayer === layerKey
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {BASE_TILE_CONFIG[layerKey].label}
                </button>
              ))}
            </div>

            {/* Heatmap & 3D Terrain Toggles */}
            <button
              onClick={() => setShowHeatmap((v) => !v)}
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                showHeatmap
                  ? 'bg-red-950/70 border-red-700 text-red-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Heatmap</span>
            </button>

            <button
              onClick={() => setIs3DTerrain((v) => !v)}
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                is3DTerrain
                  ? 'bg-purple-950/70 border-purple-600 text-purple-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>3D Terrain</span>
            </button>

            <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showIncidents}
                onChange={(e) => setShowIncidents(e.target.checked)}
                className="rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-0"
              />
              <span>Incidents ({incidents.length})</span>
            </label>
          </div>

          <div className="flex items-center space-x-2.5">
            {/* WebSocket Status Pill */}
            <div
              title={wsLastUpdate ? `Last live push: ${wsLastUpdate}` : 'WebSocket stream status'}
              className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                wsConnected
                  ? 'bg-emerald-950/80 border-emerald-700 text-emerald-300'
                  : 'bg-amber-950/80 border-amber-700 text-amber-300'
              }`}
            >
              <Radio className={`w-3 h-3 ${wsConnected ? 'animate-pulse text-emerald-400' : ''}`} />
              <span>{wsConnected ? 'LIVE WS' : 'RECONNECTING'}</span>
            </div>

            {batchStatus && (
              <span className="hidden xl:inline text-[11px] text-slate-400 font-mono">
                {batchStatus}
              </span>
            )}

            <button
              onClick={handleRecalculate}
              disabled={recalculating}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
              <span>{recalculating ? 'Evaluating...' : 'Run AHP+ML Batch'}</span>
            </button>
          </div>
        </div>

        {/* Map & Sidebar Content */}
        <div className="flex-1 flex relative overflow-hidden">
          <div className={`flex-1 relative z-0 terrain-3d-stage ${is3DTerrain ? 'terrain-3d-active' : ''}`}>
            {zonesLoading && riskMap.length === 0 ? (
              <div className="absolute inset-0 bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
                Loading Dehradun Hazard & Terrain Layers...
              </div>
            ) : (
              <MapContainer
                center={[30.33, 78.07]}
                zoom={12}
                scrollWheelZoom={true}
                className="w-full h-full"
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer attribution={activeTile.attribution} url={activeTile.url} />

                <RiskHeatmapLayer features={filteredZones} visible={showHeatmap} />

                {/* Render Zone Polygons */}
                {filteredZones.map((zone) => {
                  const rawCoords = zone.boundary_geojson?.geometry?.coordinates;
                  if (!rawCoords || !rawCoords[0]) return null;

                  const positions = (rawCoords[0] as [number, number][]).map(
                    ([lon, lat]) => [lat, lon] as [number, number]
                  );

                  const isSelected = selectedZone?.zone_id === zone.zone_id;

                  return (
                    <Polygon
                      key={zone.zone_id}
                      positions={positions}
                      pathOptions={{
                        color: zone.risk_color,
                        fillColor: zone.risk_color,
                        fillOpacity: isSelected ? 0.55 : showHeatmap ? 0.22 : 0.36,
                        weight: isSelected ? 3 : 1.5,
                      }}
                      eventHandlers={{
                        click: () => setSelectedZone(zone),
                      }}
                    >
                      <Popup>
                        <div className="p-1 text-slate-900">
                          <h4 className="font-bold text-sm">{zone.name}</h4>
                          <div className="text-xs text-slate-600 mt-1">
                            Hybrid Risk:{' '}
                            <strong className="uppercase" style={{ color: zone.risk_color }}>
                              {zone.risk_level}
                            </strong>{' '}
                            ({zone.risk_score.toFixed(1)}/100)
                          </div>
                          <div className="text-[11px] text-slate-600">
                            ML: {(zone.ml_probability * 100).toFixed(0)}% | AHP: {(zone.ahp_score * 100).toFixed(0)}%
                          </div>
                          <div className="text-xs text-slate-600">Rain 24h: {zone.rainfall_last_24h_mm} mm</div>
                          <button
                            onClick={() => setSelectedZone(zone)}
                            className="mt-2 text-xs bg-slate-900 text-white px-2 py-1 rounded w-full font-semibold"
                          >
                            Inspect AHP + ML
                          </button>
                        </div>
                      </Popup>
                    </Polygon>
                  );
                })}

                {/* Render Incident Markers */}
                {showIncidents &&
                  incidents.map((inc: Incident) => (
                    <Marker
                      key={inc.id}
                      position={[inc.latitude, inc.longitude]}
                      icon={createIncidentIcon(inc.category, inc.severity)}
                    >
                      <Popup>
                        <div className="p-1 text-slate-900 max-w-xs">
                          <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 border text-slate-700">
                            {inc.category}
                          </span>
                          <span className="ml-1 text-[10px] uppercase font-bold text-red-600">
                            {inc.severity} severity
                          </span>
                          <p className="text-xs mt-1 text-slate-800 font-medium">{inc.description}</p>
                          {inc.landmark && (
                            <p className="text-[11px] text-slate-500 mt-0.5">📍 {inc.landmark}</p>
                          )}
                          <div className="text-[10px] text-slate-400 mt-1">
                            Status: <strong className="capitalize">{inc.status}</strong>
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
              </MapContainer>
            )}

            {is3DTerrain && (
              <div className="absolute bottom-4 left-4 z-[400] bg-slate-950/90 border border-purple-700/60 px-3 py-1.5 rounded-lg text-[11px] text-purple-200 font-medium shadow-lg pointer-events-none">
                3D Terrain Tilt Active — Slope & Elevation Relief Projection
              </div>
            )}
          </div>

          {/* Right Zone Details Panel */}
          {selectedZone ? (
            <div className="w-80 md:w-96 bg-slate-900 border-l border-slate-800 p-5 flex flex-col justify-between overflow-y-auto shadow-2xl z-20">
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-mono uppercase text-slate-400">
                      {selectedZone.district} District
                    </span>
                    <h3 className="text-xl font-bold text-white mt-0.5">{selectedZone.name}</h3>
                  </div>
                  <button
                    onClick={() => setSelectedZone(null)}
                    className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800"
                  >
                    ✕
                  </button>
                </div>

                {/* Risk Level Badge */}
                <div
                  className="mt-4 p-3 rounded-lg border flex items-center justify-between"
                  style={{
                    backgroundColor: `${selectedZone.risk_color}15`,
                    borderColor: `${selectedZone.risk_color}50`,
                  }}
                >
                  <div>
                    <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-300">
                      Two-Stage Hybrid Threat
                    </div>
                    <div
                      className="text-2xl font-black uppercase tracking-tight"
                      style={{ color: selectedZone.risk_color }}
                    >
                      {selectedZone.risk_level} Risk
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Blended Index</div>
                    <div className="text-xl font-mono font-bold text-white">
                      {selectedZone.risk_score.toFixed(1)}/100
                    </div>
                  </div>
                </div>

                {/* Two-Stage Hybrid Blending Breakdown */}
                <div className="mt-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs uppercase font-bold text-slate-400 tracking-wider flex items-center">
                      <Cpu className="w-3.5 h-3.5 mr-1 text-purple-400" />
                      Hybrid Architecture
                    </h4>
                    <span className="text-[10px] font-mono text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                      0.60×ML + 0.40×AHP
                    </span>
                  </div>

                  <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-3 text-xs">
                    <div>
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Stage 2: ML Ensemble (60%)</span>
                        <span className="font-mono font-bold text-purple-300">
                          {(selectedZone.ml_probability * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-purple-500 h-2 rounded-full"
                          style={{ width: `${Math.min(100, selectedZone.ml_probability * 100)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 mt-1 font-mono">
                        <span>
                          RF:{' '}
                          {selectedZone.rf_probability != null
                            ? `${(selectedZone.rf_probability * 100).toFixed(1)}%`
                            : 'N/A'}
                        </span>
                        <span>
                          XGB:{' '}
                          {selectedZone.xgb_probability != null
                            ? `${(selectedZone.xgb_probability * 100).toFixed(1)}%`
                            : 'N/A'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-slate-300 mb-1">
                        <span>Stage 1: Static AHP (40%)</span>
                        <span className="font-mono font-bold text-amber-300">
                          {(selectedZone.ahp_score * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-amber-500 h-2 rounded-full"
                          style={{ width: `${Math.min(100, selectedZone.ahp_score * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Static Geophysical Traits */}
                <div className="mt-4 space-y-2">
                  <h4 className="text-xs uppercase font-bold text-slate-400 tracking-wider flex items-center">
                    <Sliders className="w-3.5 h-3.5 mr-1 text-amber-400" />
                    AHP Geophysical Factors
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <div className="text-slate-400 text-[11px]">Slope / Elevation</div>
                      <div className="font-bold text-white mt-0.5">
                        {selectedZone.slope_deg.toFixed(1)}° / {selectedZone.elevation_m.toFixed(0)}m
                      </div>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <div className="text-slate-400 text-[11px]">Soil / Land Cover</div>
                      <div className="font-bold text-white mt-0.5 capitalize truncate">
                        {selectedZone.soil_type.replace(/_/g, ' ')}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Weather Metrics */}
                <div className="mt-4 space-y-2">
                  <h4 className="text-xs uppercase font-bold text-slate-400 tracking-wider">
                    Meteorological Triggers
                  </h4>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <div className="text-slate-400 flex items-center text-[11px]">
                        <CloudRain className="w-3 h-3 mr-1 text-blue-400" />
                        24h Rain
                      </div>
                      <div className="text-sm font-bold text-white mt-1">
                        {selectedZone.rainfall_last_24h_mm} mm
                      </div>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <div className="text-slate-400 flex items-center text-[11px]">
                        <Calendar className="w-3 h-3 mr-1 text-amber-400" />
                        Forecast
                      </div>
                      <div className="text-sm font-bold text-white mt-1">
                        {selectedZone.forecast_rainfall_24h_mm} mm
                      </div>
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                      <div className="text-slate-400 flex items-center text-[11px]">
                        <Droplets className="w-3 h-3 mr-1 text-cyan-400" />
                        Moisture
                      </div>
                      <div className="text-sm font-bold text-white mt-1">
                        {(selectedZone.soil_moisture * 100).toFixed(0)}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hazard Information */}
                <div className="mt-4 space-y-2">
                  <h4 className="text-xs uppercase font-bold text-slate-400 tracking-wider">
                    Assessment Explanation
                  </h4>
                  <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs text-slate-300 space-y-1.5">
                    <div>
                      <span className="text-slate-400">Primary Hazard:</span>{' '}
                      <span className="font-semibold text-white capitalize">
                        {selectedZone.primary_risk_type}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Active Incidents:</span>{' '}
                      <span className="font-semibold text-white">
                        {selectedZone.active_incidents} reports
                      </span>
                    </div>
                    <div className="pt-1 border-t border-slate-800/80 text-slate-400 text-[11px] leading-relaxed">
                      {selectedZone.explanation_summary}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-800 text-[11px] text-slate-500">
                Last calculated: {formatDate(selectedZone.last_updated)}
              </div>
            </div>
          ) : (
            <div className="hidden lg:block w-72 bg-slate-900 border-l border-slate-800 p-5 text-slate-400 text-xs">
              <div className="flex items-center space-x-2 text-slate-200 font-bold mb-3">
                <Info className="w-4 h-4 text-amber-400" />
                <span>Geospatial Controls</span>
              </div>
              <p className="leading-relaxed mb-4">
                Click any zone polygon to inspect Two-Stage Hybrid scoring (40% AHP terrain + 60% RF/XGBoost ML triggers),
                soil moisture, and live WebSocket hazard updates.
              </p>
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <div className="font-semibold text-slate-300">Risk Color Key:</div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span>
                  <span>Severe (Red) — Avoid corridor</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 rounded-full bg-orange-500 inline-block"></span>
                  <span>High (Orange) — High caution</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 rounded-full bg-yellow-500 inline-block"></span>
                  <span>Moderate (Yellow) — Monitor weather</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 rounded-full bg-green-500 inline-block"></span>
                  <span>Low (Green) — Normal operations</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
