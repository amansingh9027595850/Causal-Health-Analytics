import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Play,
  FileDown,
  AlertTriangle,
  CheckCircle2,
  History,
  Trash2,
  Sliders,
  Info,
  Lightbulb,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import api, { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import StatTooltip from '../../components/ui/StatTooltip';
import { TableSkeleton } from '../../components/ui/LoadingSkeleton';
import { sanitizeConfounders, suggestVariableRoles } from '../../utils/variableAutoDetect';

const METHOD_OPTIONS = [
  { id: 'psm', label: 'Propensity Score Matching (PSM)' },
  { id: 'iptw', label: 'Inverse Probability Weighting (IPTW)' },
  { id: 'regression_adjustment', label: 'Regression Adjustment (G-Computation)' },
  { id: 'doubly_robust', label: 'Doubly Robust Estimation (AIPW)' },
  { id: 'did', label: 'Difference-in-Differences (DiD)' },
  { id: 'causal_forest', label: 'Causal Forests (R-Learner)' },
];

const METHOD_HINTS = {
  psm: 'Pairs each treated patient with a similar untreated "twin" based on baseline health.',
  iptw: 'Reweights patients so treated and control groups have matching baseline traits without dropping rows.',
  regression_adjustment: 'Predicts what each patient’s outcome would look like with and without treatment.',
  doubly_robust: 'Recommended default: combines weighting + outcome modeling as a double safety net.',
  did: 'Best for Pre vs. Post data: compares how treated vs. untreated groups changed over time.',
  causal_forest: 'Uses machine learning trees to find which patient subgroups benefit most or least.',
};

export default function CausalAnalysisPage() {
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [datasets, setDatasets] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [running, setRunning] = useState(false);

  // Configuration state
  const [datasetId, setDatasetId] = useState('');
  const [treatmentVariable, setTreatmentVariable] = useState('');
  const [outcomeVariable, setOutcomeVariable] = useState('');
  const [confounders, setConfounders] = useState([]);
  const [timeVariable, setTimeVariable] = useState('');
  const [patientIdColumn, setPatientIdColumn] = useState('');
  const [method, setMethod] = useState('doubly_robust');
  const [params, setParams] = useState({
    ciLevel: 0.95,
    missingStrategy: 'drop',
    caliper: 0.2,
    ratio: 1,
    replace: true,
    stabilized: true,
    trimQuantile: 0.01,
    nFolds: 5,
    nTrees: 100,
  });

  const [activeAnalysis, setActiveAnalysis] = useState(null);

  const selectedDataset = datasets.find((d) => d._id === datasetId);

  const applyDatasetDefaults = (ds) => {
    if (!ds) return;
    const roles = suggestVariableRoles(ds);
    setTreatmentVariable(roles.treatmentVariable);
    setOutcomeVariable(roles.outcomeVariable);
    setConfounders(roles.confounders);
    setTimeVariable(roles.timeVariable);
    setPatientIdColumn(roles.patientIdColumn);
  };

  useEffect(() => {
    setConfounders((prev) => {
      const cleaned = sanitizeConfounders(prev, {
        treatmentVariable,
        outcomeVariable,
        patientIdColumn,
        timeVariable,
      });
      return cleaned.length === prev.length ? prev : cleaned;
    });
  }, [treatmentVariable, outcomeVariable, patientIdColumn, timeVariable]);

  useEffect(() => {
    const loadAll = async () => {
      try {
        const [dsRes, anRes] = await Promise.all([api.get('/datasets'), api.get('/analysis')]);
        const dsList = dsRes.data.datasets || [];
        const anList = anRes.data.analyses || [];
        setDatasets(dsList);
        setAnalyses(anList);

        const paramDsId = searchParams.get('datasetId');
        const initialDs = dsList.find((d) => d._id === paramDsId) || dsList[0];
        if (initialDs) {
          setDatasetId(initialDs._id);
          applyDatasetDefaults(initialDs);
        }
        if (anList[0]) {
          setActiveAnalysis(anList[0]);
        }
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load analysis workbench data.'));
      } finally {
        setLoadingInit(false);
      }
    };
    loadAll();
  }, []);

  const handleDatasetChange = (id) => {
    setDatasetId(id);
    const ds = datasets.find((d) => d._id === id);
    applyDatasetDefaults(ds);
  };

  const toggleConfounder = (col) => {
    setConfounders((prev) => (prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]));
  };

  const handleRunAnalysis = async (e) => {
    e.preventDefault();
    if (!datasetId) return toast.error('Please select or upload a dataset first.');
    if (!treatmentVariable || !outcomeVariable) {
      return toast.error('Please select both Treatment and Outcome variables.');
    }
    const cleanConfounders = sanitizeConfounders(confounders, {
      treatmentVariable,
      outcomeVariable,
      patientIdColumn,
      timeVariable,
    });
    if (cleanConfounders.length === 0) {
      return toast.error('Select at least one confounding variable.');
    }

    setRunning(true);
    try {
      const res = await api.post('/analysis/run', {
        datasetId,
        treatmentVariable,
        outcomeVariable,
        confounders: cleanConfounders,
        method,
        timeVariable: timeVariable || null,
        patientIdColumn: patientIdColumn || null,
        parameters: params,
      });
      const created = res.data.analysis;
      toast.success(res.data.message);
      setAnalyses((prev) => [created, ...prev]);
      setActiveAnalysis(created);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Causal analysis failed.'));
    } finally {
      setRunning(false);
    }
  };

  const handleExport = async (format) => {
    if (!activeAnalysis) return;
    try {
      const res = await api.get(`/analysis/${activeAnalysis._id}/report/${format}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `causal_${activeAnalysis.method}_${activeAnalysis._id}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} report downloaded.`);
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to export ${format.toUpperCase()} report.`));
    }
  };

  const handleDeleteAnalysis = async (id) => {
    try {
      await api.delete(`/analysis/${id}`);
      const next = analyses.filter((a) => a._id !== id);
      setAnalyses(next);
      if (activeAnalysis?._id === id) setActiveAnalysis(next[0] || null);
      toast.success('Analysis record deleted.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete analysis.'));
    }
  };

  if (loadingInit) return <TableSkeleton rows={6} />;

  const res = activeAnalysis?.results;
  const ate = res?.estimands?.ate;
  const att = res?.estimands?.att;

  const groupChartData = res?.groupComparison
    ? [
        {
          stage: 'Unadjusted (Raw)',
          Treated: res.groupComparison.before?.treatedMean,
          Control: res.groupComparison.before?.controlMean,
        },
        {
          stage: 'Causal Adjusted',
          Treated: res.groupComparison.after?.treatedMean,
          Control: res.groupComparison.after?.controlMean,
        },
      ]
    : [];

  const balanceChartData = (res?.covariateBalance?.covariates || []).slice(0, 12).map((c) => ({
    covariate: c.covariate.length > 14 ? `${c.covariate.slice(0, 14)}…` : c.covariate,
    before: c.absSmdBefore,
    after: c.absSmdAfter,
  }));

  const didLineData = res?.didDiagnostics?.means
    ? [
        {
          period: 'Pre-Intervention',
          Treated: res.didDiagnostics.means.treatedPre,
          Control: res.didDiagnostics.means.controlPre,
          Counterfactual: res.didDiagnostics.means.treatedPre,
        },
        {
          period: 'Post-Intervention',
          Treated: res.didDiagnostics.means.treatedPost,
          Control: res.didDiagnostics.means.controlPost,
          Counterfactual: res.didDiagnostics.means.counterfactualTreatedPost,
        },
      ]
    : [];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Causal Inference Analysis Workbench
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure treatment, outcome, and confounding variables, run rigorous statistical estimators, and inspect diagnostics.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Configuration Form */}
        <form
          onSubmit={handleRunAnalysis}
          className="xl:col-span-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <Sliders className="w-4 h-4 text-teal-600" />
            Analysis Specification
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              1. Select Healthcare Dataset
            </label>
            <select
              value={datasetId}
              onChange={(e) => handleDatasetChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="">Choose dataset...</option>
              {datasets.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.datasetName} ({d.recordCount} rows)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              2. Causal Inference Method
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium"
            >
              {METHOD_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-teal-700 dark:text-teal-300 mt-1 leading-snug">
              {METHOD_HINTS[method]}
            </p>
          </div>

          {selectedDataset && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                    Treatment (Yes/No)
                  </label>
                  <p className="text-[10px] text-slate-400 mb-1">Intervention or drug (0/1)</p>
                  <select
                    value={treatmentVariable}
                    onChange={(e) => setTreatmentVariable(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    <option value="">Select...</option>
                    {selectedDataset.columnNames.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                    Outcome Variable
                  </label>
                  <p className="text-[10px] text-slate-400 mb-1">Health metric to measure</p>
                  <select
                    value={outcomeVariable}
                    onChange={(e) => setOutcomeVariable(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    <option value="">Select...</option>
                    {selectedDataset.columnNames.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              {method === 'did' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800">
                  <div>
                    <label className="block text-xs font-semibold text-sky-800 dark:text-sky-300 mb-1">
                      Time Period (Pre/Post)*
                    </label>
                    <select
                      value={timeVariable}
                      onChange={(e) => setTimeVariable(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="">Select period col...</option>
                      {selectedDataset.columnNames.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-sky-800 dark:text-sky-300 mb-1">
                      Cluster / Patient ID
                    </label>
                    <select
                      value={patientIdColumn}
                      onChange={(e) => setPatientIdColumn(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="">Optional...</option>
                      {selectedDataset.columnNames.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                  3. Confounding Variables ({confounders.length} selected)
                </label>
                <p className="text-[10px] text-slate-400 mb-1.5">
                  Baseline patient traits (age, starting labs) to balance before comparing groups.
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                  {selectedDataset.columnNames
                    .filter((c) => c !== treatmentVariable && c !== outcomeVariable && c !== patientIdColumn && c !== timeVariable)
                    .map((col) => {
                      const active = confounders.includes(col);
                      return (
                        <button
                          key={col}
                          type="button"
                          onClick={() => toggleConfounder(col)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                            active
                              ? 'bg-teal-600 text-white'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {col}
                        </button>
                      );
                    })}
                </div>
              </div>
            </>
          )}

          {/* Method Parameters */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-xs font-bold uppercase text-slate-500">Estimator Parameters</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Confidence Level</label>
                <select
                  value={params.ciLevel}
                  onChange={(e) => setParams({ ...params, ciLevel: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value={0.9}>90%</option>
                  <option value={0.95}>95%</option>
                  <option value={0.99}>99%</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1">95% = standard certainty range</p>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Missing Data</label>
                <select
                  value={params.missingStrategy}
                  onChange={(e) => setParams({ ...params, missingStrategy: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="drop">Complete Cases</option>
                  <option value="impute">Median/Mode Impute</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1">Drop blank rows vs. fill averages</p>
              </div>
            </div>

            {method === 'psm' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Caliper (SDs)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="2"
                    value={params.caliper}
                    onChange={(e) => setParams({ ...params, caliper: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Max difference allowed between twins</p>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Match Ratio (1:k)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={params.ratio}
                    onChange={(e) => setParams({ ...params, ratio: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Control matches per treated patient</p>
                </div>
              </div>
            )}

            {method === 'iptw' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pt-2">
                    <input
                      type="checkbox"
                      checked={params.stabilized}
                      onChange={(e) => setParams({ ...params, stabilized: e.target.checked })}
                    />
                    Stabilized Weights
                  </label>
                  <p className="text-[10px] text-slate-400 mt-1">Prevents extreme weight spikes</p>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Trim Quantile</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="0.1"
                    value={params.trimQuantile}
                    onChange={(e) => setParams({ ...params, trimQuantile: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Caps extreme outlier weights</p>
                </div>
              </div>
            )}

            {(method === 'doubly_robust' || method === 'causal_forest') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Cross-Fit Folds</label>
                  <input
                    type="number"
                    min="2"
                    max="10"
                    value={params.nFolds}
                    onChange={(e) => setParams({ ...params, nFolds: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Data splits to prevent overfitting</p>
                </div>
                {method === 'causal_forest' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Forest Trees</label>
                    <input
                      type="number"
                      step="25"
                      min="50"
                      max="300"
                      value={params.nTrees}
                      onChange={(e) => setParams({ ...params, nTrees: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Decision trees in ensemble</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={running}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-slate-900 to-teal-700 dark:from-teal-600 dark:to-sky-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition shadow-md"
          >
            <Play className="w-4 h-4" />
            {running ? 'Computing Causal Estimates...' : 'Run Analysis'}
          </button>

          {/* Past Analyses History List */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase">
              <History className="w-3.5 h-3.5" /> Saved Runs ({analyses.length})
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {analyses.map((a) => (
                <div
                  key={a._id}
                  onClick={() => setActiveAnalysis(a)}
                  className={`p-2.5 rounded-xl border text-xs cursor-pointer flex items-center justify-between gap-2 transition ${
                    activeAnalysis?._id === a._id
                      ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-teal-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white uppercase truncate">
                      {a.method.replace('_', ' ')}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{a.datasetName}</div>
                  </div>
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      handleDeleteAnalysis(a._id);
                    }}
                    className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                    title="Delete run"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Right Results View */}
        <div className="xl:col-span-8 space-y-6">
          {!activeAnalysis ? (
            <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <Info className="w-10 h-10 text-teal-600 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">No Analysis Selected</h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Configure your treatment, outcome, and confounders on the left and click &ldquo;Run Analysis&rdquo; to
                compute real statistical estimates.
              </p>
            </div>
          ) : (
            <>
              {/* Header & Exports */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase text-teal-600 dark:text-teal-400">
                    {res?.methodLabel || activeAnalysis.method}
                  </span>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeAnalysis.treatmentVariable} &rarr; {activeAnalysis.outcomeVariable}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Dataset: {activeAnalysis.datasetName} &bull; Analyzed N = {res?.sampleSize?.nTotal} (Treated:{' '}
                    {res?.sampleSize?.nTreated}, Control: {res?.sampleSize?.nControl}, Dropped:{' '}
                    {res?.sampleSize?.nDropped})
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleExport('pdf')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-90"
                  >
                    <FileDown className="w-4 h-4" /> PDF Report
                  </button>
                  <button
                    onClick={() => handleExport('csv')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FileDown className="w-4 h-4" /> CSV Results
                  </button>
                </div>
              </div>

              {/* Estimand Cards: ATE & ATT */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { key: 'ATE', data: ate, term: 'ATE' },
                  { key: 'ATT', data: att, term: 'ATT' },
                ].map(({ key, data, term }) => (
                  <div
                    key={key}
                    className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-slate-500">
                        <StatTooltip term={term} label={`${key} Estimate`} />
                      </span>
                      {data?.available ? (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            data.statSignificant
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {data.statSignificant ? 'Statistically Significant' : 'Not Significant'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          Unavailable
                        </span>
                      )}
                    </div>

                    {data?.available ? (
                      <>
                        <div className="text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                          {Number(data.estimate).toFixed(4)}
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                          <div>
                            <div className="text-slate-400">Std. Error</div>
                            <div className="font-mono font-semibold">{data.se ?? 'N/A'}</div>
                          </div>
                          <div>
                            <div className="text-slate-400">
                              <StatTooltip term="CI" label="Conf. Interval" />
                            </div>
                            <div className="font-mono font-semibold">
                              {data.ciLower !== null ? `[${data.ciLower.toFixed(3)}, ${data.ciUpper.toFixed(3)}]` : 'N/A'}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">
                              <StatTooltip term="PVALUE" label="P-Value" />
                            </div>
                            <div className="font-mono font-semibold">
                              {data.pValue !== null ? (data.pValue < 0.0001 ? '< 0.0001' : data.pValue.toFixed(4)) : 'N/A'}
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed pt-1">
                        {data?.unavailableReason || 'Not estimable under current model specification.'}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Plain-English Interpretation Box */}
              {(ate?.available || att?.available) && (
                <div className="p-4 sm:p-5 rounded-2xl bg-teal-50/80 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex items-start gap-3">
                  <Lightbulb className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-teal-950 dark:text-teal-100 leading-relaxed space-y-1">
                    <div className="font-bold text-teal-800 dark:text-teal-300 uppercase text-xs">
                      What Do These Results Mean? (Plain-English Summary)
                    </div>
                    <p>
                      After adjusting for {activeAnalysis.confounders?.length || 0} baseline confounder(s),{' '}
                      <strong>{activeAnalysis.treatmentVariable}</strong> is estimated to change{' '}
                      <strong>{activeAnalysis.outcomeVariable}</strong> by{' '}
                      <strong>
                        {(ate?.available ? ate.estimate : att.estimate) > 0 ? '+' : ''}
                        {Number(ate?.available ? ate.estimate : att.estimate).toFixed(3)}
                      </strong>{' '}
                      units on average (
                      {(ate?.available ? ate.statSignificant : att.statSignificant)
                        ? 'statistically significant — unlikely due to random chance'
                        : 'not statistically significant at the chosen confidence level'}
                      ).
                      {res?.groupComparison?.before && (
                        <>
                          {' '}
                          Before adjustment, the raw unadjusted group difference was{' '}
                          <strong>{res.groupComparison.before.rawDifference}</strong>.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              )}

              {/* Assumption & Diagnostic Warnings */}
              {res?.warnings?.length > 0 && (
                <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300 uppercase">
                    <AlertTriangle className="w-4 h-4" /> Diagnostic &amp; Assumption Checks
                  </div>
                  <ul className="text-xs text-amber-900 dark:text-amber-200 space-y-1 list-disc pl-5">
                    {res.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Before vs After Comparison + Propensity Score Distribution */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Before vs. After Adjustment (Mean Outcome)
                  </h3>
                  <p className="text-[11px] text-slate-500 mb-3">
                    Compares average outcome between Treated &amp; Control groups before vs. after removing confounding bias.
                  </p>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={groupChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                        <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Treated" fill="#0d9488" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Control" fill="#64748b" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {res?.propensityDiagnostics?.distributionBefore ? (
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        <StatTooltip term="PROPENSITY" label="Propensity Score Distribution (%)" />
                      </h3>
                      <span className="text-[11px] font-mono text-teal-600 dark:text-teal-400">
                        AUC = {res.propensityDiagnostics.auc}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mb-3">
                      Shows how well Treated &amp; Control patients overlap in treatment likelihood (more overlap = fairer comparison).
                    </p>
                    <div className="h-60">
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
                ) : res?.didDiagnostics ? (
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                      Difference-in-Differences Parallel Trends
                    </h3>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={didLineData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                          <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Line type="monotone" dataKey="Treated" stroke="#0d9488" strokeWidth={3} />
                          <Line type="monotone" dataKey="Control" stroke="#0284c7" strokeWidth={3} />
                          <Line
                            type="monotone"
                            dataKey="Counterfactual"
                            stroke="#94a3b8"
                            strokeDasharray="5 5"
                            strokeWidth={2}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Covariate Balance Love Plot */}
              {balanceChartData.length > 0 && (
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        <StatTooltip term="SMD" label="Covariate Balance (Absolute Standardized Mean Difference)" />
                      </h3>
                      <p className="text-xs text-slate-500">
                        Shorter bars mean fairer balance between groups (target &lt; 0.10 dashed line). Max |SMD| Before:{' '}
                        {res.covariateBalance.maxAbsSmdBefore}
                        {res.covariateBalance.maxAbsSmdAfter !== null &&
                          ` → After: ${res.covariateBalance.maxAbsSmdAfter} (${res.covariateBalance.balancedCountAfter}/${res.covariateBalance.totalCovariates} balanced < 0.10)`}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600">
                      <CheckCircle2 className="w-4 h-4" /> Target: |SMD| &lt; 0.10
                    </span>
                  </div>

                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={balanceChartData} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                        <XAxis type="number" tick={{ fontSize: 11 }} />
                        <YAxis type="category" dataKey="covariate" width={120} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <ReferenceLine x={0.1} stroke="#f59e0b" strokeDasharray="4 4" label="0.10" />
                        <Bar dataKey="before" name="|SMD| Before" fill="#f43f5e" radius={[0, 4, 4, 0]} />
                        {res.covariateBalance.maxAbsSmdAfter !== null && (
                          <Bar dataKey="after" name="|SMD| After" fill="#0d9488" radius={[0, 4, 4, 0]} />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Causal Forest Heterogeneity */}
              {res?.causalForestDiagnostics && (
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Causal Forest CATE Heterogeneity Drivers &amp; Quartiles
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                      <div className="text-slate-400">Min CATE</div>
                      <div className="font-mono font-bold text-sm">{res.causalForestDiagnostics.cateMin}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                      <div className="text-slate-400">Q25 / Median</div>
                      <div className="font-mono font-bold text-sm">
                        {res.causalForestDiagnostics.cateQ25} / {res.causalForestDiagnostics.cateMedian}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                      <div className="text-slate-400">Q75 / Max</div>
                      <div className="font-mono font-bold text-sm">
                        {res.causalForestDiagnostics.cateQ75} / {res.causalForestDiagnostics.cateMax}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                      <div className="text-slate-400">CATE Std. Dev.</div>
                      <div className="font-mono font-bold text-sm">{res.causalForestDiagnostics.cateStd}</div>
                    </div>
                  </div>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={res.causalForestDiagnostics.heterogeneityDrivers}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                        <XAxis dataKey="feature" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="importance" name="Effect Modifier Importance" fill="#0284c7" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
