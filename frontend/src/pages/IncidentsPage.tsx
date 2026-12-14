import { useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { useIncidents } from '../hooks/useIncidents';
import { formatDate, formatTimeAgo } from '../utils/formatters';
import type { IncidentStatus } from '../types/incident';
import { 
  FileText, 
  MapPin, 
  CheckCircle, 
  Clock, 
  ShieldCheck, 
  Filter, 
  Plus 
} from 'lucide-react';

export default function IncidentsPage() {
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const { incidents, loading } = useIncidents({
    status: selectedStatus || undefined,
    category: selectedCategory || undefined,
  });

  const getStatusBadge = (status: IncidentStatus) => {
    switch (status) {
      case 'verified':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-950 text-blue-400 border border-blue-800">
            <ShieldCheck className="w-3 h-3" />
            <span>Verified</span>
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-950 text-amber-400 border border-amber-800">
            <Clock className="w-3 h-3" />
            <span>In Progress</span>
          </span>
        );
      case 'resolved':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-400 border border-emerald-800">
            <CheckCircle className="w-3 h-3" />
            <span>Resolved</span>
          </span>
        );
      case 'rejected':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
            Rejected
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-950 text-purple-400 border border-purple-800">
            Submitted
          </span>
        );
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'high':
        return <span className="text-red-400 font-bold uppercase text-xs">High Severity</span>;
      case 'medium':
        return <span className="text-amber-400 font-medium uppercase text-xs">Medium</span>;
      default:
        return <span className="text-emerald-400 font-medium uppercase text-xs">Low</span>;
    }
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center">
              <FileText className="w-6 h-6 mr-2 text-amber-400" />
              Citizen Hazard Reports
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Field observations logged across Dehradun highways and rural corridors.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              to="/report"
              className="flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-md transition"
            >
              <Plus className="w-4 h-4" />
              <span>Report Incident</span>
            </Link>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl mb-6 flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center space-x-2 text-slate-300 font-semibold">
            <Filter className="w-4 h-4 text-amber-400" />
            <span>Filter By:</span>
          </div>

          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="verified">Verified</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none"
            >
              <option value="">All Categories</option>
              <option value="landslide">Landslide</option>
              <option value="flood">Flood</option>
              <option value="road_block">Road Block</option>
              <option value="unsafe_route">Unsafe Route</option>
            </select>
          </div>

          <div className="text-slate-500 ml-auto">
            Showing {incidents.length} incidents
          </div>
        </div>

        {/* Incidents Grid */}
        {loading ? (
          <div className="text-center py-20 text-slate-500 text-sm">
            Loading incident records...
          </div>
        ) : incidents.length === 0 ? (
          <div className="text-center py-20 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 text-sm">
            No incident reports found matching active filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {incidents.map((inc) => (
              <div
                key={inc.id}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl p-5 flex flex-col justify-between transition shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-xs uppercase font-mono font-bold tracking-wider text-amber-400">
                      {inc.category}
                    </span>
                    {getStatusBadge(inc.status)}
                  </div>

                  <p className="text-sm font-semibold text-white leading-snug mb-2">
                    {inc.description}
                  </p>

                  {inc.landmark && (
                    <div className="text-xs text-slate-400 flex items-center mb-2">
                      <MapPin className="w-3.5 h-3.5 mr-1 text-slate-500 flex-shrink-0" />
                      <span>{inc.landmark}</span>
                    </div>
                  )}

                  {inc.admin_note && (
                    <div className="mt-3 p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block mb-0.5">
                        Authority Response
                      </span>
                      {inc.admin_note}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                  <div>{getSeverityBadge(inc.severity)}</div>
                  <div title={formatDate(inc.created_at)}>{formatTimeAgo(inc.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
