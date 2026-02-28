import numpy as np
import pandas as pd
from pathlib import Path
import re

from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import GRU, Dense, Dropout, Input
from tensorflow.keras.callbacks import EarlyStopping
import joblib

print("===== Training GRU Models (Baseline Demand Only) =====")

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
    return re.sub(r'[\\/:*?"<>|]', "_", name)

# -----------------------------
# Load Data
# -----------------------------
df = pd.read_csv(DATA_LONG)
df["month"] = pd.to_datetime(df["month"])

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

    values = df_p["value"].values.reshape(-1, 1)

    scaler = MinMaxScaler()
    scaled = scaler.fit_transform(values)

    X, y = [], []
    for i in range(len(scaled) - SEQ_LEN):
        X.append(scaled[i:i + SEQ_LEN])
        y.append(scaled[i + SEQ_LEN])

    X = np.array(X)
    y = np.array(y)

    # -----------------------------
    # GRU Model
    # -----------------------------
    model = Sequential([
        Input(shape=(SEQ_LEN, 1)),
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

    safe_product = safe_name(product)

    model.save(OUT_DIR / f"{safe_product}_gru.keras")
    joblib.dump(scaler, OUT_DIR / f"{safe_product}_scaler.pkl")

    print(f"[OK] Saved model & scaler for {product}")

print("\n[DONE] All product models trained successfully")
