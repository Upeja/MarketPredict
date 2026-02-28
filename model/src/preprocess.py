import pandas as pd
import shutil
from pathlib import Path

# Fix root directory (point to MarketPredict)
ROOT = Path(__file__).resolve().parents[2]

# Paths
DATA_IN        = ROOT / "dataset" / "monthly_sales_data_jun2023_feb2026.csv"
DATA_CLEAN     = ROOT / "dataset" / "cleaned_sales.csv"
DATA_LONG      = ROOT / "dataset" / "cleaned_sales_long.csv"

# model/dataset also needs these files (used by retrain_api)
MODEL_DATASET  = ROOT / "model" / "dataset"
MODEL_DATASET.mkdir(parents=True, exist_ok=True)


def load_raw(path):
    """Try multiple encodings until CSV loads successfully"""
    encodings = ["utf-8", "latin1", "cp1252"]
    for enc in encodings:
        try:
            df = pd.read_csv(path, encoding=enc, engine="python", on_bad_lines="skip")
            print(f"[OK] Loaded with encoding: {enc}")
            return df
        except Exception as ex:
            print(f"[X] Failed with {enc}: {ex}")
            continue
    raise ValueError("Could not read CSV in utf-8/latin1/cp1252")


def run_all():
    print("===== Running Preprocessing =====")

    df = load_raw(DATA_IN)

    # Standardise column names
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
    print(f"Columns: {list(df.columns)}")
    print(f"Rows loaded: {len(df)}")

    # --- cleaned_sales.csv : full cleaned raw (rename month→month, keep all cols) ---
    df_clean = df.copy()
    # Ensure 'month' col exists (source col is 'month' already)
    df_clean.to_csv(DATA_CLEAN, index=False)
    print(f"[OK] Saved cleaned CSV        -> {DATA_CLEAN}")

    # --- cleaned_sales_long.csv : only month | product | value (what models use) ---
    # Source columns after lower-casing: month, year, product, unit, quantity, rate, value
    long_df = df_clean[["month", "product", "value"]].copy()
    long_df = long_df.rename(columns={"month": "month"})   # already correct
    long_df["month"] = pd.to_datetime(long_df["month"])
    long_df = long_df.sort_values(["product", "month"]).reset_index(drop=True)

    long_df.to_csv(DATA_LONG, index=False)
    print(f"[OK] Saved long-format CSV    -> {DATA_LONG}")

    # Mirror both files into model/dataset/ so retrain_api finds them
    shutil.copy(DATA_CLEAN, MODEL_DATASET / "cleaned_sales.csv")
    shutil.copy(DATA_LONG,  MODEL_DATASET / "cleaned_sales_long.csv")
    print(f"[OK] Mirrored files to        -> {MODEL_DATASET}")

    # Quick sanity check
    print(f"\n--- Dataset summary ---")
    print(f"  Products : {long_df['product'].nunique()}")
    print(f"  Date range: {long_df['month'].min().date()} to {long_df['month'].max().date()}")
    print(f"  Total rows: {len(long_df)}")
    print("===== Done! =====")


if __name__ == "__main__":
    run_all()
