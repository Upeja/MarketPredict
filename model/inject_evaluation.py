"""
inject_evaluation.py
Run this once to append model evaluation cells into eda.ipynb.

Usage (from model/ dir, venv active):
    python inject_evaluation.py
"""

import nbformat
from pathlib import Path

NB_PATH = Path(__file__).parent / "src" / "eda.ipynb"

# ── Evaluation cells to inject ─────────────────────────────────────────────────

CELLS = [
    # ── Section header ──────────────────────────────────────────────────────────
    nbformat.v4.new_markdown_cell("""\
---
## 🔬 Model Evaluation

End-to-end GRU evaluation on an **80/20 temporal split** (no shuffle), plus a
**Moving Average (window = 3)** baseline for every trained product.

Metrics computed on the hold-out validation set (original sales scale, not
normalised):
| Metric | Meaning | Lower is better? |
|--------|---------|-----------------|
| MAE | Mean Absolute Error | ✅ |
| RMSE | Root Mean Squared Error | ✅ |
| R² | Coefficient of Determination | ❌ (higher is better) |
"""),

    # ── Imports & paths ─────────────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
import numpy as np
import pandas as pd
import math
import re
import joblib
from pathlib import Path

import matplotlib.pyplot as plt
import matplotlib.ticker as mticker
import seaborn as sns

from tensorflow.keras.models import load_model
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

sns.set_theme(style="whitegrid", palette="muted")

# ── Paths ──────────────────────────────────────────────────────────────────────
ROOT      = Path().resolve()                          # model/
DATA      = ROOT / "dataset" / "cleaned_sales_long.csv"
MODEL_DIR = ROOT / "model_files"
SEQ_LEN   = 6

print(f"Dataset : {DATA}")
print(f"Models  : {MODEL_DIR}")
print(f"Seq len : {SEQ_LEN}")
"""),

    # ── Helper functions ────────────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
def safe_name(name: str) -> str:
    return re.sub(r'[\\\\/:*?"<>|]', "_", name)

def gru_metrics(y_true, y_pred):
    y_true, y_pred = np.array(y_true).flatten(), np.array(y_pred).flatten()
    mae  = mean_absolute_error(y_true, y_pred)
    rmse = math.sqrt(mean_squared_error(y_true, y_pred))
    r2   = r2_score(y_true, y_pred)
    return round(mae, 2), round(rmse, 2), round(r2, 4)

def baseline_metrics(val_orig, window=3):
    \"\"\"Moving Average (window) baseline on validation ground truth.\"\"\"
    val_orig = np.array(val_orig).flatten()
    if len(val_orig) <= window:
        return None, None, None
    preds  = [np.mean(val_orig[i:i+window]) for i in range(len(val_orig) - window)]
    y_true = val_orig[window:]
    mae  = mean_absolute_error(y_true, preds)
    rmse = math.sqrt(mean_squared_error(y_true, preds))
    r2   = r2_score(y_true, preds)
    return round(mae, 2), round(rmse, 2), round(r2, 4)

print("Helper functions ready ✅")
"""),

    # ── Load dataset ────────────────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
df = pd.read_csv(DATA)
df["month"] = pd.to_datetime(df["month"])

