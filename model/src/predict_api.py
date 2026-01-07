# model/src/predict_api.py

from fastapi import APIRouter, HTTPException
import numpy as np
import pandas as pd
from tensorflow.keras.models import load_model
import joblib
from pathlib import Path
import re

router = APIRouter(prefix="/predict", tags=["Predict"])

# --------------------------------------------------
# Paths & Config
# --------------------------------------------------
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model_files"

SEQ_LEN = 6

# --------------------------------------------------
# Helpers
# --------------------------------------------------
def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)

def smooth_prediction(pred, last, alpha=0.6):
    """Reduce sudden spikes/drops"""
    return alpha * pred + (1 - alpha) * last

def apply_growth_cap(pred, last, max_growth=0.40):
    """Prevent unrealistic jumps"""
    max_allowed = last * (1 + max_growth)
    return min(pred, max_allowed)

def apply_floor(pred, recent_avg, min_ratio=0.75):
    """Protect low sellers"""
    floor = recent_avg * min_ratio
    return max(pred, floor)

def december_guard(pred, last, month):
    """December must not go negative for seasonal items"""
    if month == 12 and pred < last:
        return last * 1.05
    return pred

# --------------------------------------------------
# Seasonal uplift (BUSINESS logic only)
# --------------------------------------------------
SEASONAL_PROFILE = {
    "Ankle Shoes": {4: 1.15, 12: 1.35},
    "Formal Shoes": {4: 1.10, 12: 1.30},
    "Sandals": {4: 1.30, 12: 1.15},
}

def seasonal_uplift(product, month):
    return SEASONAL_PROFILE.get(product, {}).get(month, 1.0)

# --------------------------------------------------
# API
# --------------------------------------------------
@router.get("/next")
def predict_next(product: str):

    # -----------------------------
    # Load data
    # -----------------------------
    df = pd.read_csv(DATA)
    df["month"] = pd.to_datetime(df["month"])

    df_p = df[df["product"] == product].sort_values("month")

    if len(df_p) < SEQ_LEN:
        raise HTTPException(status_code=400, detail="Not enough data")

    # -----------------------------
    # Load model & scaler
    # -----------------------------
    safe_product = safe_name(product)

    model_path = MODEL_DIR / f"{safe_product}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

    if not model_path.exists() or not scaler_path.exists():
        raise HTTPException(status_code=404, detail="Model not found")

    model = load_model(model_path)
    scaler = joblib.load(scaler_path)

    # -----------------------------
    # Prepare GRU input (✅ ONE FEATURE ONLY)
    # -----------------------------
    last_values = df_p["value"].tail(SEQ_LEN).values.reshape(-1, 1)
    scaled = scaler.transform(last_values)

    X = scaled.reshape(1, SEQ_LEN, 1)

    # -----------------------------
    # Model prediction
    # -----------------------------
    pred_scaled = model.predict(X, verbose=0)
    base_pred = scaler.inverse_transform(pred_scaled)[0][0]

    # -----------------------------
    # Business context
    # -----------------------------
    last_month_sales = df_p["value"].iloc[-1]
    recent_avg = df_p["value"].tail(3).mean()

    # -----------------------------
    # Stabilisation pipeline
    # -----------------------------
    smoothed = smooth_prediction(base_pred, last_month_sales)

    next_month = (df_p["month"].iloc[-1] + pd.DateOffset(months=1)).month
    uplift = seasonal_uplift(product, next_month)

    seasonal_adjusted = smoothed * uplift
    capped = apply_growth_cap(seasonal_adjusted, last_month_sales)
    floored = apply_floor(capped, recent_avg)
    final_pred = december_guard(floored, last_month_sales, next_month)

    # -----------------------------
    # Growth %
    # -----------------------------
    growth_pct = ((final_pred - last_month_sales) / last_month_sales) * 100
    growth_pct = max(growth_pct, -15)  # display safety

    # -----------------------------
    # Response (frontend-safe)
    # -----------------------------
    return {
        "product": product,
        "predicted_sales": round(float(final_pred), 2),
        "last_month_sales": round(float(last_month_sales), 2),
        "growth_percent": round(float(growth_pct), 2),
        "seasonal_factor": uplift
    }
