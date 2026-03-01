from fastapi import APIRouter, HTTPException
import numpy as np
import pandas as pd
from tensorflow.keras.models import load_model
import joblib
from pathlib import Path
import re
from statsmodels.tsa.seasonal import seasonal_decompose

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

def apply_growth_cap(pred, last, max_growth=0.35):
    return min(pred, last * (1 + max_growth))

def apply_floor(pred, recent_avg, min_ratio=0.7):
    return max(pred, recent_avg * min_ratio)

def december_growth_guard(pred, last, month,
                           min_growth=0.10,
                           max_growth=0.35):
    """
    Business rule:
    December must not show negative growth
    """
    if month == 12:
        growth = (pred - last) / last
        if growth < min_growth:
            pred = last * (1 + min_growth)
        pred = min(pred, last * (1 + max_growth))
    return pred

# --------------------------------------------------
# API
# --------------------------------------------------
@router.get("/next")
def predict_next(product: str):

    df = pd.read_csv(DATA)
    df["month"] = pd.to_datetime(df["month"])

    df_p = df[df["product"] == product].sort_values("month")

    if len(df_p) < SEQ_LEN:
        raise HTTPException(status_code=400, detail="Not enough data")

    safe_product = safe_name(product)

    model_path = MODEL_DIR / f"{safe_product}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

    if not model_path.exists() or not scaler_path.exists():
        raise HTTPException(status_code=404, detail="Model not found")

    model = load_model(model_path)
    scaler = joblib.load(scaler_path)

    # -----------------------------
    # Model prediction
    # -----------------------------
    last_values = df_p["value"].tail(SEQ_LEN).values.reshape(-1, 1)
    scaled = scaler.transform(last_values)

    X = scaled.reshape(1, SEQ_LEN, 1)
    pred_scaled = model.predict(X, verbose=0)

    base_pred = scaler.inverse_transform(pred_scaled)[0][0]

    # -----------------------------
    # Business stabilization
    # -----------------------------
    last_month_sales = df_p["value"].iloc[-1]
    recent_avg = df_p["value"].tail(3).mean()

    smoothed = smooth_prediction(base_pred, last_month_sales)
    capped = apply_growth_cap(smoothed, last_month_sales)
    floored = apply_floor(capped, recent_avg)

    next_month = (df_p["month"].iloc[-1] + pd.DateOffset(months=1)).month
    final_pred = december_growth_guard(
        floored,
        last_month_sales,
        next_month
    )

    growth_pct = ((final_pred - last_month_sales) / last_month_sales) * 100

    return {
        "product": product,
        "predicted_sales": round(float(final_pred), 2),
        "last_month_sales": round(float(last_month_sales), 2),
        "growth_percent": round(float(growth_pct), 2),
        "prediction_month": int(next_month)
    }

@router.get("/rolling")
def predict_rolling(product: str, months: int = 3):

    if months < 1 or months > 12:
        raise HTTPException(status_code=400, detail="Months must be 1–12")

    df = pd.read_csv(DATA)
    df["month"] = pd.to_datetime(df["month"])

    df_p = df[df["product"] == product].sort_values("month")

    if len(df_p) < SEQ_LEN:
        raise HTTPException(status_code=400, detail="Not enough data")

    safe_product = safe_name(product)

    model_path = MODEL_DIR / f"{safe_product}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

    if not model_path.exists() or not scaler_path.exists():
        raise HTTPException(status_code=404, detail="Model not found")

    model = load_model(model_path)
    scaler = joblib.load(scaler_path)

    history = df_p["value"].values.tolist()
    dates = df_p["month"].tolist()

    predictions = []

    for i in range(months):
        last_seq = np.array(history[-SEQ_LEN:]).reshape(-1, 1)
        scaled = scaler.transform(last_seq)
        X = scaled.reshape(1, SEQ_LEN, 1)

        pred_scaled = model.predict(X, verbose=0)
        base_pred = scaler.inverse_transform(pred_scaled)[0][0]

        last_month_sales = history[-1]
        recent_avg = np.mean(history[-3:])

        # Stabilisation
        smoothed = smooth_prediction(base_pred, last_month_sales)
        capped = apply_growth_cap(smoothed, last_month_sales)
        floored = apply_floor(capped, recent_avg)

        next_month = (dates[-1] + pd.DateOffset(months=1)).month
        final_pred = december_growth_guard(
            floored,
            last_month_sales,
            next_month
        )

        history.append(final_pred)
        dates.append(dates[-1] + pd.DateOffset(months=1))

        predictions.append({
            "month": dates[-1].strftime("%Y-%m"),
            "predicted_sales": round(float(final_pred), 2)
        })

    return {
        "product": product,
        "forecast_horizon": months,
        "rolling_predictions": predictions
    }
