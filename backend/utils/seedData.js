const fs = require('fs');
const path = require('path');
const os = require('os');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Dataset = require('../models/Dataset');
const ResearchResource = require('../models/ResearchResource');
const SystemSetting = require('../models/SystemSetting');
const { computeBasicProfileInNode } = require('../services/datasetParser');

const sampleDir = path.resolve(__dirname, '..', 'sample_data');

// Deterministic pseudo-random generator for reproducible synthetic cohorts
const makeRng = (seed = 2026) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const randNormal = (rng, mean = 0, std = 1) => {
  const u1 = Math.max(rng(), 1e-9);
  const u2 = rng();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z * std;
};

const sigmoid = (z) => 1 / (1 + Math.exp(-z));

const ensureSampleCsvFiles = () => {
  let targetDir = sampleDir;
  try {
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    fs.accessSync(targetDir, fs.constants.W_OK);
  } catch {
    // Fallback to /tmp on read-only serverless filesystems when sample files are not bundled
    if (!fs.existsSync(path.join(sampleDir, 'synthetic_statin_cardiovascular_cohort.csv'))) {
      targetDir = path.join(os.tmpdir(), 'causalhealth_sample_data');
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
    }
  }

  const statinPath = path.join(targetDir, 'synthetic_statin_cardiovascular_cohort.csv');
  if (!fs.existsSync(statinPath)) {
    const rng = makeRng(1042);
    const lines = [
      'patient_id,age,sex,bmi,systolic_bp,baseline_ldl,diabetes,smoking,statin_therapy,ldl_reduction_mg_dl,cv_event_1yr',
    ];
    for (let i = 1; i <= 600; i++) {
      const age = Math.round(Math.min(85, Math.max(32, randNormal(rng, 58, 10.5))));
      const sex = rng() < 0.52 ? 'Male' : 'Female';
      const bmiRaw = Number(Math.min(44, Math.max(18.5, randNormal(rng, 27.8, 4.4))).toFixed(1));
      const sbpRaw = Math.round(Math.min(195, Math.max(95, randNormal(rng, 132 + 0.35 * (age - 55), 14))));
      const baselineLdl = Number(Math.min(240, Math.max(85, randNormal(rng, 148 + 0.4 * (bmiRaw - 27), 24))).toFixed(1));
      const diabetes = rng() < sigmoid(-1.3 + 0.03 * (age - 55) + 0.12 * (bmiRaw - 27)) ? 1 : 0;
      const smoking = rng() < 0.24 ? 1 : 0;

      // Confounding by indication: sicker patients more likely to receive statin_therapy
      const psLogit =
        -1.1 +
        0.045 * (age - 58) +
        0.025 * (baselineLdl - 145) +
        0.85 * diabetes +
        0.35 * smoking +
        0.015 * (sbpRaw - 130);
      const statin = rng() < sigmoid(psLogit) ? 1 : 0;

      // True causal treatment effect on LDL reduction is heterogeneous around +34 mg/dL
      const trueTau = 34.0 + 0.12 * (baselineLdl - 148) - 2.0 * smoking;
      const ldlReduction = Number(
        (
          8.0 +
          0.18 * (baselineLdl - 140) -
          0.14 * (age - 58) -
          3.2 * diabetes +
          trueTau * statin +
          randNormal(rng, 0, 8.5)
        ).toFixed(2)
      );

      // Binary 1-year CV event probability (statin reduces risk)
      const cvLogit =
        -2.05 +
        0.04 * (age - 58) +
        0.018 * (sbpRaw - 130) +
        0.65 * diabetes +
        0.55 * smoking -
        0.75 * statin;
      const cvEvent = rng() < sigmoid(cvLogit) ? 1 : 0;

      // Inject ~2% realistic MCAR missingness in bmi and systolic_bp
      const bmiOut = rng() < 0.02 ? '' : bmiRaw;
      const sbpOut = rng() < 0.02 ? '' : sbpRaw;

      lines.push(
        `PAT-${String(i).padStart(4, '0')},${age},${sex},${bmiOut},${sbpOut},${baselineLdl},${diabetes},${smoking},${statin},${ldlReduction},${cvEvent}`
      );
    }
    fs.writeFileSync(statinPath, lines.join('\n'), 'utf8');
  }

  const didPath = path.join(targetDir, 'synthetic_diabetes_care_did_cohort.csv');
  if (!fs.existsSync(didPath)) {
    const rng = makeRng(3089);
    const lines = [
      'patient_id,clinic_program,post_period,age,baseline_hba1c,comorbidity_index,telehealth_visits,hba1c_level',
    ];
    for (let p = 1; p <= 240; p++) {
      const pid = `DPT-${String(p).padStart(4, '0')}`;
      const age = Math.round(Math.min(82, Math.max(28, randNormal(rng, 56, 11))));
      const baseHba1c = Number(Math.min(11.5, Math.max(6.2, randNormal(rng, 8.2, 1.05))).toFixed(2));
      const comorb = Math.max(0, Math.min(6, Math.round(randNormal(rng, 1.8, 1.1))));
      const groupLogit = -0.3 + 0.35 * (baseHba1c - 8.2) + 0.2 * (comorb - 1.8);
      const clinicProgram = rng() < sigmoid(groupLogit) ? 1 : 0;

      for (const post of [0, 1]) {
        const visits = Math.max(
          0,
          Math.round(randNormal(rng, 2 + 2.5 * clinicProgram * post + 0.4 * comorb, 1.2))
        );
        // True DiD ATT = -0.85% HbA1c reduction
        const hba1c = Number(
          (
            baseHba1c +
            0.35 * clinicProgram -
            0.18 * post -
            0.85 * (clinicProgram * post) +
            0.05 * comorb +
            randNormal(rng, 0, 0.45)
          ).toFixed(2)
        );
        lines.push(`${pid},${clinicProgram},${post},${age},${baseHba1c},${comorb},${visits},${hba1c}`);
      }
    }
    fs.writeFileSync(didPath, lines.join('\n'), 'utf8');
  }

  return [
    {
      fileName: 'synthetic_statin_cardiovascular_cohort.csv',
      filePath: statinPath,
      datasetName: 'Cardiovascular Statin Observational Study (Synthetic)',
      description:
        'Synthetic observational cohort (N=600) studying statin therapy impact on LDL reduction and 1-year cardiovascular events with confounding by indication.',
      variableMapping: {
        treatmentVariable: 'statin_therapy',
        outcomeVariable: 'ldl_reduction_mg_dl',
        confounders: ['age', 'sex', 'bmi', 'systolic_bp', 'baseline_ldl', 'diabetes', 'smoking'],
        patientIdColumn: 'patient_id',
        timeVariable: '',
      },
    },
    {
      fileName: 'synthetic_diabetes_care_did_cohort.csv',
      filePath: didPath,
      datasetName: 'Diabetes Telehealth Care DiD Cohort (Synthetic)',
      description:
        'Synthetic longitudinal pre/post cohort (N=480 observations across 240 patients) evaluating a clinical diabetes management program on HbA1c using Difference-in-Differences.',
      variableMapping: {
        treatmentVariable: 'clinic_program',
        outcomeVariable: 'hba1c_level',
        confounders: ['age', 'baseline_hba1c', 'comorbidity_index', 'telehealth_visits'],
        patientIdColumn: 'patient_id',
        timeVariable: 'post_period',
      },
    },
  ];
};

