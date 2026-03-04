# model/src/time_inference.py

import time
import numpy as np
import pandas as pd
from pathlib import Path
import re
from tensorflow.keras.models import load_model
import joblib

def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)

ROOT = Path(__file__).resolve().parents[2]
MODEL_DIR = ROOT / "model" / "model_files"
DATA = ROOT / "dataset" / "cleaned_sales_long.csv"
SEQ_LEN = 6

def measure_inference(product):
    safe_product = safe_name(product)
    model_path = MODEL_DIR / f"{safe_product}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

    if not model_path.exists():
        print(f"Model not found for {product}")
        # Try another product if "Ankle Shoes" not available
        df = pd.read_csv(DATA)
        products = df["product"].unique()
        if len(products) > 0 and product != products[0]:
            print(f"Trying {products[0]} instead...")
            measure_inference(products[0])
        return

    # Measure load time
    t0_load = time.time()
    model = load_model(model_path)
    scaler = joblib.load(scaler_path)
    t1_load = time.time()
    print(f"[{product}] Model & Scaler Load Time: {(t1_load - t0_load)*1000:.2f} ms")

    # Prepare data
    df = pd.read_csv(DATA)
    df_p = df[df["product"] == product].sort_values("month")
    
    values = df_p["value"].values.reshape(-1, 1)
    scaled = scaler.transform(values)
    
    X_input = scaled[-SEQ_LEN:].reshape(1, SEQ_LEN, 1)

    # Warmup to compile TF graph
    model.predict(X_input, verbose=0)

    times = []
    
    print("\nRunning inference 20 times...")
    for _ in range(20):
        t0 = time.time()
        pred = model.predict(X_input, verbose=0)
        t1 = time.time()
        times.append(t1 - t0)

    print(f"[{product}] Inference avg: {np.mean(times)*1000:.2f} ms")
    print(f"[{product}] Inference p95: {np.percentile(times, 95)*1000:.2f} ms")

if __name__ == "__main__":
    print("===== Inference Timing Evaluation =====")
    measure_inference("Ankle Shoes")
