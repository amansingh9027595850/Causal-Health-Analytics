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
  Lightbulb,
} from 'lucide-react';
import { HeroCausalDiagram } from '../components/ui/CausalIllustrations';
import { useAuth } from '../context/AuthContext';

const features = [
  {
    icon: FlaskConical,
    title: '6 Causal Estimators',
    desc: 'Compare 6 statistical & machine-learning methods that separate true treatment effects from background patient differences.',
  },
  {
    icon: Database,
    title: 'Easy CSV & Excel Upload',
    desc: 'Upload your healthcare spreadsheet, check missing values, and let the platform auto-suggest Treatment, Outcome, and Confounders.',
  },
  {
    icon: BarChart3,
    title: 'Clear Before & After Charts',
    desc: 'See how fair the comparison groups become after adjustment using simple overlap charts and balance plots.',
  },
  {
    icon: FileSpreadsheet,
    title: 'One-Click PDF & CSV Reports',
    desc: 'Download clean summary reports with treatment effect estimates, confidence intervals, and plain-language diagnostics.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Research Platform',
    desc: 'MongoDB Atlas cloud persistence, JWT login, Gmail OTP verification, and full Admin control panel.',
  },
  {
    icon: GitBranch,
    title: 'Built-In Safety Checks',
    desc: 'Automatically warns you if groups do not overlap well or if a required variable (like Time Period for DiD) is missing.',
  },
];

const methodsSummary = [
  {
    name: 'Propensity Score Matching (PSM)',
    tag: 'Find Clinical Twins',
    desc: 'Pairs each treated patient with a similar untreated patient (same age, risk, baseline labs) to create a fair apples-to-apples comparison.',
  },
  {
    name: 'Inverse Probability Weighting (IPTW)',
    tag: 'Rebalance Groups',
    desc: 'Keeps every patient in the dataset by giving rare/underrepresented patients higher statistical weight so both groups look balanced.',
  },
  {
    name: 'Regression Adjustment',
    tag: 'Predict Counterfactuals',
    desc: 'Builds outcome models to predict what each patient’s result would look like both with and without the treatment.',
  },
  {
    name: 'Doubly Robust (AIPW)',
    tag: 'Double Safety Net',
    desc: 'Combines weighting and outcome prediction—staying accurate as long as at least one of the two models is right.',
  },
  {
    name: 'Difference-in-Differences (DiD)',
    tag: 'Before vs. After Time',
    desc: 'Tracks patients before and after a clinic program launches and compares their change against a non-participating clinic.',
  },
  {
    name: 'Causal Forests',
    tag: 'Who Benefits Most?',
    desc: 'Uses machine learning trees to discover which patient subgroups (e.g., older vs. younger) get a stronger or weaker benefit.',
  },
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
              In real hospitals, sicker patients often receive stronger medicines—so simply comparing averages gives the
              wrong answer. CausalHealth removes that bias so you can measure the <strong>true effect</strong> of a
              treatment from real-world patient records.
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
                Explore Methodology (Simple Guide)
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 max-w-lg">
              <div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white">6</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Causal Methods</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-teal-600 dark:text-teal-400">Python</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Real Statistical Engine</div>
              </div>
              <div>
                <div className="text-xl font-extrabold text-sky-600 dark:text-sky-400">PDF/CSV</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Downloadable Reports</div>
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

      {/* Treatment Effect Overview (Plain English + Formulas) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
              Simple Explanation
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Why Simple Averages Mislead Us in Healthcare
            </h2>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Suppose a clinic gives a new diabetes program mostly to patients with very high blood sugar. If you only
              compare average blood sugar at the end, the program might look ineffective simply because those patients
              started out much sicker!
            </p>
            <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-teal-900 dark:text-teal-200 leading-relaxed">
                <strong>What Causal Inference Does:</strong> It adjusts for baseline differences (age, initial labs,
                comorbidities) so we compare <em>similar</em> treated and untreated patients fairly.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              {[
                'ATE (Overall Effect): What happens if everyone in the dataset receives the treatment vs. no one.',
                'ATT (Effect on Treated): Did the treatment help the specific patients who actually received it?',
                'Balance Check (|SMD| < 0.10): Confirms both groups are now similar in age, risk, and baseline health.',
              ].map((pt) => (
                <div key={pt} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <div className="text-xs font-bold uppercase text-sky-600 dark:text-sky-400">Metric 01 &bull; Whole Population</div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">ATE (Average Treatment Effect)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong>In plain English:</strong> The average benefit if we gave this treatment to <em>every</em>{' '}
                patient in our dataset compared to giving it to nobody.
              </p>
              <div className="bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg space-y-1">
                <div className="font-mono text-xs text-teal-700 dark:text-teal-300 font-semibold">ATE = E[Y(1) − Y(0)]</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Y(1) = outcome with treatment; Y(0) = outcome without treatment
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <div className="text-xs font-bold uppercase text-teal-600 dark:text-teal-400">Metric 02 &bull; Treated Group</div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">ATT (Effect on the Treated)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong>In plain English:</strong> The average benefit specifically for the patients who{' '}
                <em>actually received</em> the treatment (T = 1).
              </p>
              <div className="bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg space-y-1">
                <div className="font-mono text-xs text-sky-700 dark:text-sky-300 font-semibold">
                  ATT = E[Y(1) − Y(0) | T = 1]
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  &ldquo;| T = 1&rdquo; means &ldquo;only among treated patients&rdquo;
                </div>
              </div>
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
              Designed for Both Researchers &amp; First-Time Users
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
              How We Estimate Treatment Effects
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
              6 Causal Inference Methods Explained Simply
            </h2>
          </div>
          <Link
            to="/methodology"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 dark:text-teal-400 hover:underline"
          >
            See Formulas &amp; Step-by-Step Guides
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
                Read simple guide &amp; formula <ArrowRight className="w-3.5 h-3.5" />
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
              <Sparkles className="w-4 h-4" /> Try It in 60 Seconds
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Test Built-In Sample Healthcare Cohorts or Upload Your Own CSV/Excel File
            </h2>
            <p className="text-sm text-slate-300">
              Includes pre-built synthetic Cardiovascular Statin and Diabetes Telehealth cohorts so you can run analyses
              immediately without needing to prepare your own file.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to={isAuthenticated ? '/datasets' : '/register'}
              className="px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm transition shadow-lg"
            >
              {isAuthenticated ? 'Go to Datasets' : 'Create Free Account'}
            </Link>
            <Link
              to="/about"
              className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition border border-white/20"
            >
              Learn the Basics
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
