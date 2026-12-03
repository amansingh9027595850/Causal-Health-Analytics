from typing import Any, Dict, List, Optional
import numpy as np
from estimators.propensity import fit_propensity_scores, compute_ps_histogram
from estimators.balance import compute_covariate_balance
from causal_methods.common import ci_and_pvalue, group_outcome_summary, outcome_histogram
from causal_methods.doubly_robust import _kfold_indices


class _WeightedTreeNode:
    __slots__ = ("feature", "threshold", "left", "right", "value")

    def __init__(self, feature=None, threshold=None, left=None, right=None, value=None):
        self.feature = feature
        self.threshold = threshold
        self.left = left
        self.right = right
        self.value = value


def _fit_weighted_tree(
    X: np.ndarray,
    y: np.ndarray,
    w: np.ndarray,
    min_samples_leaf: int,
    max_depth: int,
    max_features: int,
    rng: np.random.Generator,
    importances: np.ndarray,
    depth: int = 0,
) -> _WeightedTreeNode:
    w_sum = float(np.sum(w))
    val = float(np.sum(w * y) / w_sum) if w_sum > 1e-12 else float(np.mean(y))
    if depth >= max_depth or len(y) < 2 * min_samples_leaf or np.std(y) < 1e-10:
        return _WeightedTreeNode(value=val)

    n_feat = X.shape[1]
    feat_candidates = rng.choice(n_feat, size=min(max_features, n_feat), replace=False)

    best_gain = 0.0
    best_feat = None
    best_thresh = None
    best_left_mask = None

    total_wy = float(np.sum(w * y))
    parent_score = (total_wy ** 2) / max(w_sum, 1e-12)

    for f in feat_candidates:
        col = X[:, f]
        qs = np.unique(np.quantile(col, np.linspace(0.1, 0.9, 9)))
        for thresh in qs:
            left_mask = col <= thresh
            n_left = int(left_mask.sum())
            n_right = len(y) - n_left
            if n_left < min_samples_leaf or n_right < min_samples_leaf:
                continue
            wl = float(np.sum(w[left_mask]))
            wr = w_sum - wl
            if wl <= 1e-12 or wr <= 1e-12:
                continue
            wyl = float(np.sum(w[left_mask] * y[left_mask]))
            wyr = total_wy - wyl
            gain = (wyl ** 2) / wl + (wyr ** 2) / wr - parent_score
            if gain > best_gain:
                best_gain = gain
                best_feat = int(f)
                best_thresh = float(thresh)
                best_left_mask = left_mask

    if best_feat is None:
        return _WeightedTreeNode(value=val)

    importances[best_feat] += best_gain
    left_node = _fit_weighted_tree(
        X[best_left_mask], y[best_left_mask], w[best_left_mask], min_samples_leaf, max_depth, max_features, rng, importances, depth + 1
    )
    right_mask = ~best_left_mask
    right_node = _fit_weighted_tree(
        X[right_mask], y[right_mask], w[right_mask], min_samples_leaf, max_depth, max_features, rng, importances, depth + 1
    )
    return _WeightedTreeNode(feature=best_feat, threshold=best_thresh, left=left_node, right=right_node)


def _predict_tree(node: _WeightedTreeNode, X: np.ndarray) -> np.ndarray:
    if node.value is not None:
        return np.full(len(X), node.value, dtype=float)
    mask = X[:, node.feature] <= node.threshold
    out = np.empty(len(X), dtype=float)
    if np.any(mask):
        out[mask] = _predict_tree(node.left, X[mask])
    if np.any(~mask):
        out[~mask] = _predict_tree(node.right, X[~mask])
    return out


def _fit_and_predict_forest(
    X_tr: np.ndarray,
    y_tr: np.ndarray,
    X_te: np.ndarray,
    sample_weight: Optional[np.ndarray] = None,
    n_trees: int = 80,
    min_samples_leaf: int = 6,
    max_depth: int = 6,
    seed: int = 42,
) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    n_tr, n_feat = X_tr.shape
    w_all = np.ones(n_tr, dtype=float) if sample_weight is None else sample_weight
    max_feat = max(1, int(np.sqrt(n_feat))) if n_feat > 3 else n_feat
    preds = np.zeros(len(X_te), dtype=float)
    importances = np.zeros(n_feat, dtype=float)

    for _ in range(n_trees):
        boot = rng.integers(0, n_tr, size=n_tr)
        tree = _fit_weighted_tree(
            X_tr[boot], y_tr[boot], w_all[boot], min_samples_leaf, max_depth, max_feat, rng, importances
        )
        preds += _predict_tree(tree, X_te) / n_trees

    imp_sum = float(np.sum(importances))
    if imp_sum > 0:
        importances /= imp_sum
    return preds, importances


