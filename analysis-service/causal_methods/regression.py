from typing import Any, Dict, List
import numpy as np
from estimators.propensity import (
    fit_logistic_l2,
    predict_logistic_proba,
    fit_propensity_scores,
    compute_ps_histogram,
)
from estimators.balance import compute_covariate_balance
from causal_methods.common import ci_and_pvalue, group_outcome_summary, outcome_histogram


def _fit_ols_r2(X_mat: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, float]:
    Xd = np.column_stack([np.ones(len(X_mat)), X_mat])
    beta, _, _, _ = np.linalg.lstsq(Xd, y, rcond=None)
    preds = Xd @ beta
    ss_res = float(np.sum((y - preds) ** 2))
    ss_tot = float(np.sum((y - np.mean(y)) ** 2))
    r2 = 1.0 - ss_res / ss_tot if ss_tot > 1e-12 else 0.0
    return beta, r2


def run_regression_adjustment(
    X: np.ndarray,
    T: np.ndarray,
    Y: np.ndarray,
    feature_names: List[str],
    is_binary_outcome: bool = False,
    ci_level: float = 0.95,
    n_boot: int = 150,
) -> Dict[str, Any]:
    """
    Regression Adjustment (G-Computation / Outcome Standardization).
    Fits separate outcome models mu_1(X) and mu_0(X) (OLS or Logistic)
    and marginalizes over empirical covariate distribution for ATE & ATT.
    """
    ps_info = fit_propensity_scores(X, T)
    ps = ps_info["clipped"]

    x_mean = X.mean(axis=0)
    x_std = np.where(X.std(axis=0) > 1e-12, X.std(axis=0), 1.0)
    Xs = (X - x_mean) / x_std

    def _fit_and_predict(X_mat: np.ndarray, T_vec: np.ndarray, Y_vec: np.ndarray):
        X1 = X_mat[T_vec == 1]
        Y1 = Y_vec[T_vec == 1]
        X0 = X_mat[T_vec == 0]
        Y0 = Y_vec[T_vec == 0]
        if is_binary_outcome and len(np.unique(Y1)) == 2 and len(np.unique(Y0)) == 2:
            w1, m1, s1, _ = fit_logistic_l2(X1, Y1, c_reg=5.0)
            w0, m0, s0, _ = fit_logistic_l2(X0, Y0, c_reg=5.0)
            mu1 = predict_logistic_proba(w1, m1, s1, X_mat)
            mu0 = predict_logistic_proba(w0, m0, s0, X_mat)
            r2 = None
        else:
            b1, r1 = _fit_ols_r2(X1, Y1)
            b0, r0 = _fit_ols_r2(X0, Y0)
            X_all = np.column_stack([np.ones(len(X_mat)), X_mat])
            mu1 = X_all @ b1
            mu0 = X_all @ b0
            r2 = round(float((r1 + r0) / 2.0), 4)
        return mu1, mu0, r2

    mu1, mu0, avg_r2 = _fit_and_predict(Xs, T, Y)
    ite = mu1 - mu0
    ate_est = float(np.mean(ite))
    att_est = float(np.mean(ite[T == 1]))

    rng = np.random.default_rng(42)
    boot_ate: List[float] = []
    boot_att: List[float] = []
    n = len(Y)
    for _ in range(n_boot):
        idx = rng.integers(0, n, size=n)
        Xb, Tb, Yb = Xs[idx], T[idx], Y[idx]
        if Tb.sum() < 5 or (1 - Tb).sum() < 5:
            continue
        try:
            m1b, m0b, _ = _fit_and_predict(Xb, Tb, Yb)
            ite_b = m1b - m0b
            boot_ate.append(float(np.mean(ite_b)))
            boot_att.append(float(np.mean(ite_b[Tb == 1])))
        except Exception:
            continue

    ate_se = float(np.std(boot_ate, ddof=1)) if len(boot_ate) > 10 else float(np.std(ite, ddof=1) / np.sqrt(n))
    att_se = float(np.std(boot_att, ddof=1)) if len(boot_att) > 10 else float(np.std(ite[T == 1], ddof=1) / np.sqrt((T == 1).sum()))

    ate_stats = ci_and_pvalue(ate_est, ate_se, ci_level=ci_level)
    att_stats = ci_and_pvalue(att_est, att_se, ci_level=ci_level)

    balance = compute_covariate_balance(X, T, feature_names)
    ps_before = compute_ps_histogram(ps, T)
    raw_summary = group_outcome_summary(Y, T)
    standardized_summary = {
        "treatedMean": round(float(np.mean(mu1)), 4),
        "treatedStd": round(float(np.std(mu1, ddof=1)), 4),
        "treatedN": int(len(Y)),
        "controlMean": round(float(np.mean(mu0)), 4),
        "controlStd": round(float(np.std(mu0, ddof=1)), 4),
        "controlN": int(len(Y)),
        "rawDifference": round(ate_est, 4),
    }

    warnings = list(ps_info["warnings"])
    warnings.append(
        "Regression adjustment relies on correct outcome model specification and does not re-weight covariates; check baseline SMD balance."
    )

    return {
        "method": "regression_adjustment",
        "methodLabel": "Regression Adjustment (G-Computation)",
        "estimands": {
            "ate": {**ate_stats, "available": True, "unavailableReason": None},
            "att": {**att_stats, "available": True, "unavailableReason": None},
        },
        "groupComparison": {
            "before": raw_summary,
            "after": standardized_summary,
        },
        "propensityDiagnostics": {
            **{k: v for k, v in ps_info.items() if k not in ("raw", "clipped")},
            "distributionBefore": ps_before,
            "distributionAfter": None,
            "outcomeModelR2": avg_r2,
        },
        "covariateBalance": balance,
        "outcomeDistribution": outcome_histogram(Y, T),
        "warnings": warnings,
        "parametersUsed": {"outcomeType": "binary_logit" if is_binary_outcome else "continuous_ols", "ciLevel": ci_level},
    }
