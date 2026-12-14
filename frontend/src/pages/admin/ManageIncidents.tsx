import { useState } from 'react';
import Layout from '../../components/Layout';
import { useIncidents } from '../../hooks/useIncidents';
import { incidentService } from '../../services/incident.service';
import type { IncidentStatus, Incident } from '../../types/incident';
import { formatDate } from '../../utils/formatters';
import { 
  ShieldCheck, 
  Clock, 
  CheckCircle, 
  XCircle, 
  MapPin, 
  MessageSquare, 
  Filter 
} from 'lucide-react';

export default function ManageIncidents() {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const { incidents, loading, refetch } = useIncidents({
    status: statusFilter || undefined,
  });

  const [activeNotes, setActiveNotes] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const handleStatusChange = async (incidentId: string, newStatus: IncidentStatus) => {
    setUpdatingId(incidentId);
    try {
      const note = activeNotes[incidentId] || undefined;
      await incidentService.updateStatus(incidentId, newStatus, note);
      await refetch();
    } catch (e) {
      console.error('Failed to update incident status:', e);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleNoteChange = (id: string, text: string) => {
    setActiveNotes((prev) => ({ ...prev, [id]: text }));
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Incident Verification & Triage</h1>
            <p className="text-xs text-slate-400">
              Authority workflow: review citizen reports, deploy emergency crews, and update statuses.
            </p>
          </div>

          <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 p-1 rounded-lg text-xs">
            <Filter className="w-3.5 h-3.5 text-amber-400 ml-2" />
            {['', 'submitted', 'verified', 'in_progress', 'resolved'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md font-medium capitalize transition ${
                  statusFilter === st
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {st || 'All'}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20 text-slate-500 text-sm">Loading triage queue...</div>
        ) : incidents.length === 0 ? (
          <div className="text-center py-20 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 text-sm">
            No incidents found in this filter view.
          </div>
        ) : (
          <div className="space-y-4">
            {incidents.map((inc: Incident) => (
              <div
                key={inc.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col md:flex-row gap-5 justify-between"
              >
                {/* Details */}
                <div className="flex-1 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-mono font-bold uppercase text-amber-400 px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                      {inc.category}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        inc.severity === 'high'
                          ? 'bg-red-950 text-red-400 border border-red-800'
                          : inc.severity === 'medium'
                          ? 'bg-amber-950 text-amber-400 border border-amber-800'
                          : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      }`}
                    >
                      {inc.severity} Severity
                    </span>
                    <span className="text-xs text-slate-400 capitalize">
                      Status: <strong className="text-white">{inc.status}</strong>
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-white">{inc.description}</p>

                  {inc.landmark && (
                    <div className="text-xs text-slate-400 flex items-center">
                      <MapPin className="w-3.5 h-3.5 mr-1 text-slate-500" />
                      <span>{inc.landmark} ({inc.latitude.toFixed(4)}, {inc.longitude.toFixed(4)})</span>
                    </div>
                  )}

                  {inc.admin_note && (
                    <div className="text-xs text-purple-300 bg-purple-950/40 border border-purple-900/60 p-2.5 rounded-lg flex items-start space-x-2">
                      <MessageSquare className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                      <span>{inc.admin_note}</span>
                    </div>
                  )}

                  <div className="text-[11px] text-slate-500">
                    Logged: {formatDate(inc.created_at)}
                  </div>
                </div>

                {/* Workflow Actions */}
                <div className="w-full md:w-80 flex flex-col justify-between pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-slate-800 md:pl-5 space-y-3">
                  <div>
                    <label className="block text-[11px] uppercase font-bold text-slate-400 mb-1">
                      Official Note / Instructions
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Earthmovers deployed by SDRF..."
                      value={activeNotes[inc.id] ?? (inc.admin_note || '')}
                      onChange={(e) => handleNoteChange(inc.id, e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-purple-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {inc.status === 'submitted' && (
                      <>
                        <button
                          onClick={() => handleStatusChange(inc.id, 'verified')}
                          disabled={updatingId === inc.id}
                          className="flex-1 py-1.5 px-3 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition flex items-center justify-center space-x-1"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </button>
                        <button
                          onClick={() => handleStatusChange(inc.id, 'rejected')}
                          disabled={updatingId === inc.id}
                          className="py-1.5 px-3 bg-slate-800 hover:bg-red-950 text-slate-300 hover:text-red-400 text-xs font-bold rounded-lg transition"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {(inc.status === 'verified' || inc.status === 'submitted') && (
                      <button
                        onClick={() => handleStatusChange(inc.id, 'in_progress')}
                        disabled={updatingId === inc.id}
                        className="flex-1 py-1.5 px-3 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-lg transition flex items-center justify-center space-x-1"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>In Progress</span>
                      </button>
                    )}

                    {inc.status !== 'resolved' && (
                      <button
                        onClick={() => handleStatusChange(inc.id, 'resolved')}
                        disabled={updatingId === inc.id}
                        className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition flex items-center justify-center space-x-1"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Resolve</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
