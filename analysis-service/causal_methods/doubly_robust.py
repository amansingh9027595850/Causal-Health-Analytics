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


def _fit_ridge(X: np.ndarray, y: np.ndarray, alpha: float = 1.0) -> tuple[np.ndarray, float]:
    """Closed-form Ridge regression with unpenalized intercept."""
    x_mean = X.mean(axis=0)
    y_mean = float(y.mean())
    Xc = X - x_mean
    yc = y - y_mean
    A = Xc.T @ Xc + alpha * np.eye(X.shape[1])
    w = np.linalg.solve(A, Xc.T @ yc)
    b = y_mean - float(x_mean @ w)
    return w, b


def _kfold_indices(n: int, k: int, seed: int = 42) -> List[tuple[np.ndarray, np.ndarray]]:
    rng = np.random.default_rng(seed)
    idx = np.arange(n)
    rng.shuffle(idx)
    folds = np.array_split(idx, k)
    splits = []
    for i in range(k):
        test_idx = folds[i]
        train_idx = np.concatenate([folds[j] for j in range(k) if j != i])
        splits.append((train_idx, test_idx))
    return splits


def run_doubly_robust(
    X: np.ndarray,
    T: np.ndarray,
    Y: np.ndarray,
    feature_names: List[str],
    is_binary_outcome: bool = False,
    n_folds: int = 5,
    ci_level: float = 0.95,
) -> Dict[str, Any]:
    """
    Doubly Robust Estimation (Augmented Inverse Probability Weighting - AIPW)
    with K-fold cross-fitting and efficient influence function standard errors.
    """
    ps_info = fit_propensity_scores(X, T)
    n = len(Y)
    folds = min(n_folds, max(2, int(min((T == 1).sum(), (T == 0).sum()))))

    e_hat = np.zeros(n)
    mu1_hat = np.zeros(n)
    mu0_hat = np.zeros(n)

    for train_idx, test_idx in _kfold_indices(n, folds):
        X_tr_raw, X_te_raw = X[train_idx], X[test_idx]
        mean = X_tr_raw.mean(axis=0)
        std = np.where(X_tr_raw.std(axis=0) > 1e-12, X_tr_raw.std(axis=0), 1.0)
        X_tr = (X_tr_raw - mean) / std
        X_te = (X_te_raw - mean) / std
        T_tr = T[train_idx]
        Y_tr = Y[train_idx]

        pw, pm, ps_std, _ = fit_logistic_l2(X_tr, T_tr, c_reg=1.0)
        e_hat[test_idx] = np.clip(predict_logistic_proba(pw, pm, ps_std, X_te), 1e-3, 1.0 - 1e-3)

        if is_binary_outcome and len(np.unique(Y_tr[T_tr == 1])) == 2 and len(np.unique(Y_tr[T_tr == 0])) == 2:
            w1, m1, s1, _ = fit_logistic_l2(X_tr[T_tr == 1], Y_tr[T_tr == 1], c_reg=1.0)
            w0, m0, s0, _ = fit_logistic_l2(X_tr[T_tr == 0], Y_tr[T_tr == 0], c_reg=1.0)
            mu1_hat[test_idx] = predict_logistic_proba(w1, m1, s1, X_te)
            mu0_hat[test_idx] = predict_logistic_proba(w0, m0, s0, X_te)
        else:
            w1, b1 = _fit_ridge(X_tr[T_tr == 1], Y_tr[T_tr == 1], alpha=1.0)
            w0, b0 = _fit_ridge(X_tr[T_tr == 0], Y_tr[T_tr == 0], alpha=1.0)
            mu1_hat[test_idx] = X_te @ w1 + b1
            mu0_hat[test_idx] = X_te @ w0 + b0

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

    w_ate = np.where(T == 1, p_treat / e_hat, (1.0 - p_treat) / (1.0 - e_hat))
    balance = compute_covariate_balance(X, T, feature_names, post_weights=w_ate)
    ps_before = compute_ps_histogram(e_hat, T)
    ps_after = compute_ps_histogram(e_hat, T, weights=w_ate)

    raw_summary = group_outcome_summary(Y, T)
    adj_summary = {
        "treatedMean": round(float(np.mean(mu1_hat + T * (Y - mu1_hat) / e_hat)), 4),
        "treatedStd": round(float(np.std(mu1_hat, ddof=1)), 4),
        "treatedN": int(n),
        "controlMean": round(float(np.mean(mu0_hat + (1.0 - T) * (Y - mu0_hat) / (1.0 - e_hat))), 4),
        "controlStd": round(float(np.std(mu0_hat, ddof=1)), 4),
        "controlN": int(n),
        "rawDifference": round(ate_est, 4),
    }

    warnings = list(ps_info["warnings"])
    if balance["maxAbsSmdAfter"] is not None and balance["maxAbsSmdAfter"] > 0.1:
        warnings.append(
            f"Weighted propensity component has max |SMD| = {balance['maxAbsSmdAfter']:.3f}; AIPW outcome regression still guards against bias if outcome model is well-specified."
        )

    return {
        "method": "doubly_robust",
        "methodLabel": "Doubly Robust Estimation (AIPW)",
        "estimands": {
            "ate": {**ate_stats, "available": True, "unavailableReason": None},
            "att": {**att_stats, "available": True, "unavailableReason": None},
        },
        "groupComparison": {
            "before": raw_summary,
            "after": adj_summary,
        },
        "propensityDiagnostics": {
            **{k: v for k, v in ps_info.items() if k not in ("raw", "clipped")},
            "distributionBefore": ps_before,
            "distributionAfter": ps_after,
            "crossValidationFolds": folds,
        },
        "covariateBalance": balance,
        "outcomeDistribution": outcome_histogram(Y, T),
        "warnings": warnings,
        "parametersUsed": {"nFolds": folds, "ciLevel": ci_level},
    }
