import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert, LogIn, UserCheck, Shield } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login({ email, password });
      if (email.includes('admin')) {
        navigate('/dashboard');
      } else {
        navigate('/map');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid credentials';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <Layout>
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-red-600 rounded-xl mx-auto flex items-center justify-center mb-3 shadow-lg shadow-red-900/50">
              <ShieldAlert className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white">Sign In to HimalayaSense</h1>
            <p className="text-xs text-slate-400 mt-1">
              Decision-support and participatory disaster monitoring
            </p>
          </div>

          {error && (
            <div className="mb-4 bg-red-950/60 border border-red-800 p-3 rounded-lg text-red-200 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@himalayasense.local"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold rounded-lg text-sm shadow-md transition flex items-center justify-center space-x-2"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
            </button>
          </form>

          {/* Quick Demo Credentials */}
          <div className="mt-6 pt-5 border-t border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400 uppercase text-center mb-3">
              Quick Fill Demo Accounts
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleQuickLogin('admin@himalayasense.local', 'Admin@12345')}
                className="p-2.5 bg-slate-950 border border-slate-800 hover:border-purple-600 rounded-lg text-left transition"
              >
                <div className="flex items-center space-x-1.5 text-purple-400 font-bold">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 truncate">State Authority</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin('citizen@himalayasense.local', 'Citizen@12345')}
                className="p-2.5 bg-slate-950 border border-slate-800 hover:border-amber-600 rounded-lg text-left transition"
              >
                <div className="flex items-center space-x-1.5 text-amber-400 font-bold">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Citizen</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 truncate">Aarav Sharma</div>
              </button>
            </div>
          </div>

          <div className="mt-6 text-center text-xs text-slate-500">
            Don't have an account?{' '}
            <Link to="/register" className="text-amber-400 hover:underline font-semibold">
              Register as Citizen
            </Link>
          </div>
        </div>
      </div>
    </Layout>
  );
}
