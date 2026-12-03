import { useState } from 'react';
import { motion } from 'framer-motion';
import { Scale, AlertTriangle, Target, Layers, ShieldAlert, CheckCircle2, Lightbulb } from 'lucide-react';
import { ConfoundingDagInteractive } from '../components/ui/CausalIllustrations';

const comparisonRows = [
  {
    dimension: 'Who gets the treatment?',
    rct: 'Chosen randomly (like flipping a coin) by researchers',
    obs: 'Chosen by doctors and patients in real-life clinics',
  },
  {
    dimension: 'Are both groups equal at the start?',
    rct: 'Yes — randomization balances age and health automatically',
    obs: 'Usually No — sicker patients often get the stronger medicine',
  },
  {
    dimension: 'Real-world usefulness',
    rct: 'Strict eligibility rules; excludes many everyday patients',
    obs: 'Reflects real, diverse patients from hospitals & EHRs',
  },
  {
    dimension: 'Cost & Ethics',
    rct: 'Very expensive; sometimes unethical to give a placebo',
    obs: 'Uses existing hospital data safely and affordably',
  },
  {
    dimension: 'How we analyze it',
    rct: 'Simple difference in group averages works',
    obs: 'Needs Causal Inference (PSM, IPTW, AIPW, DiD, Causal Forests)',
  },
];

const concepts = [
  {
    icon: Target,
    title: 'Average Treatment Effect (ATE)',
    plain: 'What is the average benefit if EVERYONE received the treatment vs. if NO ONE received it?',
    formula: 'ATE = E[Y(1) − Y(0)]',
    formulaExplain: 'E[...] = average across all patients; Y(1) = outcome if treated; Y(0) = outcome if untreated.',
    example: 'Useful for national health guidelines: "Should we recommend statins for all eligible adults?"',
  },
  {
    icon: Layers,
    title: 'Average Treatment Effect on the Treated (ATT)',
    plain: 'Did the treatment actually help the specific group of patients who received it?',
    formula: 'ATT = E[Y(1) − Y(0) | T = 1]',
    formulaExplain: '"| T = 1" means we only average over patients who received the treatment (T = 1).',
    example: 'Useful for evaluating a clinic program: "Did enrolled diabetes patients improve their HbA1c?"',
  },
  {
    icon: AlertTriangle,
    title: 'Confounding Variables',
    plain: 'Hidden "third factors" (like age or baseline illness) that affect BOTH who gets treated AND their outcome.',
    formula: 'X → T  and  X → Y',
    formulaExplain: 'X = confounder (e.g., age), T = treatment, Y = outcome. Arrows show X influences both.',
    example: 'Older patients (X) are more likely to get statins (T) AND also have higher heart risk (Y).',
  },
  {
    icon: ShieldAlert,
    title: 'Selection Bias & Confounding by Indication',
    plain: 'Because doctors give intensive care to sicker patients, treated patients start off worse than untreated ones.',
    formula: 'P(T=1 | severe) > P(T=1 | mild)',
    formulaExplain: 'P(T=1 | severe) = chance a severely ill patient receives treatment; higher than for mild patients.',
    example: 'Without adjustment, a life-saving ICU drug can look harmful simply because only critical patients got it.',
  },
  {
    icon: Scale,
    title: 'Propensity Scores',
    plain: 'A single score (0% to 100%) showing how likely a patient was to receive the treatment given their health profile.',
    formula: 'e(X) = P(T = 1 | X)',
    formulaExplain: 'e(X) is a probability from 0 to 1 computed from baseline traits X (age, blood pressure, diabetes, etc.).',
    example: 'Two patients with e(X) = 0.72—one treated, one untreated—make a fair comparison pair!',
  },
];

export default function AboutPage() {
  const [adjustedDag, setAdjustedDag] = useState(false);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl space-y-4">
        <span className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
          About the Research Project
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
          Causal Inference Made Clear for Healthcare Data
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Regular statistics tells us <em>what happened together</em> (correlation). <strong>Causal Inference</strong>{' '}
          goes one step further to answer: <em>&ldquo;Did the medicine or program actually cause the improvement, or were
          the treated patients simply different to begin with?&rdquo;</em>
        </p>
      </motion.div>

      {/* Interactive Confounding DAG */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Visualizing Confounding: Why We Adjust Patient Data
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Click the two buttons below to see what happens when we compare groups <strong>without adjustment</strong>{' '}
            versus <strong>after causal adjustment</strong>.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => setAdjustedDag(false)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition ${
                !adjustedDag
                  ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-950/50 dark:border-rose-700 dark:text-rose-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              1. Before Adjustment (Biased)
            </button>
            <button
              onClick={() => setAdjustedDag(true)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition ${
                adjustedDag
                  ? 'bg-teal-50 border-teal-400 text-teal-700 dark:bg-teal-950/50 dark:border-teal-600 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              2. After Adjustment (Fair Comparison)
            </button>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {adjustedDag
              ? 'With matching or weighting (PSM/IPTW/AIPW), the red bias paths from Confounder (X) are blocked—leaving only the true treatment effect from Treatment (T) to Outcome (Y).'
              : 'Without adjustment, Confounder (X) creates a misleading "backdoor" link between Treatment (T) and Outcome (Y), distorting the result.'}
          </div>
        </div>
        <div className="lg:col-span-6">
          <ConfoundingDagInteractive adjusted={adjustedDag} />
        </div>
      </section>

      {/* Observational vs Experimental Studies */}
      <section className="space-y-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Clinical Trials (RCTs) vs. Observational Hospital Data
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Why observational healthcare data is essential—and why it requires special causal methods.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Question</th>
                <th className="px-5 py-3.5 font-semibold">Randomized Clinical Trial (RCT)</th>
                <th className="px-5 py-3.5 font-semibold">Observational Healthcare Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {comparisonRows.map((row) => (
                <tr key={row.dimension} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">{row.dimension}</td>
                  <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">{row.rct}</td>
                  <td className="px-5 py-3.5 text-teal-700 dark:text-teal-300 font-medium">{row.obs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Core Concepts Grid with Plain-English & Symbol Explanations */}
      <section className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Key Terms &amp; What Each Formula Means
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Every concept includes a plain-English explanation, a symbol-by-symbol formula guide, and a clinical example.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {concepts.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.title}
                className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{c.title}</h3>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{c.plain}</p>

                  <div className="bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl space-y-1">
                    <div className="font-mono text-xs text-sky-700 dark:text-sky-300 font-semibold">{c.formula}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      <strong>What it says:</strong> {c.formulaExplain}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2 text-xs text-teal-700 dark:text-teal-300">
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{c.example}</span>
                </div>
              </div>
            );
          })}

          <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-teal-800 text-white space-y-3">
            <CheckCircle2 className="w-8 h-8 text-teal-300" />
            <h3 className="text-base font-bold">3 Rules for Valid Causal Results</h3>
            <ul className="text-xs space-y-2.5 text-slate-200 leading-relaxed">
              <li>
                <strong>1. No Hidden Confounders (Unconfoundedness):</strong> All major reasons a doctor chose the
                treatment are recorded in your columns (like age, labs, comorbidities).
              </li>
              <li>
                <strong>2. Overlap (Positivity):</strong> Both treated and untreated groups include similar kinds of
                patients (you can compare like with like).
              </li>
              <li>
                <strong>3. Consistency (SUTVA):</strong> One patient&rsquo;s treatment does not accidentally affect
                another patient&rsquo;s health outcome.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