const defaultResources = [
  {
    title: 'Potential Outcomes Framework (Rubin Causal Model)',
    category: 'concept',
    summary: 'Foundational counterfactual framework defining individual and population causal treatment effects.',
    content:
      'In the Rubin Causal Model, each patient i has two potential outcomes: Y_i(1) under treatment and Y_i(0) under control. Because only one state is observed for any individual (the Fundamental Problem of Causal Inference), causal estimators reconstruct missing counterfactuals using observed covariates and identification assumptions.',
    formula: 'τ_i = Y_i(1) − Y_i(0),   ATE = E[Y(1) − Y(0)]',
    authors: 'Donald B. Rubin',
    year: 1974,
    externalUrl: 'https://www.hsph.harvard.edu/miguel-hernan/causal-inference-book/',
    tags: ['Counterfactuals', 'ATE', 'ATT', 'Potential Outcomes'],
  },
  {
    title: 'Propensity Score Theorem & Balancing Property',
    category: 'formula',
    summary: 'Conditional probability of treatment assignment given baseline covariates.',
    content:
      'Rosenbaum and Rubin (1983) proved that if treatment assignment is strongly ignorable given covariates X, then it is also strongly ignorable given the scalar propensity score e(X) = P(T = 1 | X). Conditioning on e(X) via matching or weighting balances measured covariates between treated and control cohorts.',
    formula: 'e(X) = P(T = 1 | X),   (Y(1), Y(0)) ⊥ T | e(X)',
    authors: 'Paul R. Rosenbaum & Donald B. Rubin',
    year: 1983,
    externalUrl: 'https://academic.oup.com/biomet/article/70/1/41/240879',
    tags: ['Propensity Score', 'Unconfoundedness', 'Balance'],
  },
  {
    title: 'Standardized Mean Difference (SMD)',
    category: 'terminology',
    summary: 'Scale-free diagnostic metric used to evaluate covariate balance before and after matching/weighting.',
    content:
      'Unlike p-values from hypothesis tests, SMD is insensitive to sample size. In observational healthcare studies, an absolute SMD below 0.10 (|SMD| < 0.1) is the standard benchmark indicating adequate covariate balance between treatment and control groups.',
    formula: 'SMD = (X̄_treated − X̄_control) / √((s²_treated + s²_control) / 2)',
    authors: 'Peter C. Austin',
    year: 2009,
    externalUrl: 'https://pubmed.ncbi.nlm.nih.gov/19455505/',
    tags: ['Diagnostics', 'Covariate Balance', 'Love Plot'],
  },
  {
    title: 'Doubly Robust Estimation (AIPW)',
    category: 'methodology',
    summary: 'Combines propensity score weighting with outcome regression for dual protection against model misspecification.',
    content:
      'Augmented Inverse Probability Weighting (AIPW) remains statistically consistent if EITHER the propensity score model e(X) OR the outcome regression models μ_1(X), μ_0(X) are correctly specified. Combined with K-fold cross-fitting, AIPW achieves semiparametric efficiency.',
    formula: 'ψ_i = (μ̂_1(X_i) − μ̂_0(X_i)) + T_i(Y_i − μ̂_1(X_i))/ê(X_i) − (1−T_i)(Y_i − μ̂_0(X_i))/(1−ê(X_i))',
    authors: 'Heejung Bang & James M. Robins',
    year: 2005,
    externalUrl: 'https://pubmed.ncbi.nlm.nih.gov/16401269/',
    tags: ['AIPW', 'Doubly Robust', 'Semiparametric'],
  },
  {
    title: 'Positivity (Common Support) & Confounding by Indication',
    category: 'terminology',
    summary: 'Critical clinical validity challenges in electronic health record (EHR) and claims studies.',
    content:
      'Confounding by indication occurs when clinicians prescribe therapies preferentially to patients with greater disease severity. Positivity requires 0 < P(T=1|X) < 1 across all covariate strata; severe positivity violations lead to extreme IPTW weights and unreliable extrapolation.',
    formula: '0 < P(T = 1 | X = x) < 1  ∀ x with P(X = x) > 0',
    authors: 'Miguel A. Hernán & James M. Robins',
    year: 2020,
    externalUrl: 'https://www.hsph.harvard.edu/miguel-hernan/causal-inference-book/',
    tags: ['Positivity', 'EHR', 'Confounding by Indication'],
  },
  {
    title: 'Generalized Random Forests & Causal Forests',
    category: 'reference',
    summary: 'Non-parametric machine learning for estimating Conditional Average Treatment Effects (CATE).',
    content:
      'Causal Forests extend random forests with honest splitting and Robinson orthogonalization to uncover heterogeneous treatment effects τ(X) across clinical patient subgroups without prespecifying interaction terms.',
    formula: 'Y_i − m̂(X_i) = τ(X_i)(T_i − ê(X_i)) + ε_i',
    authors: 'Susan Athey, Julie Tibshirani & Stefan Wager',
    year: 2019,
    externalUrl: 'https://projecteuclid.org/journals/annals-of-statistics/volume-47/issue-2/Generalized-random-forests/10.1214/18-AOS1709.full',
    tags: ['Causal Forest', 'CATE', 'Heterogeneous Effects', 'Machine Learning'],
  },
];

