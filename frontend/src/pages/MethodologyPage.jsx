import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, AlertCircle, ArrowRight, Stethoscope, Workflow } from 'lucide-react';

const METHODS = [
  {
    id: 'psm',
    name: 'Propensity Score Matching (PSM)',
    short: 'Matching',
    description:
      'Pairs treated patients with untreated control patients who share nearly identical propensity scores e(X) = P(T=1|X), mimicking a randomized cohort within matched pairs.',
    howItWorks: [
      'Estimate propensity score e(X) via logistic regression of treatment T on confounders X.',
      'Transform scores to logit(e(X)) and enforce a caliper (e.g., 0.2 × SD of logit PS).',
      'Match each treated patient to nearest control neighbor(s) within the caliper.',
      'Verify covariate balance using Standardized Mean Differences (|SMD| < 0.10) and estimate ATT/ATE.',
    ],
    formula: 'ATT_PSM = (1 / N_matched) Σ_{i ∈ T=1} [ Y_i − (1 / |M_i|) Σ_{j ∈ M_i} Y_j ]',
    advantages: [
      'Intuitive clinical interpretation (comparable matched patient pairs).',
      'Transparent common support check discards non-comparable outliers.',
      'Non-parametric outcome comparison once matched.',
    ],
    limitations: [
      'Can discard unmatched treated or control patients, reducing sample size.',
      'Sensitive to caliper width and matching with/without replacement.',
      'Does not adjust for unmeasured confounders.',
    ],
    example:
      'Matching 250 elderly patients prescribed statins to 250 untreated patients with matching age, baseline LDL, diabetes status, and blood pressure to estimate LDL reduction.',
  },
  {
    id: 'iptw',
    name: 'Inverse Probability of Treatment Weighting (IPTW)',
    short: 'Weighting',
    description:
      'Assigns each patient a weight inversely proportional to the probability of receiving the treatment they actually observed, constructing a confounding-free pseudo-population.',
    howItWorks: [
      'Fit propensity model e(X) = P(T=1|X).',
      'Compute stabilized ATE weights: w_i = P(T=1)/e(X_i) for treated, P(T=0)/(1−e(X_i)) for control.',
      'Optionally trim extreme weights (e.g., 99th percentile) to control variance.',
      'Compute Hajek weighted difference in outcomes and bootstrap standard errors.',
    ],
    formula: 'ATE_IPTW = [ Σ (T_i Y_i / e(X_i)) / Σ (T_i / e(X_i)) ] − [ Σ ((1−T_i) Y_i / (1−e(X_i))) / Σ ((1−T_i) / (1−e(X_i))) ]',
    advantages: [
      'Retains all patients in the cohort without discarding unmatched observations.',
      'Directly targets population ATE or ATT depending on weight specification.',
      'Integrates smoothly with survival and longitudinal marginal structural models.',
    ],
    limitations: [
      'High variance if propensity scores approach 0 or 1 (positivity violation).',
      'Consistent only if the propensity score model is correctly specified.',
    ],
    example:
      'Reweighting a multi-hospital sepsis cohort to evaluate early vs. delayed antibiotic administration across all hospitalized ICU patients.',
  },
  {
    id: 'regression_adjustment',
    name: 'Regression Adjustment (G-Computation)',
    short: 'Outcome Model',
    description:
      'Models the conditional expectation of the outcome given treatment and confounders separately for treated and control cohorts, then marginalizes predictions over the population.',
    howItWorks: [
      'Fit outcome regression μ₁(X) = E[Y|T=1,X] and μ₀(X) = E[Y|T=0,X] (OLS or Binomial GLM).',
      'Predict both counterfactual outcomes μ̂₁(X_i) and μ̂₀(X_i) for every patient.',
      'Average individual differences μ̂₁(X_i) − μ̂₀(X_i) across the cohort (ATE) or treated subset (ATT).',
      'Compute uncertainty via bootstrap resampling.',
    ],
    formula: 'ATE_RA = (1 / n) Σ_{i=1}^n [ μ̂_1(X_i) − μ̂_0(X_i) ]',
    advantages: [
      'High statistical efficiency (smaller standard errors) when outcome model is accurate.',
      'Works naturally for both continuous biomarkers and binary clinical events.',
    ],
    limitations: [
      'Prone to bias if outcome functional form is misspecified (e.g., missed non-linearities).',
      'Can silently extrapolate beyond common support if groups differ strongly.',
    ],
    example:
      'Standardizing post-operative length of stay across surgical techniques while adjusting for ASA physical status, age, and comorbidities.',
  },
  {
    id: 'doubly_robust',
    name: 'Doubly Robust Estimation (AIPW)',
    short: 'Doubly Robust',
    description:
      'Augmented Inverse Probability Weighting combines propensity weighting and outcome regression with K-fold cross-fitting, achieving consistency if EITHER model is correctly specified.',
    howItWorks: [
      'Partition data into K cross-fitting folds to prevent overfitting bias.',
      'Estimate out-of-fold propensity score ê(X) and outcome predictions μ̂₁(X), μ̂₀(X).',
      'Compute the Efficient Influence Function (EIF) score ψ_i combining regression and weighted residuals.',
      'Average ψ_i for ATE/ATT and obtain valid asymptotic standard errors directly from variance of ψ_i.',
    ],
    formula: 'ψ_i = (μ̂_1(X_i) − μ̂_0(X_i)) + T_i(Y_i − μ̂_1(X_i))/ê(X_i) − (1−T_i)(Y_i − μ̂_0(X_i))/(1−ê(X_i))',
    advantages: [
      'Doubly robust: protected against misspecification of either e(X) or μ(X).',
      'Semiparametrically efficient with closed-form influence-function CIs.',
      'Gold standard for modern observational healthcare inference.',
    ],
    limitations: [
      'Bias can still inflate if both models are misspecified simultaneously.',
      'Sensitive to severe positivity violations in the inverse-probability term.',
    ],
    example:
      'Estimating 1-year cardiovascular risk reduction from SGLT2 inhibitors using both clinical propensity scores and risk regression.',
  },
  {
    id: 'did',
    name: 'Difference-in-Differences (DiD)',
    short: 'Quasi-Experimental',
    description:
      'Exploits pre- and post-intervention longitudinal observations across treated and comparison groups, differencing out time-invariant unobserved confounding.',
    howItWorks: [
      'Verify availability of Pre/Post period indicator and treated/control clinic or patient groups.',
      'Fit interactive regression Y = β₀ + β₁Treat + β₂Post + δ(Treat × Post) + γX + ε.',
      'Use cluster-robust standard errors (when Patient ID is supplied) or HC3 robust SEs.',
      'Report ATT (δ̂) alongside 2×2 group-period means for parallel trends inspection.',
    ],
    formula: 'ATT_DiD = (Ȳ_{T=1,Post} − Ȳ_{T=1,Pre}) − (Ȳ_{T=0,Post} − Ȳ_{T=0,Pre})',
    advantages: [
      'Controls for fixed unobserved differences between treated and control cohorts.',
      'Ideal for hospital policy rollouts, telehealth programs, and regional interventions.',
    ],
    limitations: [
      'Requires Parallel Trends assumption between treated and control pre-intervention.',
      'Identifies ATT rather than population ATE unless effects are homogeneous.',
    ],
    example:
      'Evaluating whether a new diabetes telehealth clinic program reduced patient HbA1c levels pre- vs. post-rollout compared to standard clinics.',
  },
  {
    id: 'causal_forest',
    name: 'Causal Forests (Orthogonal R-Learner)',
    short: 'Machine Learning',
    description:
      'Non-parametric tree ensemble that orthogonalizes outcome and treatment residuals to estimate individualized Conditional Average Treatment Effects τ(X) and effect modifiers.',
    howItWorks: [
      'Estimate nuisance functions m(X)=E[Y|X] and e(X)=P(T=1|X) via cross-fitted Random Forests.',
      'Compute orthogonalized residuals Ỹ = Y − m̂(X) and T̃ = T − ê(X).',
      'Train weighted Random Forest on pseudo-outcomes Ỹ / T̃ with sample weights T̃².',
      'Summarize CATE quartiles, heterogeneity drivers, and overall AIPW ATE/ATT.',
    ],
    formula: 'Y_i − m̂(X_i) = τ(X_i)(T_i − ê(X_i)) + ε_i',
    advantages: [
      'Automatically discovers non-linear interactions and treatment effect heterogeneity.',
      'Identifies which clinical biomarkers drive larger or smaller treatment benefits.',
    ],
    limitations: [
      'Requires larger sample sizes than parametric linear models.',
      'Tree-based CATE estimates require careful validation against overfitting.',
    ],
    example:
      'Discovering which patient subgroups (e.g., high baseline LDL vs. smokers) derive the greatest benefit from statin therapy.',
  },
];

