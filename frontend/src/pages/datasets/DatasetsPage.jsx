import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Upload,
  Database,
  Search,
  Trash2,
  Download,
  Sparkles,
  FlaskConical,
  Save,
  GitCompare,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { TableSkeleton } from '../../components/ui/LoadingSkeleton';

export default function DatasetsPage() {
  const toast = useToast();
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // Upload state
  const [file, setFile] = useState(null);
  const [datasetName, setDatasetName] = useState('');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);

  // Selected dataset detail + preview
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState({ columns: [], rows: [], pagination: { page: 1, totalPages: 1, totalRows: 0 } });
  const [previewLoading, setPreviewLoading] = useState(false);
  const [rowSearch, setRowSearch] = useState('');
  const [filterCol, setFilterCol] = useState('');
  const [filterVal, setFilterVal] = useState('');
  const [page, setPage] = useState(1);

  // Variable role mapping
  const [mapping, setMapping] = useState({
    treatmentVariable: '',
    outcomeVariable: '',
    confounders: [],
    patientIdColumn: '',
    timeVariable: '',
  });
  const [savingMapping, setSavingMapping] = useState(false);

  // Dataset comparison
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');

  const fetchDatasets = async () => {
    setLoading(true);
    try {
      const res = await api.get('/datasets', { params: { search, fileType: typeFilter } });
      const list = res.data.datasets || [];
      setDatasets(list);
      if (list.length > 0 && !selected) {
        selectDataset(list[0]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch datasets.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchDatasets, 200);
    return () => clearTimeout(t);
  }, [search, typeFilter]);

  const selectDataset = (ds) => {
    setSelected(ds);
    setPage(1);
    setRowSearch('');
    setFilterCol('');
    setFilterVal('');
    setMapping({
      treatmentVariable: ds.variableMapping?.treatmentVariable || '',
      outcomeVariable: ds.variableMapping?.outcomeVariable || '',
      confounders: ds.variableMapping?.confounders || [],
      patientIdColumn: ds.variableMapping?.patientIdColumn || '',
      timeVariable: ds.variableMapping?.timeVariable || '',
    });
  };

  useEffect(() => {
    if (!selected) return;
    const loadPreview = async () => {
      setPreviewLoading(true);
      try {
        const res = await api.get(`/datasets/${selected._id}/preview`, {
          params: { page, limit: 15, search: rowSearch, filterCol, filterVal },
        });
        setPreview(res.data);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to preview dataset rows.'));
      } finally {
        setPreviewLoading(false);
      }
    };
    const t = setTimeout(loadPreview, 200);
    return () => clearTimeout(t);
  }, [selected?._id, page, rowSearch, filterCol, filterVal]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return toast.error('Please select a CSV or Excel file.');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (datasetName.trim()) formData.append('datasetName', datasetName.trim());
      if (description.trim()) formData.append('description', description.trim());

      const res = await api.post('/datasets/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data.message);
      setFile(null);
      setDatasetName('');
      setDescription('');
      await fetchDatasets();
      selectDataset(res.data.dataset);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Dataset upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const handleLoadSamples = async () => {
    setSeedingSample(true);
    try {
      const res = await api.post('/datasets/sample');
      toast.success(res.data.message);
      await fetchDatasets();
      if (res.data.datasets?.[0]) {
        selectDataset(res.data.datasets[0]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load sample datasets.'));
    } finally {
      setSeedingSample(false);
    }
  };

  const handleSaveMapping = async () => {
    if (!selected) return;
    setSavingMapping(true);
    try {
      const res = await api.put(`/datasets/${selected._id}/variables`, mapping);
      toast.success(res.data.message);
      setSelected(res.data.dataset);
      setDatasets((prev) => prev.map((d) => (d._id === res.data.dataset._id ? res.data.dataset : d)));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save variable roles.'));
    } finally {
      setSavingMapping(false);
    }
  };

  const toggleConfounder = (col) => {
    setMapping((prev) => {
      const exists = prev.confounders.includes(col);
      return {
        ...prev,
        confounders: exists ? prev.confounders.filter((c) => c !== col) : [...prev.confounders, col],
      };
    });
  };

  const handleDownload = async (ds) => {
    try {
      const res = await api.get(`/datasets/${ds._id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = ds.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Download failed.'));
    }
  };

  const handleDelete = async (ds) => {
    if (!window.confirm(`Delete dataset "${ds.datasetName}" and its associated analyses?`)) return;
    try {
      await api.delete(`/datasets/${ds._id}`);
      toast.success('Dataset deleted.');
      const nextList = datasets.filter((d) => d._id !== ds._id);
      setDatasets(nextList);
      if (selected?._id === ds._id) {
        setSelected(nextList[0] || null);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Delete failed.'));
    }
  };

  const dsA = datasets.find((d) => d._id === compareA);
  const dsB = datasets.find((d) => d._id === compareB);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Healthcare Dataset Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Upload synthetic or de-identified CSV/Excel cohorts, inspect missingness &amp; statistics, and map causal variables.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {datasets.length >= 2 && (
            <button
              onClick={() => {
                setCompareA(datasets[0]._id);
                setCompareB(datasets[1]._id);
                setCompareOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <GitCompare className="w-4 h-4 text-sky-600" />
              Compare Datasets
            </button>
          )}
          <button
            onClick={handleLoadSamples}
            disabled={seedingSample}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow transition disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {seedingSample ? 'Loading Samples...' : 'Load Sample Healthcare Cohorts'}
          </button>
        </div>
      </div>

      {/* Upload + Dataset List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Card */}
        <form
          onSubmit={handleUpload}
          className="lg:col-span-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm">
            <Upload className="w-4 h-4 text-teal-600" />
            Upload Observational Dataset
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Dataset Name
            </label>
            <input
              type="text"
              value={datasetName}
              onChange={(e) => setDatasetName(e.target.value)}
              placeholder="e.g., Hypertension Cohort 2026"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief cohort description..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              CSV or Excel File (.csv, .xlsx, .xls)
            </label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 dark:file:bg-teal-950 dark:file:text-teal-300"
            />
          </div>

          <button
            type="submit"
            disabled={uploading || !file}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-slate-900 to-teal-700 dark:from-teal-600 dark:to-sky-600 text-white text-xs font-semibold disabled:opacity-50 transition"
          >
            {uploading ? 'Profiling & Saving...' : 'Upload & Profile Dataset'}
          </button>
        </form>

        {/* Dataset Directory */}
        <div className="lg:col-span-8 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search datasets..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="">All Formats</option>
              <option value="csv">CSV</option>
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="xls">Excel (.xls)</option>
            </select>
          </div>

          {loading ? (
            <TableSkeleton rows={3} />
          ) : datasets.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-slate-500">
              <FileSpreadsheet className="w-10 h-10 mx-auto opacity-50" />
              <p className="text-sm font-medium">No datasets found.</p>
              <p className="text-xs">Upload a CSV/Excel file or click &ldquo;Load Sample Healthcare Cohorts&rdquo; above.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
              {datasets.map((ds) => {
                const active = selected?._id === ds._id;
                return (
                  <div
                    key={ds._id}
                    onClick={() => selectDataset(ds)}
                    className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between gap-2 ${
                      active
                        ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-teal-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {ds.datasetName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{ds.fileName}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                        {ds.fileType}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span>
                        {ds.recordCount} rows &bull; {ds.columnNames?.length || 0} cols
                      </span>
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleDownload(ds)}
                          className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700"
                          title="Download dataset"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(ds)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Delete dataset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Selected Dataset Workspace: Variable Role Mapper, Statistics, Preview */}
      {selected && (
        <div className="space-y-6">
          {/* Variable Mapper */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Variable Roles: {selected.datasetName}
                </h2>
                <p className="text-xs text-slate-500">
                  Completeness: {selected.completenessPct}% &bull; Missing cells: {selected.totalMissingCells}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleSaveMapping}
                  disabled={savingMapping}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingMapping ? 'Saving...' : 'Save Variable Roles'}
                </button>
                <Link
                  to={`/analysis?datasetId=${selected._id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  Analyze This Dataset
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Treatment Variable (Binary)
                </label>
                <select
                  value={mapping.treatmentVariable}
                  onChange={(e) => setMapping({ ...mapping, treatmentVariable: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  <option value="">Select column...</option>
                  {selected.columnNames.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Outcome Variable
                </label>
                <select
                  value={mapping.outcomeVariable}
                  onChange={(e) => setMapping({ ...mapping, outcomeVariable: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  <option value="">Select column...</option>
                  {selected.columnNames.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Patient ID Column (Optional)
                </label>
                <select
                  value={mapping.patientIdColumn}
                  onChange={(e) => setMapping({ ...mapping, patientIdColumn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  <option value="">None</option>
                  {selected.columnNames.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Time Period Column (For DiD)
                </label>
                <select
                  value={mapping.timeVariable}
                  onChange={(e) => setMapping({ ...mapping, timeVariable: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  <option value="">None</option>
                  {selected.columnNames.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                Confounding Variables ({mapping.confounders.length} selected)
              </label>
              <div className="flex flex-wrap gap-2">
                {selected.columnNames
                  .filter(
                    (c) =>
                      c !== mapping.treatmentVariable &&
                      c !== mapping.outcomeVariable &&
                      c !== mapping.patientIdColumn &&
                      c !== mapping.timeVariable
                  )
                  .map((col) => {
                    const checked = mapping.confounders.includes(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => toggleConfounder(col)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                          checked
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {col}
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>

          {/* Descriptive Statistics & Missing Values */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Column Profiles, Missing Values &amp; Descriptive Statistics
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Column</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Missing</th>
                    <th className="px-3 py-2.5">Unique</th>
                    <th className="px-3 py-2.5">Mean (SD)</th>
                    <th className="px-3 py-2.5">Min / Median / Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(selected.columnProfiles || []).map((col) => (
                    <tr key={col.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{col.name}</td>
                      <td className="px-3 py-2.5">
                        <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                          {col.inferredType}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {col.missingCount} ({col.missingPct}%)
                      </td>
                      <td className="px-3 py-2.5">{col.uniqueCount}</td>
                      <td className="px-3 py-2.5 font-mono">
                        {col.stats ? `${col.stats.mean} (${col.stats.std})` : 'Categorical'}
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {col.stats ? `${col.stats.min} / ${col.stats.median} / ${col.stats.max}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Data Preview with Search & Filter */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Interactive Dataset Preview ({preview.pagination?.totalRows ?? 0} matching records)
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={rowSearch}
                  onChange={(e) => {
                    setRowSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global row search..."
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <select
                  value={filterCol}
                  onChange={(e) => setFilterCol(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">Filter column...</option>
                  {selected.columnNames.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {filterCol && (
                  <input
                    type="text"
                    value={filterVal}
                    onChange={(e) => {
                      setFilterVal(e.target.value);
                      setPage(1);
                    }}
                    placeholder={`Match ${filterCol}...`}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                )}
              </div>
            </div>

            {previewLoading ? (
              <TableSkeleton rows={4} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-white">
                    <tr>
                      {(preview.columns || []).map((c) => (
                        <th key={c} className="px-3 py-2.5 whitespace-nowrap font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(preview.rows || []).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        {(preview.columns || []).map((c) => (
                          <td key={c} className="px-3 py-2 whitespace-nowrap font-mono">
                            {row[c] === null || row[c] === '' ? (
                              <span className="text-rose-500 italic">NA</span>
                            ) : (
                              String(row[c])
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
              <span>
                Page {preview.pagination?.page || 1} of {preview.pagination?.totalPages || 1}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= (preview.pagination?.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dataset Comparison Modal */}
      {compareOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-3xl w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GitCompare className="w-5 h-5 text-teal-600" /> Side-by-Side Dataset Comparison
              </h3>
              <button onClick={() => setCompareOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {datasets.map((d) => (
                  <option key={d._id} value={d._id}>{d.datasetName}</option>
                ))}
              </select>
              <select
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {datasets.map((d) => (
                  <option key={d._id} value={d._id}>{d.datasetName}</option>
                ))}
              </select>
            </div>

            {dsA && dsB && (
              <div className="grid grid-cols-2 gap-4 text-xs">
                {[dsA, dsB].map((d) => (
                  <div key={d._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-2">
                    <div className="font-bold text-sm text-slate-900 dark:text-white">{d.datasetName}</div>
                    <div>Records: <strong>{d.recordCount}</strong></div>
                    <div>Columns: <strong>{d.columnNames.length}</strong></div>
                    <div>Completeness: <strong>{d.completenessPct}%</strong></div>
                    <div>Missing Cells: <strong>{d.totalMissingCells}</strong></div>
                    <div className="pt-1 text-slate-500">
                      Cols: {d.columnNames.join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