@router.get("/chart")
def get_chart_data(product: str, history_months: int = 12, forecast_months: int = 3):
    """
    Returns combined historical + predicted data for charting
    Shows last N months of actual sales + M months of predictions
    """
    if history_months < 3 or history_months > 24:
        raise HTTPException(status_code=400, detail="history_months must be 3-24")
    if forecast_months < 1 or forecast_months > 12:
        raise HTTPException(status_code=400, detail="forecast_months must be 1-12")

    df = pd.read_csv(DATA)
    df["month"] = pd.to_datetime(df["month"])

    df_p = df[df["product"] == product].sort_values("month")

    if len(df_p) < SEQ_LEN:
        raise HTTPException(status_code=400, detail="Not enough data")

    # Get historical data (last N months)
    historical = df_p.tail(history_months)[["month", "value"]].copy()
    historical["type"] = "Actual"
    historical = historical.rename(columns={"value": "sales"})
    historical["month"] = historical["month"].dt.strftime("%Y-%m")

    # Get predictions (next M months)
    safe_product = safe_name(product)
    model_path = MODEL_DIR / f"{safe_product}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

    if not model_path.exists() or not scaler_path.exists():
        raise HTTPException(status_code=404, detail="Model not found")

    model = load_model(model_path)
    scaler = joblib.load(scaler_path)

    history_values = df_p["value"].values.tolist()
    last_date = df_p["month"].iloc[-1]
    dates_pred = [last_date]

    predictions = []

    for i in range(forecast_months):
        last_seq = np.array(history_values[-SEQ_LEN:]).reshape(-1, 1)
        scaled = scaler.transform(last_seq)
        X = scaled.reshape(1, SEQ_LEN, 1)

        pred_scaled = model.predict(X, verbose=0)
        base_pred = scaler.inverse_transform(pred_scaled)[0][0]

        last_month_sales = history_values[-1]
        recent_avg = np.mean(history_values[-3:])

        # Stabilization
        smoothed = smooth_prediction(base_pred, last_month_sales)
        capped = apply_growth_cap(smoothed, last_month_sales)
        floored = apply_floor(capped, recent_avg)

        next_month = (dates_pred[-1] + pd.DateOffset(months=1)).month
        final_pred = december_growth_guard(
            floored,
            last_month_sales,
            next_month
        )

        history_values.append(final_pred)
        dates_pred.append(dates_pred[-1] + pd.DateOffset(months=1))

        predictions.append({
            "month": dates_pred[-1].strftime("%Y-%m"),
            "sales": round(float(final_pred), 2),
            "type": "Predicted"
        })

    # Combine historical + predictions
    chart_data = []
    for _, row in historical.iterrows():
        chart_data.append({
            "month": row["month"],
            "sales": row["sales"],
            "type": "Actual"
        })
    
    chart_data.extend(predictions)

    return {
        "product": product,
        "chart_data": chart_data,
        "current_month": historical.iloc[-1]["month"] if len(historical) > 0 else None,
        "last_actual_sales": historical.iloc[-1]["sales"] if len(historical) > 0 else 0,
        "next_predicted_sales": predictions[0]["sales"] if len(predictions) > 0 else 0
    }

@router.get("/decomposition")
def get_decomposition(product: str):
    """
    Returns time-series seasonal decomposition (Trend, Seasonal, Residual)
    for a given product.
    """
    df = pd.read_csv(DATA)
    df["month"] = pd.to_datetime(df["month"])
    
    df_p = df[df["product"] == product].sort_values("month")
    
    if len(df_p) < 14:
        raise HTTPException(status_code=400, detail="Not enough data for decomposition (need at least 14 months)")
    
    # Set month as index for statsmodels
    df_ts = df_p.set_index("month")
    
    # Perform additive decomposition, period=12 for yearly seasonality on monthly data
    result = seasonal_decompose(df_ts["value"], model="additive", period=12)
    
    # Get components
    trend = result.trend
    seasonal = result.seasonal
    resid = result.resid
    
    # Handle NaNs from moving averages
    if trend.isna().any():
        trend = trend.bfill().ffill()
    if resid.isna().any():
        resid = resid.fillna(0)
    
    response = []
    for date, act, t, s, r in zip(df_ts.index, df_ts["value"], trend, seasonal, resid):
        response.append({
            "month": date.strftime("%Y-%m"),
            "actual": round(float(act), 2),
            "trend": round(float(t), 2) if not pd.isna(t) else None,
            "seasonal": round(float(s), 2) if not pd.isna(s) else None,
            "residual": round(float(r), 2) if not pd.isna(r) else None
        })
        
    return {
        "product": product,
        "decomposition": response
    }