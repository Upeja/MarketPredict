from fastapi import APIRouter
import pandas as pd
from pathlib import Path
import numpy as np
from tensorflow.keras.models import load_model
import joblib
import re
from .utils.analytics_store import load_store

router = APIRouter(prefix="/predict", tags=["Analytics"])

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model_files"

SEQ_LEN = 6

def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)

def smooth_prediction(pred, last, alpha=0.6):
    return alpha * pred + (1 - alpha) * last

def apply_growth_cap(pred, last, max_growth=0.35):
    return min(pred, last * (1 + max_growth))

def apply_floor(pred, recent_avg, min_ratio=0.7):
    return max(pred, recent_avg * min_ratio)

def trend_label(growth):
    if growth < -5:
        return "Declining"
    elif growth > 5:
        return "Growing"
    return "Stable"

# TEMP: Frontend will send predictions here later
PREDICTION_CACHE = []

@router.post("/cache")
def cache_predictions(data: dict):
    global PREDICTION_CACHE
    PREDICTION_CACHE = data.get("predictions", [])
    return {"status": "cached", "records": len(PREDICTION_CACHE)}

@router.get("/summary")
def prediction_summary():
    try:
        # Load dataset
        df = pd.read_csv(DATA)
        df["month"] = pd.to_datetime(df["month"])
        
        # Get unique products
        products = sorted(df["product"].unique())
        
        if len(products) == 0:
            return {
                "available_products": [],
                "total_products": 0,
                "average_prediction": None,
                "last_updated": None,
                "message": "No products in dataset"
            }
        
        # Get latest month data
        latest_month = df["month"].max()
        latest_data = df[df["month"] == latest_month]
        
        # Calculate average prediction
        avg_prediction = latest_data["value"].mean()
        
        # Pull last_retrained / dataset_size from analytics store (if available)
        analytics_store = load_store()
        last_retrained = None
        dataset_size   = None
        if analytics_store:
            # Pick the most-recently-retrained product entry
            try:
                latest_entry = max(
                    analytics_store.values(),
                    key=lambda e: e.get("last_retrained", ""),
                )
                last_retrained = latest_entry.get("last_retrained")
                dataset_size   = latest_entry.get("dataset_size")
            except (ValueError, AttributeError):
                pass

        return {
            "available_products": products,
            "total_products": len(products),
            "average_prediction": round(float(avg_prediction), 2) if not pd.isna(avg_prediction) else 0,
            "last_updated": latest_month.strftime("%Y-%m-%d"),
            "latest_month": latest_month.strftime("%Y-%m"),
            "product_count": len(latest_data),
            "last_retrained": last_retrained,
            "dataset_size": dataset_size,
        }
        
    except Exception as e:
        return {
            "available_products": [],
            "total_products": 0,
            "average_prediction": None,
            "last_updated": None,
            "error": str(e)
        }

