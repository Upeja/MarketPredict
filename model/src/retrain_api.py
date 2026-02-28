"""
retrain_api.py — Retrain a single product model and compute / persist analytics.

POST /retrain?product=<str>

Steps performed:
  1. Load dataset for product (time-series order, no shuffle)
  2. Build sliding-window sequences with SEQ_LEN = 6
  3. 80 / 20 train / val split (temporal)
  4. Train GRU with validation_data to capture loss curves
  5. Compute GRU metrics (MAE, RMSE, R²) on val set (original scale)
  6. Compute Moving-Average(3) baseline metrics on val set
  7. Persist analytics to analytics_store.json
  8. Save updated .keras model + .pkl scaler
  9. Return full analytics dict in response
"""

from fastapi import APIRouter, HTTPException, Query
import numpy as np
import pandas as pd
from pathlib import Path
import re
import math
from datetime import datetime

import joblib
from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import GRU, Dense, Dropout, Input
from tensorflow.keras.callbacks import EarlyStopping

from .utils.metrics import compute_gru_metrics, compute_baseline_metrics
from .utils.analytics_store import save_analytics

router = APIRouter(prefix="/retrain", tags=["Retrain"])

# ── Paths ──────────────────────────────────────────────────────
ROOT      = Path(__file__).resolve().parents[1]
DATA      = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model_files"
MODEL_DIR.mkdir(parents=True, exist_ok=True)

# ── Config ─────────────────────────────────────────────────────
SEQ_LEN    = 6
EPOCHS     = 60
BATCH_SIZE = 8

def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)


@router.post("")
def retrain_product(
    product: str = Query(..., description="Product name to retrain"),
):
    """
    Retrain the GRU for one product, compute evaluation metrics,
    and persist analytics to analytics_store.json.
    """
    # ── Load data ─────────────────────────────────────────────
    try:
        df = pd.read_csv(DATA)
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="Dataset file not found.")

    df["month"] = pd.to_datetime(df["month"])
    df_p = df[df["product"] == product].sort_values("month")

    if df_p.empty:
        raise HTTPException(status_code=404, detail=f"Product '{product}' not found in dataset.")

    if len(df_p) < SEQ_LEN + 2:
        raise HTTPException(
            status_code=400,
            detail=f"Not enough data rows ({len(df_p)}) to train for '{product}'. Need at least {SEQ_LEN + 2}.",
        )

    dataset_size = len(df_p)

    # ── Scale ─────────────────────────────────────────────────
    values = df_p["value"].values.reshape(-1, 1)
    scaler = MinMaxScaler()
    scaled = scaler.fit_transform(values)

    # ── Build sequences ───────────────────────────────────────
    X, y = [], []
    for i in range(len(scaled) - SEQ_LEN):
        X.append(scaled[i : i + SEQ_LEN])
        y.append(scaled[i + SEQ_LEN][0])

    X = np.array(X)          # shape: (N, SEQ_LEN, 1)
    y = np.array(y)          # shape: (N,)

    # ── Train / val split (temporal – no shuffle) ─────────────
    split = max(1, int(len(X) * 0.8))
    X_train, X_val = X[:split], X[split:]
    y_train, y_val = y[:split], y[split:]

    # Original-scale val ground truth (for baseline)
    # val sequences start at index `split`, so the corresponding
    # original values start at index split + SEQ_LEN
    val_orig = values[split + SEQ_LEN :].flatten()

    # ── Build model ───────────────────────────────────────────
    model = Sequential([
        Input(shape=(SEQ_LEN, 1)),
        GRU(64),
        Dropout(0.2),
        Dense(1),
    ])
    model.compile(optimizer="adam", loss="mse")

    # ── Train ─────────────────────────────────────────────────
    callbacks = [
        EarlyStopping(
            monitor="val_loss",
            patience=10,
            restore_best_weights=True,
            verbose=0,
        )
    ]

    history = model.fit(
        X_train,
        y_train,
        epochs=EPOCHS,
        batch_size=BATCH_SIZE,
        validation_data=(X_val, y_val) if len(X_val) > 0 else None,
        callbacks=callbacks,
        verbose=0,
    )

    # ── Loss curves ───────────────────────────────────────────
    train_loss = [round(float(v), 6) for v in history.history["loss"]]
    val_loss   = [round(float(v), 6) for v in history.history.get("val_loss", [])]
    epochs_run = list(range(1, len(train_loss) + 1))

    # ── GRU metrics on val set ────────────────────────────────
    if len(X_val) > 0:
        preds_scaled = model.predict(X_val, verbose=0)
        y_pred_orig  = scaler.inverse_transform(preds_scaled).flatten()
        y_true_orig  = scaler.inverse_transform(y_val.reshape(-1, 1)).flatten()
        gru_metrics  = compute_gru_metrics(y_true_orig, y_pred_orig)
    else:
        gru_metrics = {"mae": None, "rmse": None, "r2": None,
                       "note": "Validation set empty — not enough data for split."}

    # ── Baseline metrics ──────────────────────────────────────
    baseline_metrics = compute_baseline_metrics(val_orig, window=3)

    # ── Save model + scaler ───────────────────────────────────
    safe_product = safe_name(product)
    model.save(MODEL_DIR / f"{safe_product}_gru.keras")
    joblib.dump(scaler, MODEL_DIR / f"{safe_product}_scaler.pkl")

    # ── Build analytics dict ──────────────────────────────────
    now = datetime.now().strftime("%Y-%m-%d %H:%M")

    analytics = {
        "product":       product,
        "dataset_size":  dataset_size,
        "last_retrained": now,
        "horizon":       90,
        "horizon_note":  (
            "Evaluation horizon parameter reserved; "
            "metrics computed on temporal validation split (last 20% of data)."
        ),
        "gru":      gru_metrics,
        "baseline": baseline_metrics,
        "loss": {
            "epochs": epochs_run,
            "train":  train_loss,
            "val":    val_loss,
        },
    }

    # ── Persist ───────────────────────────────────────────────
    save_analytics(product, analytics)

    return analytics
