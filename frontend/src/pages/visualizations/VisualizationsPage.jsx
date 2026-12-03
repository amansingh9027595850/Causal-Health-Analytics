import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import api, { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { TableSkeleton } from '../../components/ui/LoadingSkeleton';

export default function VisualizationsPage() {
  const toast = useToast();
  const [datasets, setDatasets] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [selectedAnalysisId, setSelectedAnalysisId] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [dsRes, anRes] = await Promise.all([api.get('/datasets'), api.get('/analysis')]);
        const dsList = dsRes.data.datasets || [];
        const anList = anRes.data.analyses || [];
        setDatasets(dsList);
        setAnalyses(anList);
        if (dsList[0]) setSelectedDatasetId(dsList[0]._id);
        if (anList[0]) setSelectedAnalysisId(anList[0]._id);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load visualization data.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <TableSkeleton rows={6} />;

  const activeDataset = datasets.find((d) => d._id === selectedDatasetId);
  const filteredAnalyses = selectedDatasetId
    ? analyses.filter((a) => a.datasetId === selectedDatasetId)
    : analyses;
  const activeAnalysis =
    filteredAnalyses.find((a) => a._id === selectedAnalysisId) || filteredAnalyses[0] || analyses[0];

  const missingDataChart = (activeDataset?.columnProfiles || []).map((c) => ({
    column: c.name.length > 14 ? `${c.name.slice(0, 14)}…` : c.name,
    missingPct: c.missingPct || 0,
    missingCount: c.missingCount || 0,
  }));

  const ateComparisonData = filteredAnalyses
    .filter((a) => a.results?.estimands?.ate?.available)
    .map((a) => ({
      method: a.method.replace('_', ' ').toUpperCase(),
      ate: a.results.estimands.ate.estimate,
    }));

  const attComparisonData = filteredAnalyses
    .filter((a) => a.results?.estimands?.att?.available)
    .map((a) => ({
      method: a.method.replace('_', ' ').toUpperCase(),
      att: a.results.estimands.att.estimate,
    }));

  const res = activeAnalysis?.results;
  const groupChartData = res?.groupComparison
    ? [
        {
          stage: 'Raw Unadjusted',
          Treated: res.groupComparison.before?.treatedMean,
          Control: res.groupComparison.before?.controlMean,
        },
        {
          stage: 'Adjusted',
          Treated: res.groupComparison.after?.treatedMean,
          Control: res.groupComparison.after?.controlMean,
        },
      ]
    : [];

  const balanceData = (res?.covariateBalance?.covariates || []).map((c) => ({
    covariate: c.covariate,
    before: c.absSmdBefore,
    after: c.absSmdAfter,
  }));

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Interactive Causal Analytics &amp; Visualizations
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Explore dataset missingness, treatment vs. control outcomes, ATE/ATT benchmarks, propensity overlap, and covariate balance.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            value={selectedDatasetId}
            onChange={(e) => {
              setSelectedDatasetId(e.target.value);
              const firstAn = analyses.find((a) => a.datasetId === e.target.value);
              setSelectedAnalysisId(firstAn?._id || '');
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="">All Datasets</option>
            {datasets.map((d) => (
              <option key={d._id} value={d._id}>{d.datasetName}</option>
            ))}
          </select>

          <select
            value={activeAnalysis?._id || ''}
            onChange={(e) => setSelectedAnalysisId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="">Select analysis run...</option>
            {filteredAnalyses.map((a) => (
              <option key={a._id} value={a._id}>
                {a.method.toUpperCase()} — {new Date(a.createdAt).toLocaleDateString()}
              </option>
            ))}
          </select>
        </div>
      </div>

      {datasets.length === 0 && analyses.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <BarChart3 className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="font-semibold">No datasets or analyses available yet.</p>
          <p className="text-xs text-slate-500">Upload or load a sample dataset and run an analysis to populate charts.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Missing Data Chart */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              Missing Data Percentage by Column
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              {activeDataset ? activeDataset.datasetName : 'Select a dataset'}
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={missingDataChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="column" tick={{ fontSize: 10 }} />
                  <YAxis unit="%" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="missingPct" name="Missing %" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Treatment vs Control */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              Treatment vs. Control Group Outcomes
            </h2>
            <p className="text-xs text-slate-500 mb-4">Unadjusted vs. causal-adjusted group means</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={groupChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Treated" fill="#0d9488" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Control" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ATE Comparison across Methods */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              ATE Comparison Across Estimators
            </h2>
            <p className="text-xs text-slate-500 mb-4">Benchmark sensitivity across causal methods</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ateComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="method" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="ate" name="ATE" fill="#0d9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ATT Comparison across Methods */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              ATT Comparison Across Estimators
            </h2>
            <p className="text-xs text-slate-500 mb-4">Estimated effect on treated patients</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={attComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="method" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="att" name="ATT" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Propensity Score Distribution */}
          {res?.propensityDiagnostics?.distributionBefore && (
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                Propensity Score Overlap Distribution
              </h2>
              <p className="text-xs text-slate-500 mb-4">Density across propensity bins (0 to 1)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={res.propensityDiagnostics.distributionBefore}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis dataKey="midpoint" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="treatedDensity"
                      name="Treated (%)"
                      stroke="#0d9488"
                      fill="#0d9488"
                      fillOpacity={0.25}
                    />
                    <Area
                      type="monotone"
                      dataKey="controlDensity"
                      name="Control (%)"
                      stroke="#0284c7"
                      fill="#0284c7"
                      fillOpacity={0.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Outcome Distribution */}
          {res?.outcomeDistribution && (
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                Outcome Distribution (Treated vs. Control)
              </h2>
              <p className="text-xs text-slate-500 mb-4">Observed outcome frequency (%) by group</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={res.outcomeDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis dataKey="bucket" tick={{ fontSize: 10 }} />
                    <YAxis unit="%" tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="treatedPct" name="Treated (%)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="controlPct" name="Control (%)" fill="#64748b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Covariate Balance Plot */}
          {balanceData.length > 0 && (
            <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                Covariate Balance Love Plot (|SMD| Before vs. After Adjustment)
              </h2>
              <p className="text-xs text-slate-500 mb-4">Dashed reference line indicates |SMD| = 0.10 threshold</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={balanceData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="covariate" width={130} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <ReferenceLine x={0.1} stroke="#f59e0b" strokeDasharray="4 4" />
                    <Bar dataKey="before" name="|SMD| Before" fill="#f43f5e" radius={[0, 4, 4, 0]} />
                    {res?.covariateBalance?.maxAbsSmdAfter !== null && (
                      <Bar dataKey="after" name="|SMD| After" fill="#0d9488" radius={[0, 4, 4, 0]} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
