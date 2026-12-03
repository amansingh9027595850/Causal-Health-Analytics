from typing import Any, Dict, List
import numpy as np
from scipy.spatial.distance import cdist
from estimators.propensity import fit_propensity_scores, compute_ps_histogram
from estimators.balance import compute_covariate_balance
from causal_methods.common import ci_and_pvalue, group_outcome_summary, outcome_histogram


def run_psm(
    X: np.ndarray,
    T: np.ndarray,
    Y: np.ndarray,
    feature_names: List[str],
    caliper: float = 0.2,
    ratio: int = 1,
    replace: bool = True,
    ci_level: float = 0.95,
    n_boot: int = 150,
) -> Dict[str, Any]:
    """
    Propensity Score Matching (PSM) on logit(e(X)).
    Estimates ATT from treated-to-control matching and ATE via bidirectional matching.
    """
    ps_info = fit_propensity_scores(X, T)
    ps = ps_info["clipped"]
    logit_ps = np.log(ps / (1.0 - ps))
    caliper_dist = caliper * float(np.std(logit_ps, ddof=1)) if caliper and caliper > 0 else np.inf

    t_idx = np.where(T == 1)[0]
    c_idx = np.where(T == 0)[0]

    # Treated -> Control matching (for ATT)
    dist_tc = cdist(logit_ps[t_idx, None], logit_ps[c_idx, None], metric="euclidean")
    matched_t: List[int] = []
    matched_c: List[int] = []
    used_c = set()
    att_diffs: List[float] = []

    # Sort treated randomly/deterministically to reduce order bias when replace=False
    order_t = np.arange(len(t_idx))
    for i in order_t:
        row_d = dist_tc[i].copy()
        if not replace:
            for j_used in used_c:
                row_d[j_used] = np.inf
        sorted_c_pos = np.argsort(row_d)
        chosen_c_pos = [
            j for j in sorted_c_pos[:ratio] if row_d[j] <= caliper_dist
        ]
        if not chosen_c_pos:
            continue
        if not replace:
            for j in chosen_c_pos:
                used_c.add(j)
        ti = int(t_idx[i])
        ci_list = [int(c_idx[j]) for j in chosen_c_pos]
        matched_t.extend([ti] * len(ci_list))
        matched_c.extend(ci_list)
        att_diffs.append(float(Y[ti] - np.mean(Y[ci_list])))

    if len(att_diffs) < 5:
        raise ValueError(
            f"PSM could only match {len(att_diffs)} treated units within caliper={caliper}. "
            "Common support is insufficient; try increasing the caliper or using IPTW/Doubly Robust estimation."
        )

    att_est = float(np.mean(att_diffs))
    att_se = float(np.std(att_diffs, ddof=1) / np.sqrt(len(att_diffs)))

    # Control -> Treated matching (for bidirectional ATE)
    dist_ct = dist_tc.T
    ate_diffs_c: List[float] = []
    for j in range(len(c_idx)):
        row_d = dist_ct[j]
        sorted_t_pos = np.argsort(row_d)
        chosen_t_pos = [i for i in sorted_t_pos[:ratio] if row_d[i] <= caliper_dist]
        if not chosen_t_pos:
            continue
        ci = int(c_idx[j])
        ti_list = [int(t_idx[i]) for i in chosen_t_pos]
        ate_diffs_c.append(float(np.mean(Y[ti_list]) - Y[ci]))

    # Weighted combination of treated and control imputed effects for ATE
    all_ate_diffs = att_diffs + ate_diffs_c
    if len(ate_diffs_c) >= 5:
        ate_est = float(np.mean(all_ate_diffs))
        # Bootstrap SE for bidirectional matching ATE
        rng = np.random.default_rng(42)
        boot_ates = []
        n_n = len(Y)
        for _ in range(min(n_boot, 200)):
            b_idx = rng.integers(0, n_n, size=n_n)
            Yb, Tb, lpb = Y[b_idx], T[b_idx], logit_ps[b_idx]
            tb = np.where(Tb == 1)[0]
            cb = np.where(Tb == 0)[0]
            if len(tb) < 3 or len(cb) < 3:
                continue
            d_b = cdist(lpb[tb, None], lpb[cb, None])
            b_t_diffs = [
                float(Yb[tb[ii]] - Yb[cb[np.argmin(d_b[ii])]])
                for ii in range(len(tb))
                if np.min(d_b[ii]) <= caliper_dist
            ]
            b_c_diffs = [
                float(Yb[tb[np.argmin(d_b[:, jj])]] - Yb[cb[jj]])
                for jj in range(len(cb))
                if np.min(d_b[:, jj]) <= caliper_dist
            ]
            if b_t_diffs and b_c_diffs:
                boot_ates.append(float(np.mean(b_t_diffs + b_c_diffs)))
        ate_se = float(np.std(boot_ates, ddof=1)) if len(boot_ates) > 10 else float(np.std(all_ate_diffs, ddof=1) / np.sqrt(len(all_ate_diffs)))
        ate_stats = ci_and_pvalue(ate_est, ate_se, ci_level=ci_level)
        ate_available = True
        ate_note = None
    else:
        ate_stats = {"estimate": None, "se": None, "ciLower": None, "ciUpper": None, "pValue": None, "statSignificant": None}
        ate_available = False
        ate_note = "Insufficient matched control units within caliper to reliably estimate population ATE."

    att_stats = ci_and_pvalue(att_est, att_se, ci_level=ci_level, df=len(att_diffs) - 1)

    matched_t_arr = np.array(matched_t, dtype=int)
    matched_c_arr = np.array(matched_c, dtype=int)

    balance = compute_covariate_balance(
        X, T, feature_names, matched_t_idx=matched_t_arr, matched_c_idx=matched_c_arr
    )

    # Matched PS histogram
    matched_all_idx = np.concatenate([matched_t_arr, matched_c_arr])
    ps_after = compute_ps_histogram(ps[matched_all_idx], T[matched_all_idx])
    ps_before = compute_ps_histogram(ps, T)

    raw_summary = group_outcome_summary(Y, T)
    matched_Y = np.concatenate([Y[matched_t_arr], Y[matched_c_arr]])
    matched_T = np.concatenate([np.ones(len(matched_t_arr)), np.zeros(len(matched_c_arr))])
    matched_summary = group_outcome_summary(matched_Y, matched_T)

    warnings = list(ps_info["warnings"])
    unmatched_t = int(len(t_idx) - len(att_diffs))
    if unmatched_t > 0:
        warnings.append(f"{unmatched_t} of {len(t_idx)} treated units could not be matched within the caliper.")
    if balance["maxAbsSmdAfter"] is not None and balance["maxAbsSmdAfter"] > 0.1:
        warnings.append(
            f"Residual covariate imbalance remains after matching (max |SMD| = {balance['maxAbsSmdAfter']:.3f} > 0.10)."
        )

    return {
        "method": "psm",
        "methodLabel": "Propensity Score Matching (PSM)",
        "estimands": {
            "ate": {**ate_stats, "available": ate_available, "unavailableReason": ate_note},
            "att": {**att_stats, "available": True, "unavailableReason": None},
        },
        "groupComparison": {
            "before": raw_summary,
            "after": matched_summary,
        },
        "propensityDiagnostics": {
            **{k: v for k, v in ps_info.items() if k not in ("raw", "clipped")},
            "distributionBefore": ps_before,
            "distributionAfter": ps_after,
            "matchedPairs": len(att_diffs),
            "unmatchedTreated": unmatched_t,
        },
        "covariateBalance": balance,
        "outcomeDistribution": outcome_histogram(Y, T),
        "warnings": warnings,
        "parametersUsed": {"caliper": caliper, "ratio": ratio, "replace": replace, "ciLevel": ci_level},
    }
