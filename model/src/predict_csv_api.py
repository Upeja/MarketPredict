from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd
import numpy as np
from tensorflow.keras.models import load_model
import joblib
from pathlib import Path
import re

router = APIRouter(prefix="/predict", tags=["Predict"])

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
    return alpha * pred + (1 - alpha) * last

def apply_growth_cap(pred, last):
    max_allowed = last * 1.40
    min_allowed = last * 0.85
    return max(min(pred, max_allowed), min_allowed)

def apply_floor(pred, recent_avg):
    return max(pred, recent_avg * 0.75)

SEASONAL_PROFILE = {
    "Ankle Shoes": {12: 1.25},
    "Formal Shoes": {12: 1.20},
    "Sandals": {12: 1.10},
}

def seasonal_uplift(product, month):
    return SEASONAL_PROFILE.get(product, {}).get(month, 1.0)

# --------------------------------------------------
# CSV Upload API
# --------------------------------------------------
@router.post("/upload")
def predict_from_csv(file: UploadFile = File(...)):

    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files allowed")

    input_df = pd.read_csv(file.file)

    required_cols = {"product", "month", "sales"}
    if not required_cols.issubset(input_df.columns):
        raise HTTPException(status_code=400, detail="CSV format invalid")

    hist_df = pd.read_csv(DATA)
    hist_df["month"] = pd.to_datetime(hist_df["month"])

    results = []

    for _, row in input_df.iterrows():
        product = row["product"]
        last_sales = float(row["sales"])
        last_month = pd.to_datetime(str(row["month"]) + "-01")

        df_p = hist_df[hist_df["product"] == product].sort_values("month")

        if len(df_p) < SEQ_LEN - 1:
            continue

        safe_product = safe_name(product)
        model_path = MODEL_DIR / f"{safe_product}_gru.keras"
        scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

        if not model_path.exists():
            continue

        model = load_model(model_path)
        scaler = joblib.load(scaler_path)

        last_hist = df_p["value"].tail(SEQ_LEN - 1).values
        seq = np.append(last_hist, last_sales).reshape(-1, 1)

        scaled = scaler.transform(seq)
        X = scaled.reshape(1, SEQ_LEN, 1)

        pred_scaled = model.predict(X, verbose=0)

        base_pred = scaler.inverse_transform(
            pred_scaled.reshape(1, 1)
        )[0][0]

        recent_avg = df_p["value"].tail(3).mean()
        smoothed = smooth_prediction(base_pred, last_sales)

        next_month = (last_month + pd.DateOffset(months=1)).month
        uplift = seasonal_uplift(product, next_month)

        seasonal_adjusted = smoothed * uplift
        capped = apply_growth_cap(seasonal_adjusted, last_sales)
        final_pred = apply_floor(capped, recent_avg)

        growth = ((final_pred - last_sales) / last_sales) * 100

        results.append({
            "product": product,
            "input_month": row["month"],
            "predicted_month": (last_month + pd.DateOffset(months=1)).strftime("%Y-%m"),
            "last_sales": round(last_sales, 2),
            "predicted_sales": round(float(final_pred), 2),
            "growth_percent": round(float(growth), 2),
            "seasonal_factor": uplift
        })

    return {
        "records": len(results),
        "predictions": results
    }
