# model/src/predict_api.py

from fastapi import APIRouter, HTTPException
import numpy as np
import pandas as pd
from tensorflow.keras.models import load_model
import joblib
from pathlib import Path
import re

router = APIRouter(prefix="/predict", tags=["Predict"])

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model_files"

SEQ_LEN = 6

# -----------------------------
# Helpers
# -----------------------------
def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)

@router.get("/next")
def predict_next(product: str):

    df = pd.read_csv(DATA)
    df["month"] = pd.to_datetime(df["month"])

    # ✅ SAME SEASONAL FEATURES AS TRAINING
    df["month_num"] = df["month"].dt.month
    df["month_sin"] = np.sin(2 * np.pi * df["month_num"] / 12)
    df["month_cos"] = np.cos(2 * np.pi * df["month_num"] / 12)
    df["is_april"] = (df["month_num"] == 4).astype(int)
    df["is_december"] = (df["month_num"] == 12).astype(int)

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

    # ✅ LAST SEQ_LEN ROWS WITH SAME FEATURES
    features = df_p[
        ["value", "month_sin", "month_cos", "is_april", "is_december"]
    ].tail(SEQ_LEN).values

    scaled = scaler.transform(features)
    X = scaled.reshape(1, SEQ_LEN, 5)

    pred_scaled = model.predict(X)

    # ✅ Inverse only sales (index 0)
    dummy = np.zeros((1, 5))
    dummy[0, 0] = pred_scaled[0, 0]
    pred = scaler.inverse_transform(dummy)

    return {
        "product": product,
        "predicted_sales": float(pred[0][0])
    }
