# model/src/evaluate_gru.py

import numpy as np
import pandas as pd
from pathlib import Path
import re
import joblib
from tensorflow.keras.models import load_model
from sklearn.metrics import mean_absolute_error, mean_squared_error
import math
import matplotlib.pyplot as plt

print("===== GRU Model Evaluation (MAE / RMSE) =====")

# -----------------------------
# Paths
# -----------------------------
ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model" / "model_files"

SEQ_LEN = 6

# -----------------------------
# Helpers
# -----------------------------
def safe_name(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)

# -----------------------------
# Load Data
# -----------------------------
df = pd.read_csv(DATA)
df["month"] = pd.to_datetime(df["month"])

products = df["product"].unique()

results = []

# -----------------------------
# Evaluate per product
# -----------------------------
for product in products:
    print(f"\nEvaluating {product}")

    df_p = df[df["product"] == product].sort_values("month")

    if len(df_p) < SEQ_LEN + 3:
        print("Not enough data → skipped")
        continue

    values = df_p["value"].values.reshape(-1, 1)

    safe_product = safe_name(product)
    model_path = MODEL_DIR / f"{safe_product}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_product}_scaler.pkl"

    if not model_path.exists():
        print("Model not found → skipped")
        continue

    model = load_model(model_path)
    scaler = joblib.load(scaler_path)

    scaled = scaler.transform(values)

    # -----------------------------
    # Train / Test split
    # -----------------------------
    split = int(len(scaled) * 0.8)
    test_data = scaled[split - SEQ_LEN:]

    X_test, y_test = [], []

    for i in range(len(test_data) - SEQ_LEN):
        X_test.append(test_data[i:i + SEQ_LEN])
        y_test.append(test_data[i + SEQ_LEN][0])

    X_test = np.array(X_test)
    y_test = np.array(y_test)

    if len(X_test) == 0:
        print("No test samples → skipped")
        continue

    # -----------------------------
    # Predict
    # -----------------------------
    preds_scaled = model.predict(X_test, verbose=0)

    # Inverse transform
    y_true = scaler.inverse_transform(
        np.hstack([y_test.reshape(-1, 1)])
    ).flatten()

    y_pred = scaler.inverse_transform(
        preds_scaled
    ).flatten()

    y_test_pred_base_scaled = X_test[:, -1, 0]
    y_test_pred_base = scaler.inverse_transform(
        y_test_pred_base_scaled.reshape(-1, 1)
    ).flatten()

    # Save plot for first product (or specific product)
    if product == "Ankle Shoes" or product == products[0]:
        plt.figure()
        plt.plot(y_true, label="Actual")
        plt.plot(y_pred, label="GRU Predicted")
        plt.plot(y_test_pred_base, label="Baseline Predicted")
        plt.title(f"Actual vs Predicted — {product}")
        plt.xlabel("Test Month Index")
        plt.ylabel("Sales")
        plt.legend()
        plt.tight_layout()
        plt.savefig(ROOT / "model" / f"actual_vs_pred_{safe_product}.png", dpi=200)
        plt.close()
        print(f"Saved Actual vs Predicted plot for {product}")

    # -----------------------------
    # Metrics
    # -----------------------------
    mae = mean_absolute_error(y_true, y_pred)
    rmse = math.sqrt(mean_squared_error(y_true, y_pred))

    print(f"MAE: {mae:.2f} | RMSE: {rmse:.2f}")

    results.append({
        "product": product,
        "MAE": round(mae, 2),
        "RMSE": round(rmse, 2)
    })

# -----------------------------
# Save results
# -----------------------------
results_df = pd.DataFrame(results)
out_file = ROOT / "model" / "evaluation_results.csv"
results_df.to_csv(out_file, index=False)

print("\n[OK] Evaluation completed")
print("Saved to:", out_file)
