from typing import Any, Dict, List, Optional
import numpy as np


def _weighted_mean_and_var(x: np.ndarray, w: Optional[np.ndarray] = None) -> tuple[float, float]:
    if len(x) == 0:
        return 0.0, 0.0
    if w is None:
        mean = float(np.mean(x))
        var = float(np.var(x, ddof=1)) if len(x) > 1 else 0.0
        return mean, var

    w_sum = float(np.sum(w))
    if w_sum <= 0:
        return 0.0, 0.0
    mean = float(np.sum(w * x) / w_sum)
    var = float(np.sum(w * (x - mean) ** 2) / w_sum)
    return mean, var


def compute_covariate_balance(
    X: np.ndarray,
    T: np.ndarray,
    feature_names: List[str],
    post_weights: Optional[np.ndarray] = None,
    matched_t_idx: Optional[np.ndarray] = None,
    matched_c_idx: Optional[np.ndarray] = None,
) -> Dict[str, Any]:
    """Compute Standardized Mean Differences (SMD) before and after adjustment."""
    rows: List[Dict[str, Any]] = []
    t_mask = T == 1
    c_mask = T == 0

    for j, name in enumerate(feature_names):
        col = X[:, j]
        m1_raw, v1_raw = _weighted_mean_and_var(col[t_mask])
        m0_raw, v0_raw = _weighted_mean_and_var(col[c_mask])
        pooled_sd_raw = np.sqrt((v1_raw + v0_raw) / 2.0)
        smd_before = (m1_raw - m0_raw) / pooled_sd_raw if pooled_sd_raw > 1e-12 else 0.0

        smd_after: Optional[float] = None
        m1_after: Optional[float] = None
        m0_after: Optional[float] = None

        if matched_t_idx is not None and matched_c_idx is not None and len(matched_t_idx) > 0:
            m1_after, v1_after = _weighted_mean_and_var(col[matched_t_idx])
            m0_after, v0_after = _weighted_mean_and_var(col[matched_c_idx])
            # Standard practice uses pre-matching pooled SD in denominator for comparability
            denom = pooled_sd_raw if pooled_sd_raw > 1e-12 else np.sqrt((v1_after + v0_after) / 2.0)
            smd_after = (m1_after - m0_after) / denom if denom > 1e-12 else 0.0
        elif post_weights is not None:
            m1_after, v1_after = _weighted_mean_and_var(col[t_mask], post_weights[t_mask])
            m0_after, v0_after = _weighted_mean_and_var(col[c_mask], post_weights[c_mask])
            denom = pooled_sd_raw if pooled_sd_raw > 1e-12 else np.sqrt((v1_after + v0_after) / 2.0)
            smd_after = (m1_after - m0_after) / denom if denom > 1e-12 else 0.0

        rows.append(
            {
                "covariate": name,
                "treatedMeanBefore": round(m1_raw, 4),
                "controlMeanBefore": round(m0_raw, 4),
                "smdBefore": round(float(smd_before), 4),
                "absSmdBefore": round(float(abs(smd_before)), 4),
                "treatedMeanAfter": round(m1_after, 4) if m1_after is not None else None,
                "controlMeanAfter": round(m0_after, 4) if m0_after is not None else None,
                "smdAfter": round(float(smd_after), 4) if smd_after is not None else None,
                "absSmdAfter": round(float(abs(smd_after)), 4) if smd_after is not None else None,
                "balancedAfter": bool(abs(smd_after) < 0.1) if smd_after is not None else None,
            }
        )

    abs_before = [r["absSmdBefore"] for r in rows]
    abs_after = [r["absSmdAfter"] for r in rows if r["absSmdAfter"] is not None]

    return {
        "covariates": rows,
        "maxAbsSmdBefore": round(max(abs_before), 4) if abs_before else 0.0,
        "meanAbsSmdBefore": round(float(np.mean(abs_before)), 4) if abs_before else 0.0,
        "maxAbsSmdAfter": round(max(abs_after), 4) if abs_after else None,
        "meanAbsSmdAfter": round(float(np.mean(abs_after)), 4) if abs_after else None,
        "balancedCountAfter": sum(1 for v in abs_after if v < 0.1) if abs_after else None,
        "totalCovariates": len(rows),
    }
