# model/src/evaluate_models.py
import numpy as np
import pandas as pd
from pathlib import Path
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics import mean_squared_error
from tensorflow.keras.models import load_model
import joblib

print("===== Evaluating GRU vs LSTM =====")

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model" / "model_files"

SEQ_LEN = 6

# -------------------------
# Load data
# -------------------------
df = pd.read_csv(DATA)
df["month"] = pd.to_datetime(df["month"])

monthly = df.groupby("month")["value"].sum().to_frame("total_sales")
monthly = monthly.sort_index()

scaler = joblib.load(MODEL_DIR / "scaler.pkl")
scaled = scaler.transform(monthly)

# -------------------------
# Create sequences
# -------------------------
X, y = [], []
for i in range(len(scaled) - SEQ_LEN):
    X.append(scaled[i:i + SEQ_LEN])
    y.append(scaled[i + SEQ_LEN])

X = np.array(X)
y = np.array(y)

# Train/Test split
split = int(len(X) * 0.8)
X_test = X[split:]
y_test = y[split:]

# -------------------------
# Load models
# -------------------------
gru = load_model(MODEL_DIR / "gru_model.keras")
lstm = load_model(MODEL_DIR / "lstm_model.keras")

# -------------------------
# Predict
# -------------------------
gru_pred = gru.predict(X_test)
lstm_pred = lstm.predict(X_test)

# Inverse scale
y_true = scaler.inverse_transform(y_test)
gru_pred = scaler.inverse_transform(gru_pred)
lstm_pred = scaler.inverse_transform(lstm_pred)

# -------------------------
# RMSE (manual)
# -------------------------
gru_rmse = np.sqrt(mean_squared_error(y_true, gru_pred))
lstm_rmse = np.sqrt(mean_squared_error(y_true, lstm_pred))

print("\n📊 MODEL COMPARISON")
print("--------------------")
print(f"GRU RMSE  : {gru_rmse:.2f}")
print(f"LSTM RMSE : {lstm_rmse:.2f}")

best = "GRU" if gru_rmse < lstm_rmse else "LSTM"
print(f"🏆 Best Model: {best}")
