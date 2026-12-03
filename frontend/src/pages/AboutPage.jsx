import { useState } from 'react';
import { motion } from 'framer-motion';
import { Scale, AlertTriangle, Target, Layers, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { ConfoundingDagInteractive } from '../components/ui/CausalIllustrations';

const comparisonRows = [
  { dimension: 'Treatment Assignment', rct: 'Randomized by study protocol', obs: 'Determined by clinician/patient decisions' },
  { dimension: 'Confounding Bias', rct: 'Balanced in expectation via randomization', obs: 'High risk of confounding by indication' },
  { dimension: 'External Validity', rct: 'Narrow eligibility criteria', obs: 'High real-world generalizability (EHRs)' },
  { dimension: 'Cost & Ethics', rct: 'Expensive; sometimes unethical to withhold care', obs: 'Leverages existing clinical registries safely' },
  { dimension: 'Required Methods', rct: 'Simple difference in group means', obs: 'PSM, IPTW, AIPW, DiD, Causal Forests' },
];

const concepts = [
  {
    icon: Target,
    title: 'Average Treatment Effect (ATE)',
    formula: 'ATE = E[Y(1) − Y(0)]',
    body: 'Measures the expected difference in health outcomes if the entire target population were assigned to treatment versus control. Ideal for public health policy decisions.',
  },
  {
    icon: Layers,
    title: 'Average Treatment Effect on the Treated (ATT)',
    formula: 'ATT = E[Y(1) − Y(0) | T = 1]',
    body: 'Measures the causal benefit specifically among patients who actually received the treatment. Crucial when treated patients have higher baseline risk.',
  },
  {
    icon: AlertTriangle,
    title: 'Confounding Variables',
    formula: 'X → T  and  X → Y',
    body: 'Pre-treatment clinical characteristics (e.g., age, diabetes, baseline LDL) that influence both the likelihood of receiving therapy and the clinical outcome.',
  },
  {
    icon: ShieldAlert,
    title: 'Selection Bias & Confounding by Indication',
    formula: 'P(T=1 | severe) > P(T=1 | mild)',
    body: 'In observational healthcare data, sicker patients are often prescribed intensive treatments more frequently, making unadjusted outcomes look artificially worse.',
  },
  {
    icon: Scale,
    title: 'Propensity Scores',
    formula: 'e(X) = P(T = 1 | X)',
    body: 'A balancing score summarizing all measured confounders into a single scalar probability between 0 and 1, enabling fair matching or inverse-probability weighting.',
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
          Causal Inference in Observational Healthcare Data
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Causal inference provides mathematical and statistical frameworks to answer counterfactual clinical questions:
          <em> &ldquo;How would patient outcomes have differed had they received an alternative therapy?&rdquo;</em> Unlike
          predictive machine learning, which estimates associations P(Y|T,X), causal inference targets interventional
          quantities P(Y|do(T),X).
        </p>
      </motion.div>

      {/* Interactive Confounding DAG */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Why Observational Healthcare Data Needs Causal Adjustment
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Electronic Health Records (EHRs), insurance claims, and hospital registries capture millions of diverse
            patients across routine clinical practice. However, unadjusted comparisons suffer from backdoor paths
            through confounders.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={() => setAdjustedDag(false)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition ${
                !adjustedDag
                  ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-950/50 dark:border-rose-700 dark:text-rose-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              Unadjusted (Confounded)
            </button>
            <button
              onClick={() => setAdjustedDag(true)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition ${
                adjustedDag
                  ? 'bg-teal-50 border-teal-400 text-teal-700 dark:bg-teal-950/50 dark:border-teal-600 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              Adjusted via PSM / IPTW / AIPW
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {adjustedDag
              ? 'Conditioning on or weighting by propensity scores blocks the backdoor confounding path X → T, isolating the direct causal effect T → Y.'
              : 'Without adjustment, Confounder X drives both Treatment T and Outcome Y, creating spurious correlation.'}
          </p>
        </div>
        <div className="lg:col-span-6">
          <ConfoundingDagInteractive adjusted={adjustedDag} />
        </div>
      </section>

      {/* Observational vs Experimental Studies */}
      <section className="space-y-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Experimental (RCT) vs. Observational Healthcare Studies
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Comparing Randomized Controlled Trials with real-world observational study designs.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Study Dimension</th>
                <th className="px-5 py-3.5 font-semibold">Experimental Study (RCT)</th>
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

      {/* Core Concepts Grid */}
      <section className="space-y-6">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Core Causal Inference Concepts</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {concepts.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.title}
                className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{c.title}</h3>
                <div className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg text-sky-700 dark:text-sky-300">
                  {c.formula}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{c.body}</p>
              </div>
            );
          })}

          <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-teal-800 text-white space-y-3">
            <CheckCircle2 className="w-8 h-8 text-teal-300" />
            <h3 className="text-base font-bold">Core Identification Assumptions</h3>
            <ul className="text-xs space-y-2 text-slate-200 leading-relaxed">
              <li><strong>1. Unconfoundedness:</strong> No unmeasured confounders remain once conditioning on X.</li>
              <li><strong>2. Positivity:</strong> Every patient profile has non-zero probability of either treatment.</li>
              <li><strong>3. SUTVA:</strong> No interference across patients and well-defined treatment versions.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