products = sorted(df["product"].unique())
print(f"Total products in dataset : {len(products)}")
print(f"Date range              : {df['month'].min().date()} → {df['month'].max().date()}")
print(f"Total rows              : {len(df):,}")
df.head(3)
"""),

    # ── Per-product evaluation loop ─────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
results = []

for product in products:
    df_p = df[df["product"] == product].sort_values("month")
    n    = len(df_p)

    # Build sequences
    values = df_p["value"].values.reshape(-1, 1)
    safe_p = safe_name(product)

    model_path  = MODEL_DIR / f"{safe_p}_gru.keras"
    scaler_path = MODEL_DIR / f"{safe_p}_scaler.pkl"

    if not model_path.exists():
        results.append({"product": product, "n_rows": n, "status": "no model"})
        continue

    if n < SEQ_LEN + 4:          # need at least a few val samples
        results.append({"product": product, "n_rows": n, "status": "too few rows"})
        continue

    model  = load_model(model_path, compile=False)
    scaler = joblib.load(scaler_path)

    scaled = scaler.transform(values)

    # All sequences
    X_all, y_all = [], []
    for i in range(len(scaled) - SEQ_LEN):
        X_all.append(scaled[i : i + SEQ_LEN])
        y_all.append(scaled[i + SEQ_LEN][0])
    X_all = np.array(X_all)
    y_all = np.array(y_all)

    # 80 / 20 temporal split
    split   = max(1, int(len(X_all) * 0.8))
    X_val   = X_all[split:]
    y_val   = y_all[split:]

    if len(X_val) == 0:
        results.append({"product": product, "n_rows": n, "status": "empty val"})
        continue

    # GRU predictions (original scale)
    preds_scaled = model.predict(X_val, verbose=0)
    y_pred_orig  = scaler.inverse_transform(preds_scaled).flatten()
    y_true_orig  = scaler.inverse_transform(y_val.reshape(-1, 1)).flatten()

    gru_mae, gru_rmse, gru_r2 = gru_metrics(y_true_orig, y_pred_orig)

    # Baseline (original scale val ground truth starts at split + SEQ_LEN)
    val_orig = values[split + SEQ_LEN :].flatten()
    b_mae, b_rmse, b_r2 = baseline_metrics(val_orig, window=3)

    mae_imp = round(((b_mae - gru_mae) / b_mae) * 100, 1) if b_mae else None

    results.append({
        "product"       : product,
        "n_rows"        : n,
        "val_samples"   : len(X_val),
        "status"        : "ok",
        "gru_mae"       : gru_mae,
        "gru_rmse"      : gru_rmse,
        "gru_r2"        : gru_r2,
        "base_mae"      : b_mae,
        "base_rmse"     : b_rmse,
        "base_r2"       : b_r2,
        "mae_pct_improvement" : mae_imp,
    })

eval_df = pd.DataFrame(results)
ok_df   = eval_df[eval_df["status"] == "ok"].copy()
print(f"Evaluated : {len(ok_df)} products | Skipped : {len(eval_df) - len(ok_df)}")
"""),

    # ── Results table ───────────────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
display_cols = ["product", "n_rows", "val_samples",
                "gru_mae", "gru_rmse", "gru_r2",
                "base_mae", "base_rmse", "base_r2",
                "mae_pct_improvement"]

ok_display = ok_df[display_cols].sort_values("gru_r2", ascending=False).reset_index(drop=True)

# Highlight rows where GRU beats baseline
def highlight_winner(row):
    styles = [""] * len(row)
    if pd.notnull(row.get("mae_pct_improvement")) and row["mae_pct_improvement"] > 0:
        styles = ["background-color: #e6f9ee"] * len(row)
    return styles

ok_display.style \
    .apply(highlight_winner, axis=1) \
    .format({
        "gru_mae":"  {:.2f}", "gru_rmse":"  {:.2f}", "gru_r2":"  {:.4f}",
        "base_mae":"  {:.2f}", "base_rmse":"  {:.2f}", "base_r2":"  {:.4f}",
        "mae_pct_improvement":"  {:.1f}%"
    }, na_rep="—") \
    .set_caption("GRU vs Baseline (Moving Average 3) — Validation Set Metrics")
"""),

    # ── Summary statistics ───────────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
print("=" * 55)
print("  SUMMARY STATISTICS (products with enough val data)")
print("=" * 55)

for col, label in [("gru_mae", "GRU MAE"), ("gru_rmse", "GRU RMSE"), ("gru_r2", "GRU R²"),
                   ("base_mae", "Baseline MAE"), ("base_rmse", "Baseline RMSE"), ("base_r2", "Baseline R²")]:
    vals = ok_df[col].dropna()
    if len(vals):
        print(f"  {label:20s}  mean={vals.mean():.3f}  median={vals.median():.3f}  "
              f"min={vals.min():.3f}  max={vals.max():.3f}")

gru_wins = (ok_df["mae_pct_improvement"].dropna() > 0).sum()
total    = ok_df["mae_pct_improvement"].dropna().count()
print(f"\\n  GRU beats baseline (MAE) : {gru_wins}/{total} products "
      f"({gru_wins/total*100:.1f}% win rate)" if total else "")

skipped = eval_df[eval_df["status"] != "ok"]
if len(skipped):
    print(f"\\n  Skipped products ({len(skipped)}):")
    for _, r in skipped.iterrows():
        print(f"    • {r['product']}  [{r['status']}]  n={r['n_rows']}")
"""),

    # ── Bar charts ──────────────────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
if len(ok_df) == 0:
    print("No evaluated products to plot.")
