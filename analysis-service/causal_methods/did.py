from typing import Any, Dict, List, Optional
import numpy as np
from estimators.balance import compute_covariate_balance
from causal_methods.common import ci_and_pvalue, group_outcome_summary, outcome_histogram


def _ols_robust(Xd: np.ndarray, y: np.ndarray, cluster_ids: Optional[np.ndarray] = None):
    """Fit OLS and compute HC3 or cluster-robust sandwich standard errors."""
    n, k = Xd.shape
    beta, _, _, _ = np.linalg.lstsq(Xd, y, rcond=None)
    preds = Xd @ beta
    resid = y - preds

    ss_res = float(np.sum(resid ** 2))
    ss_tot = float(np.sum((y - np.mean(y)) ** 2))
    r2 = 1.0 - ss_res / ss_tot if ss_tot > 1e-12 else 0.0

    XtX_inv = np.linalg.pinv(Xd.T @ Xd)

    if cluster_ids is not None and len(np.unique(cluster_ids)) >= 10:
        unique_clusters = np.unique(cluster_ids)
        G = len(unique_clusters)
        meat = np.zeros((k, k), dtype=float)
        for g in unique_clusters:
            mask = cluster_ids == g
            score_g = Xd[mask].T @ resid[mask]
            meat += np.outer(score_g, score_g)
        correction = (G / max(G - 1, 1)) * ((n - 1) / max(n - k, 1))
        cov = correction * (XtX_inv @ meat @ XtX_inv)
        se_type = "cluster-robust"
        df = G - 1
    else:
        # HC3 heteroskedasticity-robust sandwich covariance
        h = np.sum((Xd @ XtX_inv) * Xd, axis=1)
        denom = np.clip(1.0 - h, 1e-4, None)
        scaled_resid = (resid / denom) ** 2
        meat = Xd.T @ (scaled_resid[:, None] * Xd)
        cov = XtX_inv @ meat @ XtX_inv
        se_type = "HC3 heteroskedasticity-robust"
        df = max(n - k, 1)

    bse = np.sqrt(np.clip(np.diag(cov), 0.0, None))
    return beta, bse, r2, se_type, df


def run_did(
    X: np.ndarray,
    T: np.ndarray,
    Y: np.ndarray,
    feature_names: List[str],
    time_arr: Optional[np.ndarray],
    time_mapping: Optional[Dict[str, Any]] = None,
    unit_arr: Optional[np.ndarray] = None,
    ci_level: float = 0.95,
) -> Dict[str, Any]:
    """
    Difference-in-Differences (DiD) estimator.
    Identifies ATT via interaction (TreatmentGroup * PostPeriod) with covariate adjustment.
    """
    if time_arr is None:
        raise ValueError(
            "Difference-in-Differences (DiD) requires a binary Time/Period column (Pre vs Post). "
            "Please select a Time Period column in the analysis configuration."
        )

    cells = {
        "controlPre": ((T == 0) & (time_arr == 0)).sum(),
        "controlPost": ((T == 0) & (time_arr == 1)).sum(),
        "treatedPre": ((T == 1) & (time_arr == 0)).sum(),
        "treatedPost": ((T == 1) & (time_arr == 1)).sum(),
    }
    empty_cells = [k for k, v in cells.items() if int(v) < 2]
    if empty_cells:
        raise ValueError(
            f"DiD requires observations in all 4 group-by-period cells. Insufficient observations in: {', '.join(empty_cells)}."
        )

    x_mean = X.mean(axis=0)
    x_std = np.where(X.std(axis=0) > 1e-12, X.std(axis=0), 1.0)
    Xs = (X - x_mean) / x_std

    interaction = T * time_arr
    design_const = np.column_stack([np.ones(len(Y)), T, time_arr, interaction, Xs])

    beta, bse, r2, se_type, df = _ols_robust(design_const, Y, cluster_ids=unit_arr)

    # Interaction term is index 3 (const=0, T=1, time=2, T*time=3)
    att_est = float(beta[3])
    att_se = float(bse[3])
    att_stats = ci_and_pvalue(att_est, att_se, ci_level=ci_level, df=df)

    mean_c_pre = float(np.mean(Y[(T == 0) & (time_arr == 0)]))
    mean_c_post = float(np.mean(Y[(T == 0) & (time_arr == 1)]))
    mean_t_pre = float(np.mean(Y[(T == 1) & (time_arr == 0)]))
    mean_t_post = float(np.mean(Y[(T == 1) & (time_arr == 1)]))

    balance = compute_covariate_balance(X, T, feature_names)
    raw_summary = group_outcome_summary(Y[time_arr == 1], T[time_arr == 1])
    after_summary = {
        "treatedMean": round(mean_t_post, 4),
        "treatedStd": round(float(np.std(Y[(T == 1) & (time_arr == 1)], ddof=1)), 4),
        "treatedN": int(cells["treatedPost"]),
        "controlMean": round(mean_t_pre + (mean_c_post - mean_c_pre), 4),
        "controlStd": round(float(np.std(Y[(T == 0) & (time_arr == 1)], ddof=1)), 4),
        "controlN": int(cells["controlPost"]),
        "rawDifference": round(att_est, 4),
    }

    warnings = [
        "DiD relies on the Parallel Trends assumption: absent treatment, treated and control groups would have followed parallel outcome trajectories.",
        f"Standard errors computed using {se_type} covariance estimator.",
    ]

    return {
        "method": "did",
        "methodLabel": "Difference-in-Differences (DiD)",
        "estimands": {
            "ate": {
                "estimate": None,
                "se": None,
                "ciLower": None,
                "ciUpper": None,
                "pValue": None,
                "statSignificant": None,
                "available": False,
                "unavailableReason": "Difference-in-Differences identifies the Average Treatment Effect on the Treated (ATT) under parallel trends; population ATE is not directly identified without homogeneous treatment effect assumptions.",
            },
            "att": {**att_stats, "available": True, "unavailableReason": None},
        },
        "groupComparison": {
            "before": raw_summary,
            "after": after_summary,
        },
        "didDiagnostics": {
            "timeMapping": time_mapping,
            "cellCounts": {k: int(v) for k, v in cells.items()},
            "means": {
                "controlPre": round(mean_c_pre, 4),
                "controlPost": round(mean_c_post, 4),
                "treatedPre": round(mean_t_pre, 4),
                "treatedPost": round(mean_t_post, 4),
                "counterfactualTreatedPost": round(mean_t_pre + (mean_c_post - mean_c_pre), 4),
                "unadjustedDid": round((mean_t_post - mean_t_pre) - (mean_c_post - mean_c_pre), 4),
            },
            "rSquared": round(r2, 4),
            "seType": se_type,
        },
        "propensityDiagnostics": None,
        "covariateBalance": balance,
        "outcomeDistribution": outcome_histogram(Y, T),
        "warnings": warnings,
        "parametersUsed": {"ciLevel": ci_level, "clustered": unit_arr is not None},
    }
