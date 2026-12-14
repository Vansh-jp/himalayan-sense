import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/Layout';
import { adminService, type AnalyticsOverviewData } from '../../services/admin.service';
import { zoneService } from '../../services/zone.service';
import { useRiskWebSocket } from '../../hooks/useRiskWebSocket';
import { 
  Shield, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  MapPin, 
  RefreshCw, 
  BarChart2, 
  FileCheck,
  Radio
} from 'lucide-react';

export default function DashboardOverview() {
  const [data, setData] = useState<AnalyticsOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const { connected: wsConnected } = useRiskWebSocket();

  const fetchOverview = async () => {
    setLoading(true);
    try {
      const res = await adminService.getOverview();
      setData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      await zoneService.recalculateRisk();
      await fetchOverview();
    } catch (e) {
      console.error(e);
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center space-x-2 text-purple-400 font-bold text-xs uppercase tracking-wider mb-1">
              <Shield className="w-4 h-4" />
              <span>State Disaster Management Authority</span>
            </div>
            <h1 className="text-2xl font-bold text-white">Authority Command Center</h1>
            <p className="text-xs text-slate-400">
              Real-time monitoring, triage queue, and incident resolution for Dehradun district.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <div
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold border ${
                wsConnected
                  ? 'bg-emerald-950/80 border-emerald-700 text-emerald-300'
                  : 'bg-amber-950/80 border-amber-700 text-amber-300'
              }`}
            >
              <Radio className={`w-3 h-3 ${wsConnected ? 'animate-pulse text-emerald-400' : ''}`} />
              <span>{wsConnected ? 'WS STREAMING' : 'WS STANDBY'}</span>
            </div>
            <button
              onClick={handleRecalculate}
              disabled={recalculating}
              className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
              <span>{recalculating ? 'Recalculating...' : 'Trigger Risk Run'}</span>
            </button>
            <Link
              to="/dashboard/incidents"
              className="flex items-center space-x-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg shadow-md transition"
            >
              <FileCheck className="w-4 h-4" />
              <span>Manage Incidents</span>
            </Link>
            <Link
              to="/dashboard/analytics"
              className="flex items-center space-x-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg border border-slate-700 transition"
            >
              <BarChart2 className="w-4 h-4" />
              <span>Analytics</span>
            </Link>
          </div>
        </div>

        {/* KPI Grid */}
        {loading ? (
          <div className="text-center py-20 text-slate-500 text-sm">Loading authority metrics...</div>
        ) : data ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                  <span>Pending Triage</span>
                  <Clock className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-3xl font-extrabold text-amber-400">
                  {data.pending_verification}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Requires official verification</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                  <span>Active Field Hazards</span>
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                </div>
                <div className="text-3xl font-extrabold text-red-400">
                  {data.active_incidents}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Verified or in-progress</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                  <span>Resolved Reports</span>
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-3xl font-extrabold text-emerald-400">
                  {data.resolved_incidents}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Avg {data.avg_resolution_time_hours}h turnaround</div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                  <span>Severe Hazard Zones</span>
                  <MapPin className="w-4 h-4 text-purple-400" />
                </div>
                <div className="text-3xl font-extrabold text-purple-400">
                  {data.high_or_severe_risk_zones} / {data.total_zones}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Orange or Red threat</div>
              </div>
            </div>

            {/* Quick Actions Card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
                <h3 className="text-base font-bold text-white mb-2">Citizen Report Triage</h3>
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Review pending citizen-submitted photos and reports. Verify authenticity, dispatch SDRF / PWD teams, 
                  or mark clear when routes reopen.
                </p>
                <Link
                  to="/dashboard/incidents"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg transition"
                >
                  <span>Open Triage Workflow ({data.pending_verification} pending)</span>
                </Link>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
                <h3 className="text-base font-bold text-white mb-2">Disaster Analytics & Trends</h3>
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Evaluate rainfall versus incident correlation, 7-day incident velocity, 
                  and zone risk distributions across Dehradun wards.
                </p>
                <Link
                  to="/dashboard/analytics"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold rounded-lg transition"
                >
                  <span>Open Charts & Visualizations</span>
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </Layout>
  );
}
