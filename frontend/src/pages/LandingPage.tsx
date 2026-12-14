import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { 
  ShieldAlert, 
  MapPin, 
  CloudRain, 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowRight,
  TrendingUp,
  Radio
} from 'lucide-react';
import { useZones } from '../hooks/useZones';
import { useAlerts } from '../hooks/useAlerts';

export default function LandingPage() {
  const { riskMap, loading: zonesLoading } = useZones();
  const { alerts, loading: alertsLoading } = useAlerts();

  const severeZonesCount = riskMap.filter(
    (z) => z.risk_level === 'red' || z.risk_level === 'orange'
  ).length;

  return (
    <Layout>
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-red-950/80 border border-red-700/60 text-red-300 text-xs font-semibold mb-6">
              <Radio className="w-3.5 h-3.5 animate-pulse text-red-400" />
              <span>LIVE HAZARD MONITORING — DEHRADUN DISTRICT</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
              Hyper-Local Disaster <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-red-500">
                Early-Warning & Reporting
              </span>
            </h1>

            <p className="mt-6 text-lg text-slate-300 leading-relaxed">
              Real-time landslide susceptibility, flash flood tracking, and crowdsourced hazard reporting 
              for Uttarakhand highways and mountain communities.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                to="/map"
                className="flex items-center space-x-2 px-6 py-3.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold shadow-lg shadow-red-900/40 transition"
              >
                <MapPin className="w-5 h-5" />
                <span>Open Risk Map</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
              <Link
                to="/report"
                className="flex items-center space-x-2 px-6 py-3.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold shadow-lg shadow-amber-900/30 transition"
              >
                <AlertTriangle className="w-5 h-5" />
                <span>Report Road Hazard</span>
              </Link>
              <Link
                to="/alerts"
                className="flex items-center space-x-2 px-6 py-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold transition"
              >
                <ShieldAlert className="w-5 h-5" />
                <span>View Live Alerts ({alerts.length})</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Real-time Status Counters */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-900/90 backdrop-blur border border-slate-800 p-5 rounded-xl shadow-lg flex items-center space-x-4">
            <div className="p-3 bg-blue-950/80 border border-blue-800 rounded-lg text-blue-400">
              <CloudRain className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-slate-400 uppercase font-semibold">Weather Tracked</div>
              <div className="text-xl font-bold text-white">Open-Meteo Sync</div>
              <div className="text-[11px] text-emerald-400 font-medium">72h forecast active</div>
            </div>
          </div>

          <div className="bg-slate-900/90 backdrop-blur border border-slate-800 p-5 rounded-xl shadow-lg flex items-center space-x-4">
            <div className="p-3 bg-red-950/80 border border-red-800 rounded-lg text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-slate-400 uppercase font-semibold">Severe Hazard Zones</div>
              <div className="text-xl font-bold text-white">
                {zonesLoading ? '...' : `${severeZonesCount} of ${riskMap.length}`}
              </div>
              <div className="text-[11px] text-red-400 font-medium">Orange & Red alerts</div>
            </div>
          </div>

          <div className="bg-slate-900/90 backdrop-blur border border-slate-800 p-5 rounded-xl shadow-lg flex items-center space-x-4">
            <div className="p-3 bg-purple-950/80 border border-purple-800 rounded-lg text-purple-400">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-slate-400 uppercase font-semibold">Hybrid Risk AI</div>
              <div className="text-xl font-bold text-white">AHP + RF/XGB</div>
              <div className="text-[11px] text-purple-400 font-medium">60% ML + 40% Terrain</div>
            </div>
          </div>

          <div className="bg-slate-900/90 backdrop-blur border border-slate-800 p-5 rounded-xl shadow-lg flex items-center space-x-4">
            <div className="p-3 bg-amber-950/80 border border-amber-800 rounded-lg text-amber-400">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-slate-400 uppercase font-semibold">Active Warnings</div>
              <div className="text-xl font-bold text-white">
                {alertsLoading ? '...' : alerts.length} Broadcasts
              </div>
              <div className="text-[11px] text-amber-400 font-medium">Deduplicated 6h loop</div>
            </div>
          </div>
        </div>
      </div>

      {/* Core Capabilities */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-2xl font-bold text-white mb-8 text-center">
          Disaster Decision-Support Pipeline
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl hover:border-slate-700 transition">
            <div className="w-12 h-12 bg-red-950/80 border border-red-800 rounded-lg flex items-center justify-center text-red-400 mb-4">
              <MapPin className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">1. Polygon Hazard Mapping</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Monitors vulnerable corridors like Sahastradhara, Maldevta, Rajpur-Mussoorie ascent, 
              and Rispana channel with GeoJSON vector polygons.
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl hover:border-slate-700 transition">
            <div className="w-12 h-12 bg-amber-950/80 border border-amber-800 rounded-lg flex items-center justify-center text-amber-400 mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">2. Crowdsourced Verification</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Citizens submit geo-tagged incident reports and photos. Disaster response authorities 
              verify, dispatch teams, and update status in real time.
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl hover:border-slate-700 transition">
            <div className="w-12 h-12 bg-blue-950/80 border border-blue-800 rounded-lg flex items-center justify-center text-blue-400 mb-4">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">3. Hybrid Risk Analytics</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Combines deterministic physical thresholds (slope, 24h precipitation) with machine learning 
              inference to prevent false negatives in severe weather.
            </p>
          </div>
        </div>
      </div>
    </Layout>
  );
}
