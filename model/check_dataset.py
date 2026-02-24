import pandas as pd
from pathlib import Path

# Load the existing dataset
dataset_path = Path("d:/MarketPredict/model/dataset/cleaned_sales_long.csv")
df_existing = pd.read_csv(dataset_path)

print("Current dataset info:")
print(f"Shape: {df_existing.shape}")
print(f"Columns: {df_existing.columns.tolist()}")
print(f"Date range: {df_existing['month'].min()} to {df_existing['month'].max()}")
print(f"\nLast 5 rows:")
print(df_existing.tail())

# Get unique products
products = sorted(df_existing['product'].unique())
print(f"\nTotal products: {len(products)}")
print(f"Sample products: {products[:5]}")
