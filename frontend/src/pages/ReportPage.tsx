import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useZones } from '../hooks/useZones';
import { useGeolocation } from '../hooks/useGeolocation';
import { incidentService } from '../services/incident.service';
import { 
  AlertTriangle, 
  Upload, 
  CheckCircle, 
  LogIn, 
  Navigation 
} from 'lucide-react';

export default function ReportPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { zones } = useZones();
  const geo = useGeolocation();

  const [category, setCategory] = useState<string>('landslide');
  const [severity, setSeverity] = useState<string>('medium');
  const [zoneId, setZoneId] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [landmark, setLandmark] = useState<string>('');
  const [lat, setLat] = useState<string>('30.3872');
  const [lon, setLon] = useState<string>('78.1315');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);

  const handleUseLocation = () => {
    geo.refresh();
    setLat(geo.latitude.toFixed(4));
    setLon(geo.longitude.toFixed(4));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('You must be logged in to submit an incident report.');
      return;
    }
    if (!description.trim()) {
      setError('Please provide a description of the hazard.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      let photoUrl: string | null = null;
      if (file) {
        const uploadRes = await incidentService.uploadPhoto(file);
        photoUrl = uploadRes.photo_url;
      }

      await incidentService.createIncident({
        category,
        severity,
        zone_id: zoneId || null,
        description,
        landmark: landmark || null,
        latitude: parseFloat(lat),
        longitude: parseFloat(lon),
        photo_url: photoUrl,
      });

      setSuccess(true);
      setTimeout(() => {
        navigate('/incidents');
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit report';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 py-10 w-full">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-3 bg-red-950/80 border border-red-800 rounded-xl text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Report Road Hazard or Landslide</h1>
              <p className="text-xs text-slate-400">
                Directly alerts Uttarakhand emergency response & updates the live hazard map.
              </p>
            </div>
          </div>

          {!user && (
            <div className="mb-6 bg-amber-950/40 border border-amber-800/80 p-4 rounded-xl flex items-center justify-between text-amber-200 text-xs">
              <div>
                <strong className="block text-sm font-semibold">Authentication Required</strong>
                Sign in to submit verified citizen reports.
              </div>
              <Link
                to="/login"
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold"
              >
                <LogIn className="w-4 h-4" />
                <span>Login Now</span>
              </Link>
            </div>
          )}

          {error && (
            <div className="mb-6 bg-red-950/60 border border-red-800 p-3 rounded-lg text-red-200 text-xs">
              {error}
            </div>
          )}

          {success ? (
            <div className="text-center py-12">
              <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-white">Incident Report Submitted</h3>
              <p className="text-xs text-slate-400 mt-1">
                Your report has been queued for verification. Redirecting to incidents list...
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Category & Severity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Hazard Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                  >
                    <option value="landslide">Landslide / Rockfall</option>
                    <option value="flood">Flash Flood / River Overflow</option>
                    <option value="road_block">Road Blockage / Debris</option>
                    <option value="unsafe_route">Unsafe Route / Erosion</option>
                    <option value="other">Other Hazard</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Severity Level *
                  </label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                  >
                    <option value="high">High (Impacting life/traffic immediately)</option>
                    <option value="medium">Medium (Partial blockage/risk)</option>
                    <option value="low">Low (Minor hazard)</option>
                  </select>
                </div>
              </div>

              {/* Monitored Zone */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Nearest Monitored Corridor / Zone
                </label>
                <select
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- Auto-detect or Unassigned --</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} ({z.district})
                    </option>
                  ))}
                </select>
              </div>

              {/* Landmark & Coordinates */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Landmark / Location Detail
                </label>
                <input
                  type="text"
                  placeholder="e.g. Turn 4 near Sahastradhara sulphur spring"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-300 uppercase">
                      Latitude
                    </label>
                    <button
                      type="button"
                      onClick={handleUseLocation}
                      className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center"
                    >
                      <Navigation className="w-3 h-3 mr-1" />
                      GPS Auto
                    </button>
                  </div>
                  <input
                    type="number"
                    step="0.0001"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Incident Description *
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe hazard extent, blocked lanes, or continuous falling rocks..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>

              {/* Photo Upload */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Attach Photo Evidence (Optional)
                </label>
                <div className="border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-xl p-4 text-center cursor-pointer relative bg-slate-950">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <Upload className="w-6 h-6 text-slate-500 mx-auto mb-1" />
                  <p className="text-xs text-slate-400">
                    {file ? file.name : 'Click or drag photo here (JPG, PNG)'}
                  </p>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting || !user}
                className="w-full py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold shadow-lg shadow-red-900/30 transition flex items-center justify-center space-x-2"
              >
                <AlertTriangle className="w-5 h-5" />
                <span>{submitting ? 'Submitting Report...' : 'Transmit Hazard Report'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </Layout>
  );
}