export default function MethodologyPage() {
  const [selectedId, setSelectedId] = useState('psm');
  const active = METHODS.find((m) => m.id === selectedId) || METHODS[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="max-w-3xl space-y-3">
        <span className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
          Statistical Methodology
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
          Causal Inference Estimators &amp; Mathematical Formulations
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Select any method below to inspect how it works, its mathematical estimand, assumptions, and clinical use case.
        </p>
      </div>

      {/* Interactive Method Tabs */}
      <div className="flex flex-wrap gap-2">
        {METHODS.map((m) => (
          <button
            key={m.id}
            onClick={() => setSelectedId(m.id)}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition ${
              selectedId === m.id
                ? 'bg-gradient-to-r from-slate-900 to-teal-700 dark:from-teal-600 dark:to-sky-600 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-teal-400'
            }`}
          >
            {m.name}
          </button>
        ))}
      </div>

      {/* Selected Method Detail Card */}
      <motion.div
        key={active.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-8"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              {active.short}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">{active.name}</h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {active.description}
            </p>
          </div>
          <Link
            to="/analysis"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold shrink-0 transition"
          >
            Run {active.short} Analysis
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Formula */}
        <div className="p-5 rounded-2xl bg-slate-900 text-slate-100 space-y-2 overflow-x-auto">
          <div className="text-[11px] font-bold uppercase tracking-wider text-teal-400">Mathematical Formulation</div>
          <code className="block font-mono text-xs sm:text-sm text-sky-300 whitespace-pre-wrap">{active.formula}</code>
        </div>

        {/* Interactive Pipeline Diagram */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Workflow className="w-4 h-4 text-teal-600" />
            How It Works (Execution Pipeline)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {active.howItWorks.map((step, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 relative"
              >
                <div className="w-7 h-7 rounded-lg bg-teal-600 text-white text-xs font-bold flex items-center justify-center mb-2.5">
                  {i + 1}
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Pros / Cons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 space-y-3">
            <h3 className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Advantages</h3>
            <ul className="space-y-2">
              {active.advantages.map((adv) => (
                <li key={adv} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{adv}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="p-5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-3">
            <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">Limitations &amp; Assumptions</h3>
            <ul className="space-y-2">
              {active.limitations.map((lim) => (
                <li key={lim} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{lim}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Healthcare Example */}
        <div className="p-5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 flex items-start gap-3">
          <Stethoscope className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300 mb-1">
              Practical Healthcare Example
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{active.example}</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
