import { useState, useEffect } from 'react';
import Layout from '../../components/Layout';
import {
  adminService,
  type AnalyticsIncidentsData,
  type AnalyticsRiskData,
} from '../../services/admin.service';
import { useMLOps } from '../../hooks/useMLOps';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  BarChart2,
  TrendingUp,
  CloudRain,
  Cpu,
  RefreshCw,
  Activity,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export default function AnalyticsPage() {
  const [incidentsData, setIncidentsData] = useState<AnalyticsIncidentsData | null>(null);
  const [riskData, setRiskData] = useState<AnalyticsRiskData | null>(null);
  const [loading, setLoading] = useState(true);

  const {
    status: mlopsStatus,
    driftReport,
    retrainResult,
    checkingDrift,
    retraining,
    runDriftCheck,
    triggerRetrain,
  } = useMLOps();

  useEffect(() => {
    async function load() {
      try {
        const [inc, rsk] = await Promise.all([
          adminService.getIncidentsAnalytics(),
          adminService.getRiskAnalytics(),
        ]);
        setIncidentsData(inc);
        setRiskData(rsk);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white flex items-center">
            <BarChart2 className="w-6 h-6 mr-2 text-purple-400" />
            Authority Analytics & MLOps Insights
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Hazard distributions, precipitation correlations, RF+XGBoost ensemble telemetry, and feature drift monitoring.
          </p>
        </div>

        {loading ? (
          <div className="text-center py-20 text-slate-500 text-sm">Loading visual analytics...</div>
        ) : (
          <div className="space-y-8">
            {/* Row 1: Category Breakdown & 7D Timeline */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg">
                <div className="flex items-center space-x-2 text-sm font-bold text-white mb-4">
                  <BarChart2 className="w-4 h-4 text-amber-400" />
                  <span>Incidents by Hazard Category</span>
                </div>
                <div className="h-64">
                  {incidentsData?.by_category && (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={incidentsData.by_category}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                        <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderColor: '#334155',
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg">
                <div className="flex items-center space-x-2 text-sm font-bold text-white mb-4">
                  <TrendingUp className="w-4 h-4 text-red-400" />
                  <span>7-Day Incident Velocity</span>
                </div>
                <div className="h-64">
                  {incidentsData?.timeline_7d && (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={incidentsData.timeline_7d}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                        <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderColor: '#334155',
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '12px',
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="count"
                          stroke="#ef4444"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: '#ef4444' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Row 2: Zone Risk & Rainfall Comparison */}
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg">
              <div className="flex items-center space-x-2 text-sm font-bold text-white mb-4">
                <CloudRain className="w-4 h-4 text-blue-400" />
                <span>Zone Threat Index & 24h Precipitation</span>
              </div>
              <div className="h-72">
                {riskData?.zones && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={riskData.zones}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="zone_name" stroke="#94a3b8" fontSize={10} interval={0} angle={-15} textAnchor="end" height={50} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="risk_score" name="Risk Score (0-100)" fill="#a855f7" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="rainfall_24h_mm" name="24h Rain (mm)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Row 3: MLOps Drift Detection & Automated Retraining */}
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl shadow-lg space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center">
                    <Cpu className="w-5 h-5 mr-2 text-emerald-400" />
                    MLOps Pipeline — RF + XGBoost Ensemble
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Active Version:{' '}
                    <span className="font-mono text-slate-200">
                      {mlopsStatus?.model_version || 'Loading...'}
                    </span>
                  </p>
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    onClick={runDriftCheck}
                    disabled={checkingDrift}
                    className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition"
                  >
                    <Activity className={`w-3.5 h-3.5 ${checkingDrift ? 'animate-pulse text-amber-400' : 'text-amber-400'}`} />
                    <span>{checkingDrift ? 'Checking Drift...' : 'Run Drift Check'}</span>
                  </button>
                  <button
                    onClick={triggerRetrain}
                    disabled={retraining}
                    className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${retraining ? 'animate-spin' : ''}`} />
                    <span>{retraining ? 'Retraining...' : 'Retrain Ensemble'}</span>
                  </button>
                </div>
              </div>

              {mlopsStatus && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
                    <div className="text-slate-400 font-semibold mb-1">Random Forest (Weight {(mlopsStatus.ensemble_weights.rf * 100).toFixed(0)}%)</div>
                    <div className="text-lg font-bold text-white">
                      Recall {((mlopsStatus.rf_metrics.recall || 0) * 100).toFixed(1)}%
                    </div>
                    <div className="text-slate-500 mt-1">
                      F1: {((mlopsStatus.rf_metrics.f1 || 0) * 100).toFixed(1)}% • AUC: {(mlopsStatus.rf_metrics.roc_auc || 0).toFixed(3)}
                    </div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
                    <div className="text-slate-400 font-semibold mb-1">XGBoost (Weight {(mlopsStatus.ensemble_weights.xgb * 100).toFixed(0)}%)</div>
                    <div className="text-lg font-bold text-white">
                      Recall {((mlopsStatus.xgb_metrics.recall || 0) * 100).toFixed(1)}%
                    </div>
                    <div className="text-slate-500 mt-1">
                      F1: {((mlopsStatus.xgb_metrics.f1 || 0) * 100).toFixed(1)}% • AUC: {(mlopsStatus.xgb_metrics.roc_auc || 0).toFixed(3)}
                    </div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
                    <div className="text-slate-400 font-semibold mb-1">Blended ML Ensemble</div>
                    <div className="text-lg font-bold text-emerald-400">
                      Recall {((mlopsStatus.ensemble_metrics.recall || 0) * 100).toFixed(1)}%
                    </div>
                    <div className="text-slate-500 mt-1">
                      F1: {((mlopsStatus.ensemble_metrics.f1 || 0) * 100).toFixed(1)}% • AUC: {(mlopsStatus.ensemble_metrics.roc_auc || 0).toFixed(3)}
                    </div>
                  </div>
                </div>
              )}

              {retrainResult && (
                <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-700/60 text-xs text-emerald-200 flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>
                    Ensemble retrained & hot-reloaded: <strong className="font-mono">{retrainResult.model_version}</strong>
                  </span>
                </div>
              )}

              {driftReport && (
                <div className="space-y-3">
                  <div
                    className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                      driftReport.drift_detected
                        ? 'bg-amber-950/60 border-amber-700 text-amber-200'
                        : 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      {driftReport.drift_detected ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      )}
                      <span>{driftReport.recommendation}</span>
                    </div>
                    <span className="font-mono">Mean Z-Shift: {driftReport.overall_drift_score.toFixed(2)}</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-300 border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-4">Feature</th>
                          <th className="py-2 pr-4">Train Mean</th>
                          <th className="py-2 pr-4">Live Mean</th>
                          <th className="py-2 pr-4">Z-Shift</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {driftReport.features.map((item) => (
                          <tr key={item.feature} className="border-b border-slate-800/60">
                            <td className="py-1.5 pr-4 font-mono">{item.feature}</td>
                            <td className="py-1.5 pr-4">{item.baseline_mean}</td>
                            <td className="py-1.5 pr-4">{item.live_mean}</td>
                            <td className="py-1.5 pr-4 font-mono">{item.z_shift.toFixed(2)}</td>
                            <td className="py-1.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  item.drifted
                                    ? 'bg-red-950 text-red-300 border border-red-800'
                                    : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                }`}
                              >
                                {item.drifted ? 'Drifted' : 'Nominal'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
