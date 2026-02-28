"""
metrics.py — pure evaluation functions for GRU model analytics.

All functions operate on original-scale (inverse-transformed) arrays.
"""

import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import math


# ─────────────────────────────────────────────────────────────
# GRU metrics
# ─────────────────────────────────────────────────────────────

def compute_gru_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict:
    """
    Compute MAE, RMSE, R² between GRU predictions and true values.
    Both arrays must be 1-D and the same length, in original scale.
    """
    y_true = np.array(y_true).flatten()
    y_pred = np.array(y_pred).flatten()

    mae  = float(mean_absolute_error(y_true, y_pred))
    rmse = float(math.sqrt(mean_squared_error(y_true, y_pred)))
    r2   = float(r2_score(y_true, y_pred))

    return {
        "mae":  round(mae,  4),
        "rmse": round(rmse, 4),
        "r2":   round(r2,   4),
    }


# ─────────────────────────────────────────────────────────────
# Moving-Average baseline metrics
# ─────────────────────────────────────────────────────────────

BASELINE_WINDOW = 3


def compute_baseline_metrics(val_orig: np.ndarray, window: int = BASELINE_WINDOW) -> dict:
    """
    Compute Moving Average baseline metrics on validation ground truth.

    Baseline prediction at position t = mean of val_orig[t-window : t].
    Alignment:
        baseline_preds   → indices  window .. len(val_orig)-1
        y_true (sliced)  → val_orig[window:]

    Returns a dict with mae, rmse, r2, or a dict with "note" if not enough points.
    """
    val_orig = np.array(val_orig).flatten()

    if len(val_orig) <= window:
        return {
            "name": f"Moving Average ({window})",
            "mae":  None,
            "rmse": None,
            "r2":   None,
            "baseline_note": "Not enough validation points",
        }

    baseline_preds = np.array([
        np.mean(val_orig[i : i + window])
        for i in range(len(val_orig) - window)
    ])
    y_true = val_orig[window:]

    mae  = float(mean_absolute_error(y_true, baseline_preds))
    rmse = float(math.sqrt(mean_squared_error(y_true, baseline_preds)))
    r2   = float(r2_score(y_true, baseline_preds))

    return {
        "name": f"Moving Average ({window})",
        "mae":  round(mae,  4),
        "rmse": round(rmse, 4),
        "r2":   round(r2,   4),
    }
