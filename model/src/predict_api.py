from fastapi import APIRouter
import numpy as np
import pandas as pd
from tensorflow.keras.models import load_model
import joblib
from pathlib import Path

router = APIRouter(
    prefix="/predict",
    tags=["Predict"]
)

# Paths
ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = ROOT / "model_files"

model = load_model(MODEL_DIR / "gru_model.keras")
scaler = joblib.load(MODEL_DIR / "scaler.pkl")

@router.get("/next/{product_name}")
def predict_next(product_name: str):
    # Load data
    df = pd.read_csv(ROOT / "dataset" / "cleaned_sales_long.csv")

    # Filter for the selected product
    df_product = df[df["product"] == product_name].sort_values("month")

    if df_product.empty:
        return {"error": f"No data found for product: {product_name}"}

    # Take last 6 values
    values = df_product["value"].values[-6:].reshape(-1, 1)

    # Load scaler
    scaler = joblib.load("model_files/scaler.pkl")
    values_scaled = scaler.transform(values)

    # Prepare input
    X_input = np.array(values_scaled).reshape(1, 6, 1)

    # Load model
    model = load_model("model_files/gru_model.keras")

    # Predict
    pred_scaled = model.predict(X_input)
    pred = scaler.inverse_transform(pred_scaled)

    # Response
    return {
        "product": product_name,
        "next_month_prediction": float(pred[0][0])
    }
