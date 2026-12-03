from typing import Any, Dict, List
import numpy as np
from estimators.propensity import fit_propensity_scores, compute_ps_histogram
from estimators.balance import compute_covariate_balance
from causal_methods.common import ci_and_pvalue, group_outcome_summary, outcome_histogram


def run_iptw(
    X: np.ndarray,
    T: np.ndarray,
    Y: np.ndarray,
    feature_names: List[str],
    stabilized: bool = True,
    trim_quantile: float = 0.01,
    ci_level: float = 0.95,
    n_boot: int = 200,
) -> Dict[str, Any]:
    """
    Inverse Probability of Treatment Weighting (IPTW) using Hajek normalized estimator.
    Computes both ATE weights and ATT weights with bootstrap standard errors.
    """
    ps_info = fit_propensity_scores(X, T)
    ps = ps_info["clipped"]
    p_treat = float(np.mean(T))

    # ATE weights
    if stabilized:
        w_ate = np.where(T == 1, p_treat / ps, (1.0 - p_treat) / (1.0 - ps))
    else:
        w_ate = np.where(T == 1, 1.0 / ps, 1.0 / (1.0 - ps))

    # ATT weights: treated=1, control=e(X)/(1-e(X))
    w_att = np.where(T == 1, 1.0, ps / (1.0 - ps))

    if trim_quantile and 0 < trim_quantile < 0.2:
        hi_ate = float(np.quantile(w_ate, 1.0 - trim_quantile))
        w_ate = np.clip(w_ate, None, hi_ate)
        hi_att = float(np.quantile(w_att[T == 0], 1.0 - trim_quantile))
        w_att = np.where(T == 1, 1.0, np.clip(w_att, None, hi_att))

    def _hajek_diff(y: np.ndarray, t: np.ndarray, w: np.ndarray) -> float:
        m1 = float(np.sum(w[t == 1] * y[t == 1]) / (np.sum(w[t == 1]) or 1.0))
        m0 = float(np.sum(w[t == 0] * y[t == 0]) / (np.sum(w[t == 0]) or 1.0))
        return m1 - m0

    ate_est = _hajek_diff(Y, T, w_ate)
    att_est = _hajek_diff(Y, T, w_att)

    # Bootstrap SEs (re-estimating propensity scores inside bootstrap for honest uncertainty)
    rng = np.random.default_rng(42)
    boot_ate: List[float] = []
    boot_att: List[float] = []
    n = len(Y)
    for _ in range(n_boot):
        idx = rng.integers(0, n, size=n)
        Tb, Yb, Xb = T[idx], Y[idx], X[idx]
        if Tb.sum() < 3 or (1 - Tb).sum() < 3:
            continue
        try:
            ps_b = fit_propensity_scores(Xb, Tb)["clipped"]
        except Exception:
            continue
        pt_b = float(np.mean(Tb))
        wb_ate = np.where(Tb == 1, pt_b / ps_b, (1.0 - pt_b) / (1.0 - ps_b)) if stabilized else np.where(Tb == 1, 1.0 / ps_b, 1.0 / (1.0 - ps_b))
        wb_att = np.where(Tb == 1, 1.0, ps_b / (1.0 - ps_b))
        if trim_quantile and 0 < trim_quantile < 0.2:
            wb_ate = np.clip(wb_ate, None, float(np.quantile(wb_ate, 1.0 - trim_quantile)))
            wb_att = np.where(Tb == 1, 1.0, np.clip(wb_att, None, float(np.quantile(wb_att[Tb == 0], 1.0 - trim_quantile))))
        boot_ate.append(_hajek_diff(Yb, Tb, wb_ate))
        boot_att.append(_hajek_diff(Yb, Tb, wb_att))

    ate_se = float(np.std(boot_ate, ddof=1)) if len(boot_ate) > 10 else 0.0
    att_se = float(np.std(boot_att, ddof=1)) if len(boot_att) > 10 else 0.0

    ate_stats = ci_and_pvalue(ate_est, ate_se, ci_level=ci_level)
    att_stats = ci_and_pvalue(att_est, att_se, ci_level=ci_level)

    balance = compute_covariate_balance(X, T, feature_names, post_weights=w_ate)
    ps_before = compute_ps_histogram(ps, T)
    ps_after = compute_ps_histogram(ps, T, weights=w_ate)

    raw_summary = group_outcome_summary(Y, T)
    weighted_summary = group_outcome_summary(Y, T, weights=w_ate)

    ess_t = float(np.sum(w_ate[T == 1]) ** 2 / (np.sum(w_ate[T == 1] ** 2) or 1.0))
    ess_c = float(np.sum(w_ate[T == 0]) ** 2 / (np.sum(w_ate[T == 0] ** 2) or 1.0))

    warnings = list(ps_info["warnings"])
    if float(np.max(w_ate)) > 20.0:
        warnings.append(f"Large IPTW weights detected (max weight = {np.max(w_ate):.2f}); estimates may have high variance.")
    if balance["maxAbsSmdAfter"] is not None and balance["maxAbsSmdAfter"] > 0.1:
        warnings.append(f"Residual covariate imbalance after weighting (max |SMD| = {balance['maxAbsSmdAfter']:.3f} > 0.10).")

    return {
        "method": "iptw",
        "methodLabel": "Inverse Probability of Treatment Weighting (IPTW)",
        "estimands": {
            "ate": {**ate_stats, "available": True, "unavailableReason": None},
            "att": {**att_stats, "available": True, "unavailableReason": None},
        },
        "groupComparison": {
            "before": raw_summary,
            "after": weighted_summary,
        },
        "propensityDiagnostics": {
            **{k: v for k, v in ps_info.items() if k not in ("raw", "clipped")},
            "distributionBefore": ps_before,
            "distributionAfter": ps_after,
            "maxWeight": round(float(np.max(w_ate)), 4),
            "effectiveSampleSizeTreated": round(ess_t, 1),
            "effectiveSampleSizeControl": round(ess_c, 1),
        },
        "covariateBalance": balance,
        "outcomeDistribution": outcome_histogram(Y, T),
        "warnings": warnings,
        "parametersUsed": {"stabilized": stabilized, "trimQuantile": trim_quantile, "ciLevel": ci_level},
    }
