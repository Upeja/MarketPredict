# model/src/train_gru.py
import numpy as np
import pandas as pd
from pathlib import Path
from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import GRU, Dense, Dropout
from tensorflow.keras.callbacks import EarlyStopping, ModelCheckpoint
import joblib

print("===== Training GRU Model =====")

ROOT = Path(__file__).resolve().parents[2]  # MarketPredict/
DATA_LONG = ROOT / "dataset" / "cleaned_sales_long.csv"
OUT_DIR = ROOT / "model" / "model_files"
OUT_DIR.mkdir(exist_ok=True)

# ------------------------------
# 1) Load long-format data
# ------------------------------
df = pd.read_csv(DATA_LONG)
df["month"] = pd.to_datetime(df["month"])

# Aggregate total monthly sales (sum of all product values)
monthly = df.groupby("month")["value"].sum().to_frame("total_sales")
monthly = monthly.sort_index()

print("Loaded monthly data:", monthly.shape)

# ------------------------------
# 2) Scale
# ------------------------------
scaler = MinMaxScaler()
scaled = scaler.fit_transform(monthly)

joblib.dump(scaler, OUT_DIR / "scaler.pkl")
print("[OK] Saved scaler")

# ------------------------------
# 3) Create sequences for GRU
# ------------------------------
SEQ_LEN = 6  # 6 months history => predict next month

X = []
y = []

for i in range(len(scaled) - SEQ_LEN):
    X.append(scaled[i:i + SEQ_LEN])
    y.append(scaled[i + SEQ_LEN])

X = np.array(X)
y = np.array(y)

print("X shape:", X.shape)
print("y shape:", y.shape)

# ------------------------------
# 4) Build GRU Model
# ------------------------------
model = Sequential([
    GRU(64, return_sequences=False, input_shape=(SEQ_LEN, 1)),
    Dropout(0.2),
    Dense(32, activation='relu'),
    Dense(1)
])

model.compile(optimizer="adam", loss="mse")

# ------------------------------
# 5) Train
# ------------------------------
callbacks = [
    EarlyStopping(monitor="loss", patience=10, restore_best_weights=True),
    ModelCheckpoint(str(OUT_DIR / "gru_model.keras"), save_best_only=True)
]

history = model.fit(
    X,
    y,
    epochs=80,
    batch_size=8,
    callbacks=callbacks,
    verbose=1
)

print("[OK] Training complete")
print("[OK] Model saved to model_files/gru_model.keras")
