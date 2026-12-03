import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Users,
  Database,
  FlaskConical,
  Settings,
  Activity,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Plus,
  X,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import api, { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, TableSkeleton } from '../../components/ui/LoadingSkeleton';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'datasets', label: 'Datasets', icon: Database },
  { id: 'analyses', label: 'Analyses', icon: FlaskConical },
  { id: 'resources', label: 'Resources', icon: BookOpen },
  { id: 'settings', label: 'Settings & Logs', icon: Settings },
];

export default function AdminDashboardPage() {
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState(null);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [inspectUser, setInspectUser] = useState(null);

  const [datasets, setDatasets] = useState([]);
  const [datasetSearch, setDatasetSearch] = useState('');
  const [analyses, setAnalyses] = useState([]);
  const [methodFilter, setMethodFilter] = useState('');

  const [resources, setResources] = useState([]);
  const [newResource, setNewResource] = useState({
    title: '',
    category: 'concept',
    summary: '',
    content: '',
    formula: '',
    authors: '',
    year: '',
  });

  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);
  const [logCategory, setLogCategory] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/dashboard');
      setDashboard(res.data.stats);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load admin overview.'));
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const res = await api.get('/admin/users', {
        params: { search: userSearch, role: userRoleFilter, status: userStatusFilter },
      });
      setUsers(res.data.users || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load users.'));
    }
  };

  const loadDatasets = async () => {
    try {
      const res = await api.get('/admin/datasets', { params: { search: datasetSearch } });
      setDatasets(res.data.datasets || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load datasets.'));
    }
  };

  const loadAnalyses = async () => {
    try {
      const res = await api.get('/admin/analyses', { params: { method: methodFilter } });
      setAnalyses(res.data.analyses || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load analyses.'));
    }
  };

  const loadResources = async () => {
    try {
      const res = await api.get('/public/resources');
      setResources(res.data.resources || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load resources.'));
    }
  };

  const loadSettingsAndLogs = async () => {
    try {
      const [setRes, logRes] = await Promise.all([
        api.get('/admin/settings'),
        api.get('/admin/activity-logs', { params: { category: logCategory } }),
      ]);
      setSettings(setRes.data.settings);
      setLogs(logRes.data.logs || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load settings or logs.'));
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (tab === 'users') loadUsers();
    if (tab === 'datasets') loadDatasets();
    if (tab === 'analyses') loadAnalyses();
    if (tab === 'resources') loadResources();
    if (tab === 'settings') loadSettingsAndLogs();
  }, [tab, userSearch, userRoleFilter, userStatusFilter, datasetSearch, methodFilter, logCategory]);

  const handleToggleUserActive = async (u) => {
    try {
      await api.put(`/admin/users/${u._id}`, { isActive: !u.isActive });
      toast.success(`User ${u.isActive ? 'deactivated' : 'activated'}.`);
      loadUsers();
      loadOverview();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update user status.'));
    }
  };

  const handleToggleUserRole = async (u) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await api.put(`/admin/users/${u._id}`, { role: nextRole });
      toast.success(`Role updated to ${nextRole}.`);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update role.'));
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Permanently delete user ${u.email} and all their datasets/analyses?`)) return;
    try {
      await api.delete(`/admin/users/${u._id}`);
      toast.success('User deleted.');
      loadUsers();
      loadOverview();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete user.'));
    }
  };

  const handleInspectUser = async (u) => {
    try {
      const res = await api.get(`/admin/users/${u._id}/activity`);
      setInspectUser(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load user activity.'));
    }
  };

  const handleDeleteDataset = async (id) => {
    if (!window.confirm('Delete this dataset and associated analyses?')) return;
    try {
      await api.delete(`/admin/datasets/${id}`);
      toast.success('Dataset removed.');
      loadDatasets();
      loadOverview();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Delete failed.'));
    }
  };

  const handleSeedSamples = async () => {
    try {
      const res = await api.post('/admin/datasets/sample');
      toast.success(res.data.message);
      loadDatasets();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to refresh sample datasets.'));
    }
  };

  const handleDeleteAnalysis = async (id) => {
    try {
      await api.delete(`/admin/analyses/${id}`);
      toast.success('Analysis record removed.');
      loadAnalyses();
      loadOverview();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to remove analysis.'));
    }
  };

  const handleCreateResource = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/resources', {
        ...newResource,
        year: newResource.year ? Number(newResource.year) : null,
      });
      toast.success('Research resource published.');
      setNewResource({ title: '', category: 'concept', summary: '', content: '', formula: '', authors: '', year: '' });
      loadResources();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create resource.'));
    }
  };

  const handleDeleteResource = async (id) => {
    try {
      await api.delete(`/admin/resources/${id}`);
      toast.success('Resource deleted.');
      loadResources();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete resource.'));
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/admin/settings', settings);
      setSettings(res.data.settings);
      toast.success('System settings updated.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save settings.'));
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Administrator Control Panel</h1>
            <p className="text-xs text-slate-500">
              Platform governance, user permissions, dataset monitoring, and audit logs
            </p>
          </div>
        </div>
        {dashboard && (
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
              dashboard.pythonServiceStatus === 'online'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
            }`}
          >
            Python Analysis Engine: {dashboard.pythonServiceStatus.toUpperCase()}
          </span>
        )}
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-slate-900 dark:bg-teal-600 text-white shadow'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' &&
        (loading ? (
          <CardSkeleton count={4} />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Registered Users', value: dashboard?.totalUsers ?? 0 },
                { label: 'Active Users', value: dashboard?.activeUsers ?? 0 },
                { label: 'Uploaded Datasets', value: dashboard?.totalDatasets ?? 0 },
                { label: 'Causal Analyses Run', value: dashboard?.totalAnalyses ?? 0 },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
                >
                  <div className="text-xs font-semibold text-slate-500 uppercase">{kpi.label}</div>
                  <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">{kpi.value}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                <h2 className="text-sm font-bold mb-4">System Analyses by Method</h2>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboard?.analysesByMethod || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                      <XAxis dataKey="method" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-6 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <h2 className="text-sm font-bold">Recent Registrations</h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {(dashboard?.recentRegistrations || []).map((u) => (
                    <div key={u._id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{u.fullName}</div>
                        <div className="text-slate-500">{u.email}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 uppercase font-bold text-[10px]">
                        {u.role}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <h2 className="text-sm font-bold">Recent Platform Activities</h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {(dashboard?.recentActivities || []).map((log) => (
                  <div key={log._id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <span className="font-bold text-teal-700 dark:text-teal-400">{log.action}</span>{' '}
                      <span className="text-slate-500">({log.userEmail || 'system'})</span> — {log.details}
                    </div>
                    <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, institution..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">All Roles</option>
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Researcher</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Joined</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{u.fullName}</div>
                      <div className="text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        onClick={() => handleToggleUserRole(u)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                          u.role === 'admin'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                        }`}
                        title="Click to toggle role"
                      >
                        {u.role}
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className="px-3 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => handleInspectUser(u)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Activity
                      </button>
                      <button
                        onClick={() => handleToggleUserActive(u)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                        title={u.isActive ? 'Deactivate' : 'Activate'}
                      >
                        {u.isActive ? <UserX className="w-3.5 h-3.5 text-amber-600" /> : <UserCheck className="w-3.5 h-3.5 text-emerald-600" />}
                      </button>
                      <button
                        onClick={() => handleDeleteUser(u)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        title="Delete user"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DATASETS TAB */}
      {tab === 'datasets' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap justify-between gap-3">
            <input
              type="text"
              value={datasetSearch}
              onChange={(e) => setDatasetSearch(e.target.value)}
              placeholder="Search all uploaded datasets..."
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-full sm:w-72"
            />
            <button
              onClick={handleSeedSamples}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5" /> Refresh Sample Datasets
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 uppercase text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2.5">Dataset</th>
                  <th className="px-3 py-2.5">Owner</th>
                  <th className="px-3 py-2.5">Size / Rows</th>
                  <th className="px-3 py-2.5">Uploaded</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {datasets.map((d) => (
                  <tr key={d._id}>
                    <td className="px-3 py-2.5 font-semibold">
                      {d.datasetName} {d.isSample && <span className="text-teal-600">(Sample)</span>}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">{d.userId?.email || 'N/A'}</td>
                    <td className="px-3 py-2.5">
                      {d.recordCount} rows &bull; {(d.fileSize / 1024).toFixed(1)} KB
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">{new Date(d.uploadDate).toLocaleDateString()}</td>
                    <td className="px-3 py-2.5 text-right">
                      <button onClick={() => handleDeleteDataset(d._id)} className="text-rose-500 hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ANALYSES TAB */}
      {tab === 'analyses' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold">Global Analysis Monitor</h2>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">All Methods</option>
              <option value="psm">PSM</option>
              <option value="iptw">IPTW</option>
              <option value="regression_adjustment">Regression Adjustment</option>
              <option value="doubly_robust">Doubly Robust</option>
              <option value="did">DiD</option>
              <option value="causal_forest">Causal Forest</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Researcher</th>
                  <th className="px-3 py-2.5">Dataset</th>
                  <th className="px-3 py-2.5">ATE / ATT</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analyses.map((a) => (
                  <tr key={a._id}>
                    <td className="px-3 py-2.5 font-bold uppercase text-teal-600">{a.method.replace('_', ' ')}</td>
                    <td className="px-3 py-2.5 text-slate-500">{a.userId?.email || 'N/A'}</td>
                    <td className="px-3 py-2.5">{a.datasetName}</td>
                    <td className="px-3 py-2.5 font-mono">
                      ATE: {a.results?.estimands?.ate?.available ? a.results.estimands.ate.estimate.toFixed(3) : 'N/A'} |
                      ATT: {a.results?.estimands?.att?.available ? a.results.estimands.att.estimate.toFixed(3) : 'N/A'}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button onClick={() => handleDeleteAnalysis(a._id)} className="text-rose-500 hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RESOURCES TAB */}
      {tab === 'resources' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateResource}
            className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3 h-fit"
          >
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-teal-600" /> Add Research Resource
            </h2>
            <input
              type="text"
              required
              placeholder="Title"
              value={newResource.title}
              onChange={(e) => setNewResource({ ...newResource, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <select
              value={newResource.category}
              onChange={(e) => setNewResource({ ...newResource, category: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="concept">Concept</option>
              <option value="terminology">Terminology</option>
              <option value="formula">Formula</option>
              <option value="methodology">Methodology</option>
              <option value="reference">Academic Reference</option>
            </select>
            <input
              type="text"
              required
              placeholder="Short summary"
              value={newResource.summary}
              onChange={(e) => setNewResource({ ...newResource, summary: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <textarea
              rows={3}
              required
              placeholder="Detailed explanation..."
              value={newResource.content}
              onChange={(e) => setNewResource({ ...newResource, content: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <input
              type="text"
              placeholder="Formula (optional)"
              value={newResource.formula}
              onChange={(e) => setNewResource({ ...newResource, formula: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Authors"
                value={newResource.authors}
                onChange={(e) => setNewResource({ ...newResource, authors: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="number"
                placeholder="Year"
                value={newResource.year}
                onChange={(e) => setNewResource({ ...newResource, year: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold">
              Publish Resource
            </button>
          </form>

          <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h2 className="text-sm font-bold">Published Resources ({resources.length})</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {resources.map((r) => (
                <div key={r._id} className="py-3 flex justify-between items-start gap-3">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{r.title}</div>
                    <div className="text-slate-500">{r.category} &bull; {r.summary}</div>
                  </div>
                  <button onClick={() => handleDeleteResource(r._id)} className="text-rose-500 hover:underline shrink-0">
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS & LOGS TAB */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {settings && (
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3 h-fit"
            >
              <h2 className="text-sm font-bold">Website &amp; Project Settings</h2>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Site Name</label>
                <input
                  type="text"
                  value={settings.siteName || ''}
                  onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Project Title</label>
                <input
                  type="text"
                  value={settings.projectTitle || ''}
                  onChange={(e) => setSettings({ ...settings, projectTitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Disclaimer Text</label>
                <textarea
                  rows={3}
                  value={settings.disclaimerText || ''}
                  onChange={(e) => setSettings({ ...settings, disclaimerText: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(settings.allowRegistration)}
                  onChange={(e) => setSettings({ ...settings, allowRegistration: e.target.checked })}
                />
                Allow New User Registrations
              </label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold">
                Save Platform Settings
              </button>
            </form>
          )}

          <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">System &amp; Audit Logs</h2>
              <select
                value={logCategory}
                onChange={(e) => setLogCategory(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">All Categories</option>
                <option value="auth">Auth</option>
                <option value="dataset">Datasets</option>
                <option value="analysis">Analyses</option>
                <option value="admin">Admin</option>
                <option value="profile">Profile</option>
              </select>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {logs.map((l) => (
                <div key={l._id} className="py-2.5">
                  <div className="flex justify-between font-semibold">
                    <span className="text-teal-700 dark:text-teal-400">{l.action}</span>
                    <span className="text-slate-400">{new Date(l.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    {l.userEmail || 'system'} &mdash; {l.details}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* User Activity Inspection Modal */}
      {inspectUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg">{inspectUser.user.fullName}</h3>
                <p className="text-xs text-slate-500">{inspectUser.user.email}</p>
              </div>
              <button onClick={() => setInspectUser(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                Datasets: <strong>{inspectUser.counts.datasetsCount}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                Analyses: <strong>{inspectUser.counts.analysesCount}</strong>
              </div>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {inspectUser.logs.map((l) => (
                <div key={l._id} className="py-2">
                  <div className="font-semibold">{l.action}</div>
                  <div className="text-slate-500">{l.details}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
