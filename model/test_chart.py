import requests
import json

product = 'Ankle Shoes'
url = f'http://127.0.0.1:8000/predict/chart?product={product}&history_months=12&forecast_months=3'

try:
    response = requests.get(url, timeout=10)
    print(f'Status: {response.status_code}')
    data = response.json()
    print(f'Keys: {data.keys()}')
    if 'chart_data' in data:
        print(f'Chart data count: {len(data["chart_data"])}')
        print(f'First 3 items:')
        for item in data["chart_data"][:3]:
            print(f'  {item}')
        print(f'Last 3 items:')
        for item in data["chart_data"][-3:]:
            print(f'  {item}')
except Exception as e:
    print(f'Error: {e}')
