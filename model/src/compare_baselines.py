# model/src/compare_baselines.py

import numpy as np
import pandas as pd
from pathlib import Path
import re

from sklearn.metrics import mean_absolute_error, mean_squared_error
from tensorflow.keras.models import load_model
import joblib

print("===== BASELINE COMPARISON: NAIVE vs MOVING AVG vs GRU =====")

# --------------------------------------------------
# Paths
# --------------------------------------------------
ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model" / "model_files"

SEQ_LEN = 6

# --------------------------------------------------
# Helpers
# --------------------------------------------------
def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)

# --------------------------------------------------
# Load data
# --------------------------------------------------
df = pd.read_csv(DATA)
df["month"] = pd.to_datetime(df["month"])

results = []

# --------------------------------------------------
# Evaluate per product
# --------------------------------------------------
for product in df["product"].unique():
    df_p = df[df["product"] == product].sort_values("month")

    if len(df_p) < SEQ_LEN + 1:
        continue

    values = df_p["value"].values

    # -----------------------------
    # Baseline 1: Naive (last value)
    # -----------------------------
    actual = values[SEQ_LEN:]
    naive_pred = values[SEQ_LEN - 1 : -1]

    # -----------------------------
    # Baseline 2: Moving Average
    # -----------------------------
    moving_avg_pred = []
    for i in range(SEQ_LEN, len(values)):
        moving_avg_pred.append(values[i - SEQ_LEN : i].mean())

    moving_avg_pred = np.array(moving_avg_pred)

    # -----------------------------
    # GRU Prediction
    # -----------------------------
    safe_product = safe_name(product)
    model_path = MODEL_DIR / f"{safe_product}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

    if not model_path.exists():
        continue

    model = load_model(model_path)
    scaler = joblib.load(scaler_path)

    scaled = scaler.transform(values.reshape(-1, 1))

    X_gru = []
    for i in range(len(scaled) - SEQ_LEN):
        X_gru.append(scaled[i : i + SEQ_LEN])

    X_gru = np.array(X_gru)

    gru_scaled_pred = model.predict(X_gru, verbose=0)
    gru_pred = scaler.inverse_transform(gru_scaled_pred).flatten()

    # -----------------------------
    # Collect results
    # -----------------------------
    res_df = pd.DataFrame({
        "actual": actual,
        "naive": naive_pred,
        "moving_avg": moving_avg_pred,
        "gru": gru_pred
    })

    results.append(res_df)

# --------------------------------------------------
# Combine all products
# --------------------------------------------------
res_df = pd.concat(results, ignore_index=True)

# --------------------------------------------------
# Metrics
# --------------------------------------------------
print("\n=== BASELINE COMPARISON RESULTS ===\n")

for col in ["naive", "moving_avg", "gru"]:
    mae = mean_absolute_error(res_df["actual"], res_df[col])
    mse = mean_squared_error(res_df["actual"], res_df[col])
    rmse = np.sqrt(mse)

    print(f"{col.upper():12} → MAE: {mae:.2f} | RMSE: {rmse:.2f}")

print("\n✅ Evaluation completed successfully")