def run_causal_forest(
    X: np.ndarray,
    T: np.ndarray,
    Y: np.ndarray,
    feature_names: List[str],
    is_binary_outcome: bool = False,
    n_trees: int = 80,
    n_folds: int = 5,
    ci_level: float = 0.95,
) -> Dict[str, Any]:
    """
    Causal Forest via Orthogonalized Double Machine Learning (R-Learner + Honest Forest).
    Uses pure NumPy bootstrap tree ensembles for cross-fitted nuisance functions and CATE estimation.
    """
    ps_info = fit_propensity_scores(X, T)
    n = len(Y)
    folds = min(n_folds, max(2, int(min((T == 1).sum(), (T == 0).sum()))))
    trees_nuisance = min(n_trees, 60)

    m_hat = np.zeros(n)
    e_hat = np.zeros(n)
    mu1_hat = np.zeros(n)
    mu0_hat = np.zeros(n)

    for fold_i, (tr, te) in enumerate(_kfold_indices(n, folds)):
        e_pred, _ = _fit_and_predict_forest(X[tr], T[tr], X[te], n_trees=trees_nuisance, seed=100 + fold_i)
        e_hat[te] = np.clip(e_pred, 0.02, 0.98)

        m_pred, _ = _fit_and_predict_forest(X[tr], Y[tr], X[te], n_trees=trees_nuisance, seed=200 + fold_i)
        m_hat[te] = m_pred

        mu1_pred, _ = _fit_and_predict_forest(
            X[tr][T[tr] == 1], Y[tr][T[tr] == 1], X[te], n_trees=trees_nuisance, seed=300 + fold_i
        )
        mu0_pred, _ = _fit_and_predict_forest(
            X[tr][T[tr] == 0], Y[tr][T[tr] == 0], X[te], n_trees=trees_nuisance, seed=400 + fold_i
        )
        mu1_hat[te] = mu1_pred
        mu0_hat[te] = mu0_pred

    y_res = Y - m_hat
    t_res = T - e_hat
    t_res_safe = np.where(np.abs(t_res) < 0.05, np.sign(t_res) * 0.05 + (t_res == 0) * 0.05, t_res)
    pseudo_outcome = y_res / t_res_safe
    sample_weights = t_res ** 2

    tau_hat = np.zeros(n)
    importances = np.zeros(X.shape[1])
    for fold_i, (tr, te) in enumerate(_kfold_indices(n, folds, seed=99)):
        tau_pred, imp = _fit_and_predict_forest(
            X[tr],
            pseudo_outcome[tr],
            X[te],
            sample_weight=sample_weights[tr],
            n_trees=n_trees,
            min_samples_leaf=max(5, int(0.03 * len(tr))),
            seed=500 + fold_i,
        )
        tau_hat[te] = tau_pred
        importances += imp / folds

    psi_ate = (
        (mu1_hat - mu0_hat)
        + (T * (Y - mu1_hat) / e_hat)
        - ((1.0 - T) * (Y - mu0_hat) / (1.0 - e_hat))
    )
    ate_est = float(np.mean(psi_ate))
    ate_se = float(np.sqrt(np.var(psi_ate, ddof=1) / n))
    ate_stats = ci_and_pvalue(ate_est, ate_se, ci_level=ci_level)

    p_treat = float(np.mean(T))
    psi_att = (
        (T / p_treat) * (Y - mu0_hat)
        - ((1.0 - T) * e_hat / (p_treat * (1.0 - e_hat))) * (Y - mu0_hat)
    )
    att_est = float(np.mean(psi_att))
    att_se = float(np.sqrt(np.var(psi_att, ddof=1) / n))
    att_stats = ci_and_pvalue(att_est, att_se, ci_level=ci_level)

    heterogeneity_drivers = sorted(
        [
            {"feature": feature_names[i], "importance": round(float(importances[i]), 4)}
            for i in range(len(feature_names))
        ],
        key=lambda r: r["importance"],
        reverse=True,
    )[:10]

    hist_counts, hist_edges = np.histogram(tau_hat, bins=10)
    cate_dist = [
        {"bucket": f"{hist_edges[i]:.3f} to {hist_edges[i+1]:.3f}", "count": int(hist_counts[i])}
        for i in range(len(hist_counts))
    ]

    w_ate = np.where(T == 1, p_treat / e_hat, (1.0 - p_treat) / (1.0 - e_hat))
    balance = compute_covariate_balance(X, T, feature_names, post_weights=w_ate)
    ps_before = compute_ps_histogram(e_hat, T)
    ps_after = compute_ps_histogram(e_hat, T, weights=w_ate)

    raw_summary = group_outcome_summary(Y, T)
    adj_summary = {
        "treatedMean": round(float(np.mean(mu1_hat)), 4),
        "treatedStd": round(float(np.std(mu1_hat, ddof=1)), 4),
        "treatedN": int(n),
        "controlMean": round(float(np.mean(mu0_hat)), 4),
        "controlStd": round(float(np.std(mu0_hat, ddof=1)), 4),
        "controlN": int(n),
        "rawDifference": round(ate_est, 4),
    }

    return {
        "method": "causal_forest",
        "methodLabel": "Causal Forest (Orthogonal R-Learner Forest)",
        "estimands": {
            "ate": {**ate_stats, "available": True, "unavailableReason": None},
            "att": {**att_stats, "available": True, "unavailableReason": None},
        },
        "groupComparison": {"before": raw_summary, "after": adj_summary},
        "propensityDiagnostics": {
            **{k: v for k, v in ps_info.items() if k not in ("raw", "clipped")},
            "distributionBefore": ps_before,
            "distributionAfter": ps_after,
        },
        "causalForestDiagnostics": {
            "cateMean": round(float(np.mean(tau_hat)), 4),
            "cateStd": round(float(np.std(tau_hat, ddof=1)), 4),
            "cateMin": round(float(np.min(tau_hat)), 4),
            "cateQ25": round(float(np.quantile(tau_hat, 0.25)), 4),
            "cateMedian": round(float(np.median(tau_hat)), 4),
            "cateQ75": round(float(np.quantile(tau_hat, 0.75)), 4),
            "cateMax": round(float(np.max(tau_hat)), 4),
            "cateDistribution": cate_dist,
            "heterogeneityDrivers": heterogeneity_drivers,
        },
        "covariateBalance": balance,
        "outcomeDistribution": outcome_histogram(Y, T),
        "warnings": list(ps_info["warnings"]),
        "parametersUsed": {"nTrees": n_trees, "nFolds": folds, "ciLevel": ci_level},
    }
