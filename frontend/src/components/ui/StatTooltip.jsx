import { useState } from 'react';
import { HelpCircle } from 'lucide-react';

const DEFINITIONS = {
  ATE: 'Average Treatment Effect: Expected difference in outcomes if the entire population received treatment versus control.',
  ATT: 'Average Treatment Effect on the Treated: Expected causal effect specifically among patients who actually received the treatment.',
  SMD: 'Standardized Mean Difference: Scale-free covariate imbalance metric. Values with |SMD| < 0.10 indicate strong balance.',
  PSM: 'Propensity Score Matching: Pairs treated and control patients with similar predicted probability of treatment e(X).',
  IPTW: 'Inverse Probability of Treatment Weighting: Reweights individuals by 1/e(X) or 1/(1-e(X)) to create a pseudo-population free of measured confounding.',
  AIPW: 'Doubly Robust (AIPW): Combines propensity weighting and outcome modeling; remains consistent if either model is correctly specified.',
  DiD: 'Difference-in-Differences: Estimates ATT from longitudinal pre/post changes between treated and comparison cohorts under parallel trends.',
  CATE: 'Conditional Average Treatment Effect: Subgroup-specific treatment effect τ(X) estimated by Causal Forests.',
  CI: 'Confidence Interval: Range of plausible values for the true treatment effect at the chosen confidence level (e.g. 95%).',
  PVALUE: 'P-Value: Probability of observing an effect as extreme as the estimate if the true causal effect were zero.',
  PROPENSITY: 'Propensity Score e(X) = P(T=1|X): Probability of receiving treatment given observed baseline clinical covariates.',
};

export default function StatTooltip({ term, label }) {
  const [open, setOpen] = useState(false);
  const text = DEFINITIONS[term?.toUpperCase()] || DEFINITIONS[term] || '';
  if (!text) return <span>{label || term}</span>;

  return (
    <span
      className="relative inline-flex items-center gap-1 cursor-help"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={() => setOpen((o) => !o)}
    >
      <span>{label || term}</span>
      <HelpCircle className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-2.5 rounded-lg bg-slate-900 text-slate-100 text-xs font-normal leading-relaxed shadow-xl z-40 border border-slate-700 pointer-events-none">
          {text}
        </span>
      )}
    </span>
  );
}
