import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Database,
  FlaskConical,
  BarChart3,
  ShieldCheck,
  GitBranch,
  FileSpreadsheet,
  Sparkles,
  CheckCircle2,
  Stethoscope,
} from 'lucide-react';
import { HeroCausalDiagram } from '../components/ui/CausalIllustrations';
import { useAuth } from '../context/AuthContext';

const features = [
  {
    icon: FlaskConical,
    title: '6 Causal Estimators',
    desc: 'Run real Python-computed PSM, IPTW, Regression Adjustment, Doubly Robust (AIPW), DiD, and Causal Forests.',
  },
  {
    icon: Database,
    title: 'Clinical Dataset Profiler',
    desc: 'Upload CSV/Excel cohorts, inspect missingness, descriptive statistics, and map treatment & confounders.',
  },
  {
    icon: BarChart3,
    title: 'Balance & Propensity Diagnostics',
    desc: 'Interactive Love plots (SMD before/after), propensity overlap histograms, and group outcome comparisons.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Publication-Ready Exports',
    desc: 'Generate downloadable PDF and CSV statistical reports with confidence intervals, p-values, and diagnostics.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Research Architecture',
    desc: 'MongoDB Atlas persistence, JWT authentication, Gmail OTP verification, and role-based Admin governance.',
  },
  {
    icon: GitBranch,
    title: 'Assumption Guardrails',
    desc: 'Automatic positivity/common-support checks and clear reporting when an estimand or assumption is unmet.',
  },
];

const methodsSummary = [
  { name: 'Propensity Score Matching (PSM)', tag: 'ATT & ATE', desc: 'Pairs treated & control patients with similar baseline treatment probability e(X).' },
  { name: 'Inverse Probability Weighting (IPTW)', tag: 'Pseudo-Population', desc: 'Reweights observational cohorts by inverse propensity to remove measured confounding.' },
  { name: 'Regression Adjustment', tag: 'G-Computation', desc: 'Models conditional expected outcomes μ₁(X) and μ₀(X) across patient covariates.' },
  { name: 'Doubly Robust (AIPW)', tag: 'Dual Protection', desc: 'Consistent if either the propensity model or outcome model is correctly specified.' },
  { name: 'Difference-in-Differences (DiD)', tag: 'Longitudinal ATT', desc: 'Compares pre/post outcome trajectories between treated and comparison cohorts.' },
  { name: 'Causal Forests', tag: 'Heterogeneous CATE', desc: 'Orthogonalized random forest uncovering patient-level treatment effect heterogeneity.' },
];

export default function HomePage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-b from-white via-sky-50/50 to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-semibold tracking-wide uppercase">
              <Stethoscope className="w-3.5 h-3.5" />
              Observational Healthcare Analytics Platform
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
              CAUSAL INFERENCE METHODS FOR ESTIMATING TREATMENT EFFECTS IN OBSERVATIONAL HEALTHCARE DATA
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Move beyond correlation in Electronic Health Records and clinical registries. Estimate unbiased Average
              Treatment Effects (ATE &amp; ATT), verify covariate balance, and inspect treatment heterogeneity with
              rigorous statistical computing.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to={isAuthenticated ? '/analysis' : '/register'}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-slate-900 to-teal-700 dark:from-teal-500 dark:to-sky-600 text-white shadow-lg shadow-teal-600/20 hover:scale-[1.02] transition"
              >
                {isAuthenticated ? 'Launch Causal Workbench' : 'Start Research Workspace'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/methodology"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Explore Methodology
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 max-w-lg">
              <div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white">6</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Causal Estimators</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-teal-600 dark:text-teal-400">Python</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Statsmodels &amp; Sklearn</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-sky-600 dark:text-sky-400">PDF/CSV</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Research Reports</div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <HeroCausalDiagram />
          </motion.div>
        </div>
      </section>

      {/* Treatment Effect Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
              Why Causal Inference?
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Correcting Confounding Bias in Real-World Clinical Evidence
            </h2>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              In real-world clinical settings, treatments are not assigned by coin flip—physicians prescribe therapies
              based on age, disease severity, and comorbidities. Naive outcome comparisons mix true drug efficacy with
              baseline patient differences.
            </p>
            <div className="space-y-2.5 pt-2">
              {[
                'Average Treatment Effect (ATE): Population-wide counterfactual difference E[Y(1) − Y(0)].',
                'Average Treatment Effect on the Treated (ATT): Impact specifically on patients who received therapy.',
                'Covariate Balance Verification: Standardized Mean Differences (|SMD| < 0.10) confirm bias removal.',
              ].map((pt) => (
                <div key={pt} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="text-xs font-bold uppercase text-sky-600 dark:text-sky-400 mb-2">Estimand 01</div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">ATE (Population)</h3>
              <p className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg text-teal-700 dark:text-teal-300 mb-3">
                ATE = E[Y(1) − Y(0)]
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Answers: &ldquo;What would happen if every eligible patient in the cohort received the treatment vs. control?&rdquo;
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="text-xs font-bold uppercase text-teal-600 dark:text-teal-400 mb-2">Estimand 02</div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">ATT (Treated Cohort)</h3>
              <p className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg text-sky-700 dark:text-sky-300 mb-3">
                ATT = E[Y(1) − Y(0) | T = 1]
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Answers: &ldquo;Did the clinical intervention benefit the patients who actually received it?&rdquo;
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section className="bg-white dark:bg-slate-900/50 border-y border-slate-200 dark:border-slate-800 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
              Platform Capabilities
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-2">
              End-to-End Observational Research Architecture
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, idx) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.05 }}
                  className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600 transition group"
                >
                  <div className="w-11 h-11 rounded-xl bg-teal-600/10 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-4 group-hover:scale-105 transition">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">{f.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Research Methodology Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
              Statistical Estimators
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
              Implemented Causal Inference Methods
            </h2>
          </div>
          <Link
            to="/methodology"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 dark:text-teal-400 hover:underline"
          >
            View Formulas &amp; Examples
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {methodsSummary.map((m) => (
            <div
              key={m.name}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between"
            >
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300 mb-3">
                  {m.tag}
                </span>
                <h3 className="font-bold text-slate-900 dark:text-white mb-1.5">{m.name}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{m.desc}</p>
              </div>
              <Link
                to="/methodology"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                Inspect specification <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-teal-800 p-8 sm:p-12 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 uppercase tracking-wider">
              <Sparkles className="w-4 h-4" /> Ready to Analyze Observational Cohorts
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Test Synthetic Healthcare Cohorts or Upload Your Own De-Identified CSV/Excel Data
            </h2>
            <p className="text-sm text-slate-300">
              Includes pre-built synthetic Cardiovascular Statin and Diabetes DiD cohorts for immediate benchmarking.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to={isAuthenticated ? '/datasets' : '/register'}
              className="px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm transition shadow-lg"
            >
              {isAuthenticated ? 'Manage Datasets' : 'Create Free Account'}
            </Link>
            <Link
              to="/about"
              className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition border border-white/20"
            >
              Learn Causal Theory
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
