# model/src/train_lstm.py
import numpy as np
import pandas as pd
from pathlib import Path
from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout
from tensorflow.keras.callbacks import EarlyStopping, ModelCheckpoint
import joblib

print("===== Training LSTM Model =====")

ROOT = Path(__file__).resolve().parents[2]
DATA_LONG = ROOT / "dataset" / "cleaned_sales_long.csv"
OUT_DIR = ROOT / "model" / "model_files"
OUT_DIR.mkdir(exist_ok=True)

SEQ_LEN = 6

# ------------------------------
# Load data
# ------------------------------
df = pd.read_csv(DATA_LONG)
df["month"] = pd.to_datetime(df["month"])

monthly = df.groupby("month")["value"].sum().to_frame("total_sales")
monthly = monthly.sort_index()

# ------------------------------
# Scale
# ------------------------------
scaler = MinMaxScaler()
scaled = scaler.fit_transform(monthly)

joblib.dump(scaler, OUT_DIR / "scaler.pkl")

# ------------------------------
# Create sequences
# ------------------------------
X, y = [], []

for i in range(len(scaled) - SEQ_LEN):
    X.append(scaled[i:i + SEQ_LEN])
    y.append(scaled[i + SEQ_LEN])

X = np.array(X)
y = np.array(y)

print("X shape:", X.shape)
print("y shape:", y.shape)

# ------------------------------
# Build LSTM
# ------------------------------
model = Sequential([
    LSTM(64, input_shape=(SEQ_LEN, 1)),
    Dropout(0.2),
    Dense(32, activation="relu"),
    Dense(1)
])

model.compile(optimizer="adam", loss="mse")

# ------------------------------
# Train
# ------------------------------
callbacks = [
    EarlyStopping(patience=10, restore_best_weights=True),
    ModelCheckpoint(str(OUT_DIR / "lstm_model.keras"), save_best_only=True)
]

model.fit(
    X,
    y,
    epochs=80,
    batch_size=8,
    callbacks=callbacks,
    verbose=1
)

print("✅ LSTM training complete")
