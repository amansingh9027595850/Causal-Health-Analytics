from typing import Any, Dict, Optional, Tuple
import numpy as np
from scipy import stats


def ci_and_pvalue(estimate: float, se: float, ci_level: float = 0.95, df: Optional[int] = None) -> Dict[str, Any]:
    """Compute confidence interval and two-sided p-value from estimate and SE."""
    if se is None or np.isnan(se) or se <= 1e-12:
        return {
            "estimate": round(float(estimate), 6),
            "se": None,
            "ciLower": None,
            "ciUpper": None,
            "pValue": None,
            "statSignificant": None,
        }

    alpha = 1.0 - ci_level
    if df is not None and df > 0:
        crit = float(stats.t.ppf(1.0 - alpha / 2.0, df=df))
        t_stat = float(estimate / se)
        p_val = float(2.0 * stats.t.sf(abs(t_stat), df=df))
    else:
        crit = float(stats.norm.ppf(1.0 - alpha / 2.0))
        z_stat = float(estimate / se)
        p_val = float(2.0 * stats.norm.sf(abs(z_stat)))

    ci_low = float(estimate - crit * se)
    ci_high = float(estimate + crit * se)
    return {
        "estimate": round(float(estimate), 6),
        "se": round(float(se), 6),
        "ciLower": round(ci_low, 6),
        "ciUpper": round(ci_high, 6),
        "pValue": round(p_val, 6),
        "statSignificant": bool(p_val < alpha),
    }


def group_outcome_summary(
    Y: np.ndarray,
    T: np.ndarray,
    weights: Optional[np.ndarray] = None,
) -> Dict[str, Any]:
    """Compute treated and control outcome statistics (mean, std, count)."""
    y1 = Y[T == 1]
    y0 = Y[T == 0]

    if weights is None:
        m1 = float(np.mean(y1))
        s1 = float(np.std(y1, ddof=1)) if len(y1) > 1 else 0.0
        m0 = float(np.mean(y0))
        s0 = float(np.std(y0, ddof=1)) if len(y0) > 1 else 0.0
        n1, n0 = int(len(y1)), int(len(y0))
    else:
        w1 = weights[T == 1]
        w0 = weights[T == 0]
        sw1 = float(np.sum(w1)) or 1.0
        sw0 = float(np.sum(w0)) or 1.0
        m1 = float(np.sum(w1 * y1) / sw1)
        m0 = float(np.sum(w0 * y0) / sw0)
        s1 = float(np.sqrt(np.sum(w1 * (y1 - m1) ** 2) / sw1))
        s0 = float(np.sqrt(np.sum(w0 * (y0 - m0) ** 2) / sw0))
        n1 = round(float(sw1 ** 2 / (np.sum(w1 ** 2) or 1.0)), 1)
        n0 = round(float(sw0 ** 2 / (np.sum(w0 ** 2) or 1.0)), 1)

    return {
        "treatedMean": round(m1, 4),
        "treatedStd": round(s1, 4),
        "treatedN": n1,
        "controlMean": round(m0, 4),
        "controlStd": round(s0, 4),
        "controlN": n0,
        "rawDifference": round(m1 - m0, 4),
    }


def outcome_histogram(Y: np.ndarray, T: np.ndarray, bins: int = 10) -> list[Dict[str, Any]]:
    """Build outcome distribution comparison across treated and control."""
    unique_vals = np.unique(Y)
    if len(unique_vals) <= 6:
        rows = []
        for val in sorted(unique_vals):
            t_cnt = int(((Y == val) & (T == 1)).sum())
            c_cnt = int(((Y == val) & (T == 0)).sum())
            rows.append({
                "bucket": str(round(float(val), 3) if isinstance(val, float) else val),
                "treated": t_cnt,
                "control": c_cnt,
                "treatedPct": round(t_cnt / max(int((T == 1).sum()), 1) * 100, 2),
                "controlPct": round(c_cnt / max(int((T == 0).sum()), 1) * 100, 2),
            })
        return rows

    edges = np.linspace(float(Y.min()), float(Y.max()), bins + 1)
    ht, _ = np.histogram(Y[T == 1], bins=edges)
    hc, _ = np.histogram(Y[T == 0], bins=edges)
    nt = max(int((T == 1).sum()), 1)
    nc = max(int((T == 0).sum()), 1)
    rows = []
    for i in range(bins):
        rows.append({
            "bucket": f"{edges[i]:.1f}-{edges[i+1]:.1f}",
            "treated": int(ht[i]),
            "control": int(hc[i]),
            "treatedPct": round(float(ht[i] / nt * 100), 2),
            "controlPct": round(float(hc[i] / nc * 100), 2),
        })
    return rows