const bootstrapAdminIfNeeded = async () => {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const bootstrapPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  const adminName = (process.env.ADMIN_FULL_NAME || 'Platform Administrator').trim();

  if (!adminEmail || !bootstrapPassword || bootstrapPassword.startsWith('replace_with_')) {
    return { status: 'skipped', reason: 'ADMIN_EMAIL or valid ADMIN_BOOTSTRAP_PASSWORD not set' };
  }

  const existingAdmin = await User.findOne({ role: 'admin' });
  if (existingAdmin) {
    return { status: 'exists', email: existingAdmin.email };
  }

  // Only create if no user with adminEmail already exists as regular user;
  // do NOT auto-promote an arbitrary registered user unless bootstrapping via explicit CLI/env when no admin exists
  const existingUser = await User.findOne({ email: adminEmail });
  if (existingUser) {
    return {
      status: 'skipped',
      reason: `User ${adminEmail} already exists with role '${existingUser.role}'. One-time bootstrap will not overwrite existing user accounts automatically.`,
    };
  }

  const passwordHash = await bcrypt.hash(bootstrapPassword, 12);
  const admin = await User.create({
    fullName: adminName,
    email: adminEmail,
    passwordHash,
    role: 'admin',
    isVerified: true,
    isActive: true,
    institution: 'CausalHealth Research Administration',
  });

  return { status: 'created', email: admin.email, id: admin._id };
};

