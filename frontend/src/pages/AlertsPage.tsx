import { useState, type FormEvent } from 'react';
import Layout from '../components/Layout';
import { useAlerts } from '../hooks/useAlerts';
import { alertService } from '../services/alert.service';
import { formatDate, formatTimeAgo } from '../utils/formatters';
import { 
  Mail, 
  CheckCircle, 
  Radio, 
  MapPin 
} from 'lucide-react';

export default function AlertsPage() {
  const { alerts, loading } = useAlerts();
  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [subSuccess, setSubSuccess] = useState<string | null>(null);

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribing(true);
    try {
      const res = await alertService.subscribe({ email });
      setSubSuccess(res.message);
      setEmail('');
    } catch (e) {
      console.error(e);
    } finally {
      setSubscribing(false);
    }
  };

  const getAlertStyle = (level: string) => {
    switch (level) {
      case 'red':
        return 'bg-red-950/40 border-red-700/80 text-red-200';
      case 'orange':
        return 'bg-orange-950/40 border-orange-700/80 text-orange-200';
      case 'yellow':
        return 'bg-yellow-950/40 border-yellow-700/80 text-yellow-200';
      default:
        return 'bg-slate-900 border-slate-800 text-slate-200';
    }
  };

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        {/* Title */}
        <div className="flex items-center space-x-3 mb-8">
          <div className="p-3 bg-red-950/80 border border-red-800 rounded-xl text-red-400">
            <Radio className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Emergency Broadcasts & Warnings</h1>
            <p className="text-xs text-slate-400">
              Triggered automatically when hybrid risk calculations breach Orange or Red thresholds.
            </p>
          </div>
        </div>

        {/* Subscribe Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-950 border border-slate-800 p-6 rounded-2xl mb-8 shadow-lg">
          <div className="max-w-xl">
            <h2 className="text-base font-bold text-white flex items-center">
              <Mail className="w-4 h-4 mr-2 text-amber-400" />
              Subscribe to Dehradun Early Warnings
            </h2>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              Receive immediate email alerts when landslides or flash-floods endanger your route.
            </p>

            {subSuccess ? (
              <div className="flex items-center space-x-2 text-emerald-400 text-xs bg-emerald-950/40 border border-emerald-800 p-3 rounded-lg">
                <CheckCircle className="w-4 h-4" />
                <span>{subSuccess}</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  placeholder="Enter email address..."
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  disabled={subscribing}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-lg transition disabled:opacity-50"
                >
                  {subscribing ? 'Subscribing...' : 'Subscribe'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Alerts List */}
        {loading ? (
          <div className="text-center py-16 text-slate-500 text-sm">
            Loading emergency alerts...
          </div>
        ) : alerts.length === 0 ? (
          <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 text-sm">
            No active emergency alerts in Dehradun district. Conditions normal.
          </div>
        ) : (
          <div className="space-y-4">
            {alerts.map((al) => (
              <div
                key={al.id}
                className={`border rounded-xl p-5 shadow-md flex flex-col sm:flex-row items-start justify-between gap-4 ${getAlertStyle(
                  al.risk_level
                )}`}
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center space-x-2">
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        al.risk_level === 'red'
                          ? 'bg-red-600 text-white'
                          : al.risk_level === 'orange'
                          ? 'bg-orange-600 text-white'
                          : 'bg-yellow-600 text-slate-950'
                      }`}
                    >
                      {al.risk_level} ALERT
                    </span>
                    {al.zone && (
                      <span className="text-xs text-slate-400 flex items-center font-medium">
                        <MapPin className="w-3 h-3 mr-1" />
                        {al.zone.name}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-white">{al.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{al.message}</p>
                </div>

                <div className="text-right text-[11px] text-slate-400 sm:self-center flex-shrink-0">
                  <div className="font-semibold text-slate-200">{formatTimeAgo(al.created_at)}</div>
                  <div className="text-slate-500">{formatDate(al.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
