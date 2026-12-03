import { useEffect, useState } from 'react';
import { BookOpen, Search, ExternalLink, Tag } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'concept', label: 'Causal Concepts' },
  { value: 'terminology', label: 'Healthcare Terminology' },
  { value: 'formula', label: 'Statistical Formulas' },
  { value: 'methodology', label: 'Methodology' },
  { value: 'reference', label: 'Academic References' },
];

export default function ResourcesPage() {
  const [resources, setResources] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    const fetchResources = async () => {
      setLoading(true);
      try {
        const res = await api.get('/public/resources', { params: { category, search } });
        setResources(res.data.resources || []);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load research resources.'));
      } finally {
        setLoading(false);
      }
    };
    const timer = setTimeout(fetchResources, 200);
    return () => clearTimeout(timer);
  }, [category, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
          Knowledge Library
        </span>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
          Research Resources &amp; Causal Reference Compendium
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Curated statistical formulas, healthcare observational research terminology, and foundational academic papers.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              onClick={() => setCategory(c.value)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                category === c.value
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search concepts, formulas..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : resources.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="font-semibold text-slate-700 dark:text-slate-200">No matching resources found.</p>
          <p className="text-xs text-slate-500">Try clearing your search or category filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {resources.map((item) => (
            <article
              key={item._id}
              className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                    {item.category}
                  </span>
                  {item.year && (
                    <span className="text-xs font-medium text-slate-500">
                      {item.authors ? `${item.authors} (${item.year})` : item.year}
                    </span>
                  )}
                </div>

                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{item.title}</h2>
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">{item.summary}</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.content}</p>

                {item.formula && (
                  <div className="p-3 rounded-xl bg-slate-900 text-sky-300 font-mono text-xs overflow-x-auto">
                    {item.formula}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(item.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-400"
                    >
                      <Tag className="w-3 h-3" /> {tag}
                    </span>
                  ))}
                </div>
                {item.externalUrl && (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    Read Paper <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