else:
    plot_df = ok_df.dropna(subset=["gru_mae", "base_mae"]).sort_values("gru_r2", ascending=False).head(20)

    fig, axes = plt.subplots(1, 3, figsize=(18, 6))
    fig.suptitle("GRU vs Moving Average Baseline — Top 20 Products by R²",
                 fontsize=14, fontweight="bold", y=1.02)

    x = np.arange(len(plot_df))
    w = 0.38

    for ax, (gru_col, base_col, title, fmt) in zip(axes, [
        ("gru_mae",  "base_mae",  "MAE (lower = better)",  ".0f"),
        ("gru_rmse", "base_rmse", "RMSE (lower = better)", ".0f"),
        ("gru_r2",   "base_r2",   "R² (higher = better)",  ".3f"),
    ]):
        b1 = ax.bar(x - w/2, plot_df[gru_col],  w, label="GRU",
                    color="#667eea", alpha=0.9, zorder=3)
        b2 = ax.bar(x + w/2, plot_df[base_col], w, label="Baseline MA(3)",
                    color="#b2bec3", alpha=0.9, zorder=3)
        ax.set_title(title, fontweight="bold")
        ax.set_xticks(x)
        ax.set_xticklabels(plot_df["product"], rotation=45, ha="right", fontsize=8)
        ax.legend(fontsize=9)
        ax.yaxis.set_major_formatter(mticker.FormatStrFormatter(f"%{fmt}"))
        ax.grid(axis="y", alpha=0.4)

    plt.tight_layout()
    plt.savefig(ROOT / "model_files" / "evaluation_bar_charts.png",
                dpi=150, bbox_inches="tight")
    plt.show()
    print("Saved → model_files/evaluation_bar_charts.png")
"""),

    # ── MAE improvement scatter ──────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
imp_df = ok_df.dropna(subset=["mae_pct_improvement", "gru_r2"]).copy()

if len(imp_df) == 0:
    print("No data for scatter plot (need baseline metrics).")
else:
    fig, ax = plt.subplots(figsize=(10, 5))

    colors = imp_df["mae_pct_improvement"].apply(lambda v: "#2ecc71" if v > 0 else "#e74c3c")
    sc = ax.scatter(imp_df["gru_r2"], imp_df["mae_pct_improvement"],
                    c=colors, s=90, alpha=0.85, edgecolors="white", linewidth=0.5, zorder=3)

    for _, row in imp_df.iterrows():
        ax.annotate(row["product"],
                    (row["gru_r2"], row["mae_pct_improvement"]),
                    fontsize=6.5, alpha=0.75,
                    xytext=(4, 2), textcoords="offset points")

    ax.axhline(0, color="#636e72", linewidth=1, linestyle="--", alpha=0.6)
    ax.set_xlabel("GRU R²", fontsize=11)
    ax.set_ylabel("MAE Improvement over Baseline (%)", fontsize=11)
    ax.set_title("GRU R² vs. MAE Improvement over Moving Average Baseline",
                 fontsize=13, fontweight="bold")
    ax.grid(alpha=0.35)
    plt.tight_layout()
    plt.savefig(ROOT / "model_files" / "evaluation_scatter.png",
                dpi=150, bbox_inches="tight")
    plt.show()
    print("Saved → model_files/evaluation_scatter.png")
"""),

    # ── Products with R² > 0.5 ──────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
# Products where GRU is genuinely predictive (R² > 0.5)
good = ok_df[ok_df["gru_r2"] > 0.5].sort_values("gru_r2", ascending=False)
print(f"Products with GRU R² > 0.5 : {len(good)}")
if len(good):
    display(good[["product", "n_rows", "val_samples", "gru_mae", "gru_rmse",
                  "gru_r2", "mae_pct_improvement"]].reset_index(drop=True))
else:
    print("None — consider uploading more historical data (30+ months per product).")
"""),

    # ── Save CSV ─────────────────────────────────────────────────────────────────
    nbformat.v4.new_code_cell("""\
out_csv = ROOT / "model_files" / "evaluation_results_full.csv"
eval_df.to_csv(out_csv, index=False)
print(f"Full evaluation results saved → {out_csv}")
eval_df.tail(5)
"""),
]

# ── Append cells to existing notebook ─────────────────────────────────────────

nb = nbformat.read(NB_PATH, as_version=4)

# Remove any previously injected evaluation section (idempotent re-runs)
nb.cells = [
    c for c in nb.cells
    if "🔬 Model Evaluation" not in c.source
]

nb.cells.extend(CELLS)
nbformat.write(nb, NB_PATH)
print(f"✅ Injected {len(CELLS)} evaluation cells into {NB_PATH.name}")
