# model/src/train_gru.py

import numpy as np
import pandas as pd
from pathlib import Path
import re

from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import GRU, Dense, Dropout, Input
from tensorflow.keras.callbacks import EarlyStopping
import joblib

print("===== Training GRU Models (Per Product + Seasonal Awareness) =====")

# -----------------------------
# Paths
# -----------------------------
ROOT = Path(__file__).resolve().parents[2]
DATA_LONG = ROOT / "dataset" / "cleaned_sales_long.csv"
OUT_DIR = ROOT / "model" / "model_files"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# -----------------------------
# Config
# -----------------------------
SEQ_LEN = 6
EPOCHS = 60
BATCH_SIZE = 8

# -----------------------------
# Helpers
# -----------------------------
def safe_name(name: str) -> str:
    """Make product name safe for Windows file system"""
    return re.sub(r'[\\/:*?"<>|]', "_", name)

# -----------------------------
# Load Data
# -----------------------------
df = pd.read_csv(DATA_LONG)
df["month"] = pd.to_datetime(df["month"])

# ✅ SEASONAL FEATURES
df["month_num"] = df["month"].dt.month
df["month_sin"] = np.sin(2 * np.pi * df["month_num"] / 12)
df["month_cos"] = np.cos(2 * np.pi * df["month_num"] / 12)
df["is_april"] = (df["month_num"] == 4).astype(int)
df["is_december"] = (df["month_num"] == 12).astype(int)

products = df["product"].unique()
print("Products found:", products)

# -----------------------------
# Train per product
# -----------------------------
for product in products:
    print(f"\n--- Training model for {product} ---")

    df_p = df[df["product"] == product].sort_values("month")

    if len(df_p) < SEQ_LEN + 1:
        print("Not enough data, skipping.")
        continue

    # ✅ FEATURE SET (5 FEATURES)
    features = df_p[
        ["value", "month_sin", "month_cos", "is_april", "is_december"]
    ].values

    scaler = MinMaxScaler()
    scaled = scaler.fit_transform(features)

    X, y = [], []
    for i in range(len(scaled) - SEQ_LEN):
        X.append(scaled[i:i + SEQ_LEN])
        y.append(scaled[i + SEQ_LEN][0])  # predict SALES only

    X = np.array(X)
    y = np.array(y)

    # -----------------------------
    # GRU Model
    # -----------------------------
    model = Sequential([
        Input(shape=(SEQ_LEN, 5)),  # ✅ 5 FEATURES
        GRU(64),
        Dropout(0.2),
        Dense(1)
    ])

    model.compile(optimizer="adam", loss="mse")

    model.fit(
        X,
        y,
        epochs=EPOCHS,
        batch_size=BATCH_SIZE,
        callbacks=[
            EarlyStopping(
                monitor="loss",
                patience=8,
                restore_best_weights=True
            )
        ],
        verbose=0
    )

    # -----------------------------
    # Save model + scaler
    # -----------------------------
    safe_product = safe_name(product)

    model.save(OUT_DIR / f"{safe_product}_gru.keras")
    joblib.dump(scaler, OUT_DIR / f"{safe_product}_scaler.pkl")

    print(f"[OK] Saved model & scaler for {product}")

print("\n✅ All product models trained successfully (Season-aware)")
