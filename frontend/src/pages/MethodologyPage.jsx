import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, AlertCircle, ArrowRight, Stethoscope, Workflow, Lightbulb, HelpCircle } from 'lucide-react';

const METHODS = [
  {
    id: 'psm',
    name: 'Propensity Score Matching (PSM)',
    short: 'Matching',
    tagline: 'Finds a similar untreated "twin" for every treated patient.',
    description:
      'Pairs each treated patient with an untreated patient who has nearly the same baseline health profile and likelihood of receiving treatment, creating a fair comparison.',
    analogy:
      'Think of it like pairing a 60-year-old diabetic smoker who took statins with another 60-year-old diabetic smoker who did NOT take statins, then comparing their cholesterol drop.',
    howItWorks: [
      'Calculate each patient’s Propensity Score e(X): a 0%–100% score of how likely they were to get the treatment based on their covariates.',
      'Set a matching tolerance ("Caliper") so we never force a bad match between two very different patients.',
      'Pair each treated patient with the closest untreated control patient(s) within that tolerance.',
      'Check that both matched groups now look similar (|SMD| < 0.10), then subtract their average outcomes.',
    ],
    formula: 'ATT_PSM = (1 / N_matched) Σ_{i ∈ T=1} [ Y_i − (1 / |M_i|) Σ_{j ∈ M_i} Y_j ]',
    formulaPlain:
      'For every matched treated patient i, take their outcome Y_i minus the average outcome of their matched control partner(s) M_i, then average those differences across all matched pairs.',
    advantages: [
      'Very easy to understand and explain (direct patient-to-patient pairs).',
      'Automatically drops extreme outliers who have no good match in the other group.',
      'Does not assume a straight-line relationship between covariates and outcome.',
    ],
    limitations: [
      'Unmatched patients are left out, which reduces usable sample size.',
      'Results can shift slightly if you change the Caliper width.',
      'Cannot fix unmeasured confounders that are missing from your file.',
    ],
    example:
      'Matching 250 statin-treated patients to 250 untreated patients of the same age, baseline LDL, diabetes status, and blood pressure to measure true LDL reduction.',
  },
  {
    id: 'iptw',
    name: 'Inverse Probability of Treatment Weighting (IPTW)',
    short: 'Weighting',
    tagline: 'Rebalances groups with statistical weights without dropping anyone.',
    description:
      'Instead of throwing away unmatched patients, IPTW gives higher statistical weight to underrepresented patients so both treated and untreated groups represent the exact same population.',
    analogy:
      'Imagine a survey where young people rarely took a drug. IPTW counts each rare young treated patient as worth slightly more (e.g., 2.5×) so the treated and untreated groups have the exact same age mix.',
    howItWorks: [
      'Estimate each patient’s probability of receiving treatment e(X) from their baseline covariates.',
      'Give each patient a weight: 1 / e(X) if treated, or 1 / (1 − e(X)) if untreated (stabilized to avoid extreme numbers).',
      'Optionally trim the top 1% largest weights so one unusual patient cannot skew the average.',
      'Compare the weighted average outcome of the treated group vs. the weighted control group.',
    ],
    formula: 'ATE_IPTW = [ Σ (T_i Y_i / e(X_i)) / Σ (T_i / e(X_i)) ] − [ Σ ((1−T_i) Y_i / (1−e(X_i))) / Σ ((1−T_i) / (1−e(X_i))) ]',
    formulaPlain:
      'Left bracket = weighted average outcome for treated patients (weighted by 1/e(X)). Right bracket = weighted average outcome for untreated patients (weighted by 1/(1−e(X))). Subtracting them gives ATE.',
    advantages: [
      'Keeps 100% of your patients in the calculation—no data is discarded.',
      'Can estimate both overall population effect (ATE) and treated-group effect (ATT).',
      'Works cleanly when treatment groups are unequal in size.',
    ],
    limitations: [
      'If a patient had nearly 0% or 100% chance of treatment, their weight (1 / 0.01 = 100) becomes very large.',
      'Relies on the propensity score model being reasonably accurate.',
    ],
    example:
      'Reweighting hospital ICU records so early-antibiotic vs. delayed-antibiotic sepsis patients have identical baseline severity before comparing survival.',
  },
  {
    id: 'regression_adjustment',
    name: 'Regression Adjustment (G-Computation)',
    short: 'Outcome Model',
    tagline: 'Predicts what every patient’s outcome would be with AND without treatment.',
    description:
      'Trains separate outcome prediction models for treated and untreated patients, then uses both models to estimate each patient’s missing counterfactual ("what-if") outcome.',
    analogy:
      'For every patient in your study, the computer asks two questions: "What would their HbA1c be if they joined the program?" and "What would it be if they didn’t?"—then averages the difference.',
    howItWorks: [
      'Fit one regression model on treated patients μ₁(X) and a separate regression model on untreated patients μ₀(X).',
      'Predict both potential outcomes μ̂₁(X_i) and μ̂₀(X_i) for every patient in the dataset.',
      'Subtract μ̂₁(X_i) − μ̂₀(X_i) for each patient and average across the cohort (ATE) or treated group (ATT).',
      'Use bootstrap resampling to compute reliable confidence intervals and p-values.',
    ],
    formula: 'ATE_RA = (1 / n) Σ_{i=1}^n [ μ̂_1(X_i) − μ̂_0(X_i) ]',
    formulaPlain:
      'For each of the n patients, subtract the predicted untreated outcome μ̂₀(X_i) from the predicted treated outcome μ̂₁(X_i), then take the average (1/n Σ).',
    advantages: [
      'Usually produces tight, precise confidence intervals (low variance).',
      'Works naturally for both continuous measurements (LDL, HbA1c) and yes/no events (mortality).',
    ],
    limitations: [
      'Can be biased if the relationship between health traits and outcome is curved/complex and the model misses it.',
      'May extrapolate inaccurately if treated and untreated groups barely overlap.',
    ],
    example:
      'Predicting post-surgery recovery days under two surgical approaches while adjusting for patient age, BMI, and anesthesia risk score.',
  },
  {
    id: 'doubly_robust',
    name: 'Doubly Robust Estimation (AIPW)',
    short: 'Doubly Robust',
    tagline: 'Gold standard: combines weighting AND outcome prediction as a double safety net.',
    description:
      'Augmented Inverse Probability Weighting (AIPW) uses both a propensity model (like IPTW) and an outcome model (like Regression Adjustment) with 5-fold cross-fitting.',
    analogy:
      'Like having two independent pilots—if EITHER the treatment-probability model OR the outcome-prediction model is accurate, you still land at the true causal effect!',
    howItWorks: [
      'Split patients into K folds (default 5) so predictions for each patient are made out-of-fold (preventing overfitting).',
      'Compute both the propensity score ê(X) and counterfactual outcome predictions μ̂₁(X), μ̂₀(X).',
      'Combine the outcome prediction with an inverse-probability error-correction term (the score ψ_i).',
      'Average ψ_i across patients for ATE/ATT and compute exact standard errors from the score spread.',
    ],
    formula: 'ψ_i = (μ̂_1(X_i) − μ̂_0(X_i)) + T_i(Y_i − μ̂_1(X_i))/ê(X_i) − (1−T_i)(Y_i − μ̂_0(X_i))/(1−ê(X_i))',
    formulaPlain:
      'First part (μ̂₁ − μ̂₀) is the regression prediction; the second and third parts use propensity weights to automatically correct any prediction error in treated (T=1) and control (1−T=1) patients.',
    advantages: [
      'Double safety net: stays unbiased even if one of the two statistical models is imperfect.',
      'Uses 5-fold cross-fitting to prevent machine overfitting.',
      'Widely considered the benchmark method in modern clinical data science.',
    ],
    limitations: [
      'Bias can still occur if BOTH the propensity model and outcome model are wrong at the same time.',
      'Extreme propensity scores near 0 or 1 can still add noise.',
    ],
    example:
      'Estimating true HbA1c improvement from a diabetes telehealth program by combining clinic-enrollment likelihood and baseline HbA1c outcome modeling.',
  },
  {
    id: 'did',
    name: 'Difference-in-Differences (DiD)',
    short: 'Quasi-Experimental',
    tagline: 'Compares the before-to-after change in treated vs. untreated groups over time.',
    description:
      'Built for longitudinal (Pre vs. Post) healthcare data. It measures how much the treated group changed over time, and subtracts the natural time trend seen in the untreated group.',
    analogy:
      'If Clinic A’s patients dropped HbA1c by −1.0% after launching telehealth, while Clinic B (no telehealth) dropped by −0.15% over the same months, the extra −0.85% drop is the true program effect!',
    howItWorks: [
      'Requires a binary Time Period column (0 = Before program, 1 = After program) and Treatment Group column.',
      'Calculates the 4 group averages: Treated-Before, Treated-After, Control-Before, Control-After.',
      'Fits an interaction model (Treatment × Post) adjusting for baseline confounders (with Patient ID clustering if provided).',
      'Reports ATT (the causal effect on treated clinics/patients) alongside a Parallel Trends chart.',
    ],
    formula: 'ATT_DiD = (Ȳ_{T=1,Post} − Ȳ_{T=1,Pre}) − (Ȳ_{T=0,Post} − Ȳ_{T=0,Pre})',
    formulaPlain:
      '(Treated group change from Pre to Post) minus (Control group change from Pre to Post). This cancels out both fixed starting differences and shared seasonal/time trends.',
    advantages: [
      'Automatically cancels out fixed hidden differences between groups (even unmeasured ones that stay constant over time).',
      'Ideal for hospital policy rollouts, new clinic programs, and pre/post patient cohorts.',
    ],
    limitations: [
      'Requires a Time Period (Pre/Post) column—cannot run on single-timepoint snapshots.',
      'Assumes both groups would have moved similarly over time without the program ("Parallel Trends").',
    ],
    example:
      'Evaluating our Diabetes Telehealth Care Cohort (post_period = 0 vs. 1) to isolate the true −0.85% HbA1c improvement.',
  },
  {
    id: 'causal_forest',
    name: 'Causal Forests (Orthogonal R-Learner)',
    short: 'Machine Learning',
    tagline: 'Discovers which types of patients benefit the most vs. the least.',
    description:
      'Uses an ensemble of decision trees (Random Forest) to estimate personalized Conditional Average Treatment Effects (CATE)—showing how the treatment effect varies across different patient profiles.',
    analogy:
      'Instead of giving just ONE average number for everybody, a Causal Forest checks whether high-LDL patients gain +42 mg/dL benefit while low-LDL smokers only gain +24 mg/dL.',
    howItWorks: [
      'Use cross-fitted Random Forests to remove background outcome trends m(X) and treatment likelihood e(X).',
      'Compute residualized outcome (Y − m̂) and residualized treatment (T − ê) so confounding is stripped out.',
      'Train a weighted decision-tree forest on the residuals to learn how treatment benefit τ(X) varies by patient traits.',
      'Display patient CATE quartiles (Min, Q25, Median, Q75, Max) and which clinical features drive the biggest differences.',
    ],
    formula: 'Y_i − m̂(X_i) = τ(X_i)(T_i − ê(X_i)) + ε_i',
    formulaPlain:
      'Left side = unexpected outcome after removing baseline health. Right side = unexpected treatment times personalized effect τ(X_i). Trees find which patient traits make τ(X_i) larger or smaller.',
    advantages: [
      'Automatically finds non-linear patterns and high-responder patient subgroups.',
      'Ranks which clinical features (like baseline LDL or age) explain treatment differences.',
    ],
    limitations: [
      'Works best with larger datasets (hundreds to thousands of patients).',
      'Takes slightly longer to compute than simple linear models.',
    ],
    example:
      'Identifying which cardiovascular patients achieve the largest LDL cholesterol reduction from statin therapy based on baseline labs and smoking status.',
  },
];

