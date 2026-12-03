import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Database,
  FlaskConical,
  BarChart3,
  Clock,
  ArrowRight,
  Sparkles,
  UserCheck,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, TableSkeleton } from '../../components/ui/LoadingSkeleton';

export default function UserDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const res = await api.get('/users/dashboard');
        setStats(res.data.stats);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load dashboard metrics.'));
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={4} />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  const recentAnalyses = stats?.recentAnalyses || [];
  const effectData = (stats?.effectComparisons || []).filter((d) => d.ate !== null || d.att !== null);
  const methodData = stats?.methodChartData || [];

  const latestAte = recentAnalyses.find((a) => a.results?.estimands?.ate?.available)?.results?.estimands?.ate
    ?.estimate;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Welcome, {user?.fullName}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Overview of your observational healthcare cohorts, treatment effect estimates, and recent research activity.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/datasets"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <Database className="w-4 h-4 text-teal-600" />
            Manage Datasets
          </Link>
          <Link
            to="/analysis"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-slate-900 to-teal-700 dark:from-teal-600 dark:to-sky-600 text-white text-xs font-semibold shadow hover:opacity-95 transition"
          >
            <FlaskConical className="w-4 h-4" />
            New Causal Analysis
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Datasets Uploaded</span>
            <Database className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-3">
            {stats?.totalDatasets ?? 0}
          </div>
          <Link to="/datasets" className="text-xs text-teal-600 dark:text-teal-400 font-medium mt-2 inline-block hover:underline">
            View cohorts &rarr;
          </Link>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Analyses Performed</span>
            <FlaskConical className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-3">
            {stats?.totalAnalyses ?? 0}
          </div>
          <Link to="/analysis" className="text-xs text-sky-600 dark:text-sky-400 font-medium mt-2 inline-block hover:underline">
            Run estimator &rarr;
          </Link>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Latest ATE Estimate</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-3">
            {latestAte !== undefined ? Number(latestAte).toFixed(3) : '—'}
          </div>
          <span className="text-xs text-slate-500 mt-2 block">Most recent computed ATE</span>
        </div>

        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-teal-800 text-white shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-teal-200 uppercase">
            <span>Researcher Profile</span>
            <UserCheck className="w-4 h-4 text-teal-300" />
          </div>
          <div className="text-base font-bold mt-3 truncate">{user?.institution || 'Independent Researcher'}</div>
          <div className="text-xs text-teal-200 mt-1 truncate">{user?.email}</div>
          <Link to="/profile" className="text-xs text-white font-semibold mt-2 inline-block underline">
            Account Settings
          </Link>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Treatment Effect Estimates (ATE &amp; ATT)
              </h2>
              <p className="text-xs text-slate-500">Comparison across your recent causal analyses</p>
            </div>
            <Link to="/visualizations" className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline">
              Full Analytics &rarr;
            </Link>
          </div>
          {effectData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400 gap-2">
              <BarChart3 className="w-9 h-9 opacity-50" />
              <p className="text-sm">Run a causal analysis to visualize ATE &amp; ATT estimates here.</p>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={effectData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="ate" name="ATE" fill="#0d9488" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="att" name="ATT" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">Methods Utilized</h2>
          <p className="text-xs text-slate-500 mb-4">Distribution of estimators executed</p>
          {methodData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400 gap-2">
              <Sparkles className="w-8 h-8 opacity-50" />
              <p className="text-sm">No analyses executed yet.</p>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={methodData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="method" width={110} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Runs" fill="#0f172a" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Analyses & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Analysis History</h2>
            <Link to="/analysis" className="text-xs font-semibold text-teal-600 hover:underline inline-flex items-center gap-1">
              Open Workbench <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentAnalyses.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No analyses recorded yet. Load a sample dataset and run your first estimator!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-3">Method</th>
                    <th className="py-2.5 pr-3">Dataset</th>
                    <th className="py-2.5 pr-3">ATE</th>
                    <th className="py-2.5 pr-3">ATT</th>
                    <th className="py-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentAnalyses.map((a) => {
                    const ate = a.results?.estimands?.ate;
                    const att = a.results?.estimands?.att;
                    return (
                      <tr key={a._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-semibold text-teal-700 dark:text-teal-300 uppercase">
                          {a.method.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 pr-3 truncate max-w-[160px]">{a.datasetName}</td>
                        <td className="py-2.5 pr-3 font-mono">
                          {ate?.available ? Number(ate.estimate).toFixed(3) : 'N/A'}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          {att?.available ? Number(att.estimate).toFixed(3) : 'N/A'}
                        </td>
                        <td className="py-2.5 text-xs text-slate-500">
                          {new Date(a.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Activity</h2>
          </div>
          {(stats?.recentActivity || []).length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No activity logged yet.</p>
          ) : (
            <ul className="space-y-3">
              {stats.recentActivity.map((log) => (
                <li
                  key={log._id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                    <span>{log.action.replace(/_/g, ' ')}</span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-1">{log.details}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </motion.div>
  );
}
