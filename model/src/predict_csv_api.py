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
FORECAST_HORIZON = 3

# --------------------------------------------------
# Helpers
# --------------------------------------------------
def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)

def smooth_prediction(pred, last, alpha=0.6):
    return alpha * pred + (1 - alpha) * last

def apply_growth_cap(pred, last):
    return max(min(pred, last * 1.40), last * 0.85)

def apply_floor(pred, recent_avg):
    return max(pred, recent_avg * 0.75)

def trend_label(growth):
    if growth < -5:
        return "Declining"
    elif growth > 5:
        return "Growing"
    return "Stable"

def confidence_level(growth):
    g = abs(growth)
    if g < 5:
        return "HIGH"
    elif g <= 15:
        return "MEDIUM"
    return "LOW"

def action_hint(trend):
    return {
        "Declining": "Reduce Stock",
        "Growing": "Increase Stock",
        "Stable": "Maintain"
    }[trend]

SEASONAL_PROFILE = {
    "Ankle Shoes": {12: 1.25},
    "Formal Shoes": {12: 1.20},
    "Sandals": {12: 1.10},
}

def seasonal_uplift(product, month):
    return SEASONAL_PROFILE.get(product, {}).get(month, 1.0)

# --------------------------------------------------
# CSV Upload API (Multi-Month)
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
        model = load_model(MODEL_DIR / f"{safe_product}_gru.keras")
        scaler = joblib.load(MODEL_DIR / f"{safe_product}_scaler.pkl")

        seq = np.append(df_p["value"].tail(SEQ_LEN - 1).values, last_sales)

        recent_avg = df_p["value"].tail(3).mean()
        forecast = []
        current_month = last_month
        prev_sales = last_sales

        for _ in range(FORECAST_HORIZON):
            scaled = scaler.transform(seq.reshape(-1, 1))
            X = scaled.reshape(1, SEQ_LEN, 1)

            pred_scaled = model.predict(X, verbose=0)
            base_pred = scaler.inverse_transform(pred_scaled)[0][0]

            smoothed = smooth_prediction(base_pred, prev_sales)
            next_month = (current_month + pd.DateOffset(months=1))
            uplift = seasonal_uplift(product, next_month.month)

            adjusted = apply_growth_cap(smoothed * uplift, prev_sales)
            final_pred = apply_floor(adjusted, recent_avg)

            growth = ((final_pred - prev_sales) / prev_sales) * 100
            trend = trend_label(growth)

            forecast.append({
                "month": next_month.strftime("%Y-%m"),
                "predicted_sales": round(float(final_pred), 2),
                "growth_percent": round(float(growth), 2),
                "trend": trend
            })

            seq = np.append(seq[1:], final_pred)
            prev_sales = final_pred
            current_month = next_month

        results.append({
            "product": product,
            "input_month": row["month"],
            "last_sales": round(last_sales, 2),
            "forecast_3_months": forecast,
            "confidence_level": confidence_level(forecast[0]["growth_percent"]),
            "action_hint": action_hint(forecast[0]["trend"])
        })

    return {
        "records": len(results),
        "predictions": results
    }