export default function MethodologyPage() {
  const [selectedId, setSelectedId] = useState('psm');
  const active = METHODS.find((m) => m.id === selectedId) || METHODS[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="max-w-3xl space-y-3">
        <span className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
          Statistical Methodology (Plain-English + Math)
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
          How Each Causal Inference Method Works
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Pick any method below to see its simple analogy, step-by-step workflow, what the formula means in plain words,
          and a real healthcare example.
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
              {active.short} &bull; {active.tagline}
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
            Try {active.short} in Workbench
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Simple Analogy */}
        <div className="p-4 sm:p-5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex items-start gap-3">
          <Lightbulb className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300 mb-1">
              Simple Real-World Analogy
            </div>
            <p className="text-sm text-teal-950 dark:text-teal-100 leading-relaxed">{active.analogy}</p>
          </div>
        </div>

        {/* Formula + Plain-English Translation */}
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
          <div className="p-5 bg-slate-900 text-slate-100 space-y-2 overflow-x-auto">
            <div className="text-[11px] font-bold uppercase tracking-wider text-teal-400">Mathematical Formula</div>
            <code className="block font-mono text-xs sm:text-sm text-sky-300 whitespace-pre-wrap">{active.formula}</code>
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-800/70 flex items-start gap-2.5">
            <HelpCircle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              <strong>What this formula means in plain words:</strong> {active.formulaPlain}
            </p>
          </div>
        </div>

        {/* Interactive Pipeline Diagram */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Workflow className="w-4 h-4 text-teal-600" />
            Step-by-Step: How the Computer Calculates It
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
            <h3 className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Why Use This Method? (Strengths)</h3>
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
            <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">Things to Watch Out For (Limitations)</h3>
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
