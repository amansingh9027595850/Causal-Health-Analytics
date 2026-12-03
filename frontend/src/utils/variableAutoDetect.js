/**
 * Auto-suggest causal variable roles for uploaded observational healthcare datasets
 * when explicit variableMapping has not been saved yet, and keep confounders disjoint.
 */
export function sanitizeConfounders(confounders = [], { treatmentVariable = '', outcomeVariable = '', patientIdColumn = '', timeVariable = '' }) {
  const excluded = new Set([treatmentVariable, outcomeVariable, patientIdColumn, timeVariable].filter(Boolean));
  return confounders.filter((c) => !excluded.has(c));
}

export function suggestVariableRoles(dataset) {
  if (!dataset) {
    return {
      treatmentVariable: '',
      outcomeVariable: '',
      confounders: [],
      patientIdColumn: '',
      timeVariable: '',
    };
  }

  const saved = dataset.variableMapping || {};
  const cols = dataset.columnNames || [];
  const profiles = dataset.columnProfiles || [];

  if (saved.treatmentVariable && saved.outcomeVariable) {
    return {
      treatmentVariable: saved.treatmentVariable,
      outcomeVariable: saved.outcomeVariable,
      patientIdColumn: saved.patientIdColumn || '',
      timeVariable: saved.timeVariable || '',
      confounders: sanitizeConfounders(saved.confounders || [], saved),
    };
  }

  const byType = (t) => profiles.filter((p) => p.inferredType === t).map((p) => p.name);
  const binaryCols = [...byType('binary'), ...byType('binary_categorical')];
  const numericCols = byType('numeric');
  const idCols = byType('identifier_or_numeric');

  const patientIdColumn =
    saved.patientIdColumn ||
    cols.find((c) => /^(patient_?id|subject_?id|person_?id|mrn|id)$/i.test(c)) ||
    idCols[0] ||
    '';

  const timeVariable =
    saved.timeVariable ||
    binaryCols.find((c) => /post_?period|period|post|time|wave/i.test(c) && c !== patientIdColumn) ||
    cols.find((c) => /^(post_?period|time_?period|period)$/i.test(c)) ||
    '';

  const treatmentVariable =
    saved.treatmentVariable ||
    binaryCols.find(
      (c) =>
        c !== patientIdColumn &&
        c !== timeVariable &&
        /treat|program|therapy|statin|drug|intervention|exposed|med|arm|group/i.test(c)
    ) ||
    binaryCols.find((c) => c !== patientIdColumn && c !== timeVariable) ||
    '';

  const outcomeVariable =
    saved.outcomeVariable ||
    cols.find(
      (c) =>
        c !== patientIdColumn &&
        c !== timeVariable &&
        c !== treatmentVariable &&
        !/^baseline_/i.test(c) &&
        /hba1c_?level|ldl_?reduction|outcome|target|response|mortality|event|readmission|score|level/i.test(c)
    ) ||
    numericCols.find((c) => c !== patientIdColumn && c !== timeVariable && c !== treatmentVariable && !/^baseline_/i.test(c)) ||
    numericCols.find((c) => c !== patientIdColumn && c !== timeVariable && c !== treatmentVariable) ||
    '';

  const excluded = new Set([patientIdColumn, timeVariable, treatmentVariable, outcomeVariable, ...idCols].filter(Boolean));
  const confounders =
    saved.confounders && saved.confounders.length > 0
      ? sanitizeConfounders(saved.confounders, { treatmentVariable, outcomeVariable, patientIdColumn, timeVariable })
      : cols.filter((c) => !excluded.has(c));

  return {
    treatmentVariable,
    outcomeVariable,
    confounders,
    patientIdColumn,
    timeVariable,
  };
}
