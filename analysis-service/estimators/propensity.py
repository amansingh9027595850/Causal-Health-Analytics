from typing import Any, Dict, List, Optional
import numpy as np
from scipy.optimize import minimize
from scipy.stats import rankdata


def _sigmoid(z: np.ndarray) -> np.ndarray:
    z_clip = np.clip(z, -35.0, 35.0)
    return 1.0 / (1.0 + np.exp(-z_clip))


def fit_logistic_l2(X: np.ndarray, T: np.ndarray, c_reg: float = 1.0) -> tuple[np.ndarray, np.ndarray, np.ndarray, float]:
    """Fit L2-regularized logistic regression using L-BFGS-B on standardized features."""
    mean = X.mean(axis=0)
    std = np.where(X.std(axis=0) > 1e-12, X.std(axis=0), 1.0)
    Xs = (X - mean) / std
    Xd = np.column_stack([np.ones(len(Xs)), Xs])
    lam = 1.0 / max(c_reg, 1e-4)

    def loss_and_grad(w: np.ndarray):
        logits = Xd @ w
        p = _sigmoid(logits)
        eps = 1e-12
        nll = -np.mean(T * np.log(p + eps) + (1.0 - T) * np.log(1.0 - p + eps))
        reg = 0.5 * (lam / len(T)) * np.sum(w[1:] ** 2)
        grad = (Xd.T @ (p - T)) / len(T)
        grad[1:] += (lam / len(T)) * w[1:]
        return float(nll + reg), grad

    w0 = np.zeros(Xd.shape[1], dtype=float)
    res = minimize(loss_and_grad, w0, jac=True, method="L-BFGS-B", options={"maxiter": 1000})
    return res.x, mean, std, float(res.fun)


def predict_logistic_proba(w: np.ndarray, mean: np.ndarray, std: np.ndarray, X: np.ndarray) -> np.ndarray:
    Xs = (X - mean) / std
    Xd = np.column_stack([np.ones(len(Xs)), Xs])
    return _sigmoid(Xd @ w)


def compute_roc_auc(y_true: np.ndarray, y_score: np.ndarray) -> float:
    """Exact ROC AUC via Mann-Whitney U rank statistic."""
    pos = y_true == 1
    n1 = int(pos.sum())
    n0 = int((~pos).sum())
    if n1 == 0 or n0 == 0:
        return 0.5
    ranks = rankdata(y_score)
    u1 = float(ranks[pos].sum() - n1 * (n1 + 1) / 2.0)
    return u1 / (n1 * n0)


def fit_propensity_scores(X: np.ndarray, T: np.ndarray, c_reg: float = 1.0) -> Dict[str, Any]:
    """Fit logistic propensity score model e(X) = P(T=1|X) with overlap diagnostics."""
    w, mean, std, _ = fit_logistic_l2(X, T, c_reg=c_reg)
    raw_ps = predict_logistic_proba(w, mean, std, X)
    clipped_ps = np.clip(raw_ps, 1e-4, 1.0 - 1e-4)

    ps_t = raw_ps[T == 1]
    ps_c = raw_ps[T == 0]

    common_min = max(float(ps_t.min()), float(ps_c.min()))
    common_max = min(float(ps_t.max()), float(ps_c.max()))
    has_common_support = common_min < common_max

    in_support = (raw_ps >= common_min) & (raw_ps <= common_max) if has_common_support else np.zeros_like(raw_ps, dtype=bool)
    support_pct = round(float(in_support.mean() * 100), 2)

    extreme_low = int((raw_ps < 0.05).sum())
    extreme_high = int((raw_ps > 0.95).sum())
    auc = float(compute_roc_auc(T, raw_ps))

    warnings: List[str] = []
    if not has_common_support:
        warnings.append(
            "Positivity / common support violation: treated and control propensity score ranges do not overlap."
        )
    elif support_pct < 80.0:
        warnings.append(
            f"Limited common support: only {support_pct}% of observations fall within the overlapping propensity range [{common_min:.3f}, {common_max:.3f}]."
        )
    if auc > 0.98:
        warnings.append(
            f"Near-complete separation detected (propensity c-statistic / AUC = {auc:.3f}); positivity assumption may be violated."
        )
    if extreme_low + extreme_high > 0.15 * len(raw_ps):
        warnings.append(
            f"{extreme_low + extreme_high} observations have extreme propensity scores (<0.05 or >0.95)."
        )

    return {
        "raw": raw_ps,
        "clipped": clipped_ps,
        "auc": round(auc, 4),
        "commonSupport": {
            "hasCommonSupport": bool(has_common_support),
            "min": round(common_min, 4) if has_common_support else None,
            "max": round(common_max, 4) if has_common_support else None,
            "inSupportPct": support_pct,
        },
        "treatedSummary": {
            "min": round(float(ps_t.min()), 4),
            "mean": round(float(ps_t.mean()), 4),
            "max": round(float(ps_t.max()), 4),
        },
        "controlSummary": {
            "min": round(float(ps_c.min()), 4),
            "mean": round(float(ps_c.mean()), 4),
            "max": round(float(ps_c.max()), 4),
        },
        "extremeCount": extreme_low + extreme_high,
        "warnings": warnings,
    }


def compute_ps_histogram(
    ps: np.ndarray,
    T: np.ndarray,
    weights: Optional[np.ndarray] = None,
    bins: int = 12,
) -> List[Dict[str, Any]]:
    """Build binned propensity score distribution for treated and control groups."""
    edges = np.linspace(0.0, 1.0, bins + 1)
    ps_t = ps[T == 1]
    ps_c = ps[T == 0]

    w_t = weights[T == 1] if weights is not None else None
    w_c = weights[T == 0] if weights is not None else None

    hist_t, _ = np.histogram(ps_t, bins=edges, weights=w_t)
    hist_c, _ = np.histogram(ps_c, bins=edges, weights=w_c)

    sum_t = float(hist_t.sum()) or 1.0
    sum_c = float(hist_c.sum()) or 1.0

    rows: List[Dict[str, Any]] = []
    for i in range(bins):
        rows.append(
            {
                "bin": f"{edges[i]:.2f}-{edges[i+1]:.2f}",
                "midpoint": round(float((edges[i] + edges[i + 1]) / 2.0), 3),
                "treatedDensity": round(float(hist_t[i] / sum_t * 100), 2),
                "controlDensity": round(float(hist_c[i] / sum_c * 100), 2),
                "treatedCount": round(float(hist_t[i]), 2),
                "controlCount": round(float(hist_c[i]), 2),
            }
        )
    return rows
