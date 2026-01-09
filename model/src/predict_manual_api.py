from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import numpy as np
import pandas as pd
from tensorflow.keras.models import load_model
import joblib
from pathlib import Path
import re

router = APIRouter(prefix="/predict", tags=["Predict"])

# --------------------------------------------------
# Paths & config
# --------------------------------------------------
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model_files"

SEQ_LEN = 6

# --------------------------------------------------
# Request schema
# --------------------------------------------------
class ManualInput(BaseModel):
    product: str
    last_month: str   # YYYY-MM
    last_sales: float

# --------------------------------------------------
# Helpers
# --------------------------------------------------
def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)

def smooth_prediction(pred, last, alpha=0.6):
    return alpha * pred + (1 - alpha) * last

def apply_growth_cap(pred, last, max_growth=0.40):
    max_allowed = last * (1 + max_growth)
    min_allowed = last * 0.80   # prevent sudden collapse
    return max(min(pred, max_allowed), min_allowed)

def apply_floor(pred, recent_avg, ratio=0.75):
    return max(pred, recent_avg * ratio)

# --------------------------------------------------
# Seasonal uplift (business logic)
# --------------------------------------------------
SEASONAL_PROFILE = {
    "Ankle Shoes": {12: 1.25},
    "Formal Shoes": {12: 1.20},
    "Sandals": {12: 1.10},
}

def seasonal_uplift(product, month):
    return SEASONAL_PROFILE.get(product, {}).get(month, 1.0)

# --------------------------------------------------
# Manual prediction endpoint
# --------------------------------------------------
@router.post("/manual")
def predict_manual(data: ManualInput):

    df = pd.read_csv(DATA)
    df["month"] = pd.to_datetime(df["month"])
    df["month_num"] = df["month"].dt.month

    df_p = df[df["product"] == data.product].sort_values("month")

    if len(df_p) < SEQ_LEN - 1:
        raise HTTPException(status_code=400, detail="Not enough historical data")

    # --------------------------------------------------
    # Load model & scaler
    # --------------------------------------------------
    safe_product = safe_name(data.product)

    model_path = MODEL_DIR / f"{safe_product}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

    if not model_path.exists() or not scaler_path.exists():
        raise HTTPException(status_code=404, detail="Model not found")

    model = load_model(model_path)
    scaler = joblib.load(scaler_path)

    # --------------------------------------------------
    # Build sequence with MANUAL input
    # --------------------------------------------------
    last_hist = df_p[["value", "month_num"]].tail(SEQ_LEN - 1)

    manual_month = pd.to_datetime(data.last_month + "-01")
    manual_row = pd.DataFrame({
        "value": [data.last_sales],
        "month_num": [manual_month.month]
    })

    seq_df = pd.concat([last_hist, manual_row], ignore_index=True)

    scaled = scaler.transform(seq_df.values)
    X = scaled.reshape(1, SEQ_LEN, 2)

    pred_scaled = model.predict(X, verbose=0)

    dummy = np.zeros((1, 2))
    dummy[0, 0] = pred_scaled[0, 0]
    base_pred = scaler.inverse_transform(dummy)[0][0]

    # --------------------------------------------------
    # Business logic
    # --------------------------------------------------
    recent_avg = df_p["value"].tail(3).mean()

    smoothed = smooth_prediction(base_pred, data.last_sales)

    next_month = (manual_month + pd.DateOffset(months=1)).month
    uplift = seasonal_uplift(data.product, next_month)

    seasonal_adjusted = smoothed * uplift
    capped = apply_growth_cap(seasonal_adjusted, data.last_sales)
    final_pred = apply_floor(capped, recent_avg)

    growth_pct = ((final_pred - data.last_sales) / data.last_sales) * 100

    # --------------------------------------------------
    # Response
    # --------------------------------------------------
    return {
        "product": data.product,
        "input_month": data.last_month,
        "predicted_month": (manual_month + pd.DateOffset(months=1)).strftime("%Y-%m"),
        "last_month_sales": round(data.last_sales, 2),
        "predicted_sales": round(float(final_pred), 2),
        "growth_percent": round(float(growth_pct), 2),
        "seasonal_factor": uplift
    }
