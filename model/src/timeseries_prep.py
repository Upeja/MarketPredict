import pandas as pd
from pathlib import Path

print("===== Preparing Long Format Monthly Data =====")

# Base path (MarketPredict root)
ROOT = Path(__file__).resolve().parents[2]

# Input and output file paths
RAW = ROOT / "dataset" / "sales_raw.csv"
LONG = ROOT / "dataset" / "cleaned_sales_long.csv"

# Read raw CSV
df = pd.read_csv(RAW)

# Normalize column names
df.columns = df.columns.str.strip().str.lower()
# Now they should be: month, product, unit, quantity, rate, value

print("Columns after normalization:", df.columns.tolist())

# Convert month column
df["month"] = pd.to_datetime(df["month"], format="%Y-%m")

# Ensure numeric values
df["value"] = pd.to_numeric(df["value"], errors="coerce")

# Group by month + product to get monthly totals
monthly = (
    df.groupby(["month", "product"])["value"]
    .sum()
    .reset_index()
    .sort_values(["month", "product"])
)

# Save result
monthly.to_csv(LONG, index=False)
print("Saved long format to:", LONG)
print(monthly.head())
