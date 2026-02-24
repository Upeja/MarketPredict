import pandas as pd
from pathlib import Path

def append_new_data(new_data_path: str, dataset_path: str = "d:/MarketPredict/model/dataset/cleaned_sales_long.csv"):
    """
    Append new month's data to the existing dataset.
    
    Args:
        new_data_path: Path to the new CSV file (should have columns: month, product, value)
        dataset_path: Path to the existing dataset
    
    Returns:
        Updated dataframe
    """
    # Load existing data
    df_existing = pd.read_csv(dataset_path)
    
    # Load new data
    df_new = pd.read_csv(new_data_path)
    
    # Validate format
    if not all(col in df_new.columns for col in ['month', 'product', 'value']):
        raise ValueError("New data must have columns: month, product, value")
    
    # Check if data already exists (to avoid duplicates)
    existing_dates = set(df_existing['month'].unique())
    new_dates = set(df_new['month'].unique())
    
    duplicates = existing_dates & new_dates
    if duplicates:
        print(f"Warning: Dates {duplicates} already exist. Removing duplicates from new data...")
        df_new = df_new[~df_new['month'].isin(duplicates)]
    
    # Append new data
    df_combined = pd.concat([df_existing, df_new], ignore_index=True)
    
    # Sort by month and product
    df_combined['month'] = pd.to_datetime(df_combined['month'])
    df_combined = df_combined.sort_values(['month', 'product']).reset_index(drop=True)
    df_combined['month'] = df_combined['month'].dt.strftime('%Y-%m-%d')
    
    # Save back to CSV
    df_combined.to_csv(dataset_path, index=False)
    
    print(f"✓ Dataset updated successfully!")
    print(f"  New shape: {df_combined.shape}")
    print(f"  Date range: {df_combined['month'].min()} to {df_combined['month'].max()}")
    
    return df_combined

if __name__ == "__main__":
    # Example usage - modify path to your new data file
    import sys
    
    if len(sys.argv) < 2:
        print("Usage: python update_dataset.py <path_to_new_data.csv>")
        print("\nExample:")
        print("  python update_dataset.py d:\\MarketPredict\\dataset\\december_2025.csv")
    else:
        new_file = sys.argv[1]
        append_new_data(new_file)