const seedPlatformDefaults = async () => {
  try {
    ensureSampleCsvFiles();

    const existingSettings = await SystemSetting.findOne({ key: 'global' });
    if (!existingSettings) {
      await SystemSetting.create({ key: 'global' });
    }

    const resourceCount = await ResearchResource.countDocuments();
    if (resourceCount === 0) {
      await ResearchResource.insertMany(defaultResources);
    }

    await bootstrapAdminIfNeeded();
  } catch (err) {
    console.error('Seed defaults warning:', err.message);
  }
};

const ensureSampleDatasetsForUser = async (userId) => {
  const samples = ensureSampleCsvFiles();
  const created = [];

  for (const s of samples) {
    const existing = await Dataset.findOne({ userId, isSample: true, fileName: s.fileName });
    if (existing) {
      created.push(existing);
      continue;
    }

    const stat = fs.statSync(s.filePath);
    const profile = computeBasicProfileInNode(s.filePath);

    const doc = await Dataset.create({
      userId,
      datasetName: s.datasetName,
      description: s.description,
      fileName: s.fileName,
      fileType: 'csv',
      fileSize: stat.size,
      columnNames: profile.columnNames,
      columnProfiles: profile.columns,
      recordCount: profile.recordCount,
      totalMissingCells: profile.totalMissingCells,
      completenessPct: profile.completenessPct,
      storageReference: s.filePath,
      variableMapping: s.variableMapping,
      isSample: true,
    });
    created.push(doc);
  }

  return created;
};

module.exports = {
  ensureSampleCsvFiles,
  ensureSampleDatasetsForUser,
  seedPlatformDefaults,
  bootstrapAdminIfNeeded,
};
