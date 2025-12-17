import pandas as pd
from pathlib import Path

# Fix root directory (point to MarketPredict)
ROOT = Path(__file__).resolve().parents[2]

DATA_IN = ROOT / "dataset" / "sales_raw.csv"
DATA_CLEAN = ROOT / "dataset" / "cleaned_sales.csv"
DATA_LONG = ROOT / "dataset" / "cleaned_sales_long.csv"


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

def standardize_columns(df):
    """Convert column names to lowercase and clean spaces"""
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
    return df

def convert_to_long(df):
    """Convert month-based matrix to long format"""
    long_df = pd.melt(
        df,
        id_vars=["product"],
        var_name="month",
        value_name="value"
    )
    return long_df

def run_all():
    print("===== Running Preprocessing =====")

    df = load_raw(DATA_IN)
    df = standardize_columns(df)

    df.to_csv(DATA_CLEAN, index=False)
    print(f"[✓] Saved cleaned CSV → {DATA_CLEAN}")

    # If your file is already long format, we skip melt
    if "month" not in df.columns:
        long_df = convert_to_long(df)
        long_df.to_csv(DATA_LONG, index=False)
        print(f"[✓] Saved long-format CSV → {DATA_LONG}")
    else:
        print("[i] File already long-format. Skipping melt()")

    print("===== Done! =====")

if __name__ == "__main__":
    run_all()
