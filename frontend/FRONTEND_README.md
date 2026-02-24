# MarketPredict Frontend

A modern React-based sales forecasting dashboard with CSV upload and manual prediction capabilities.

## Features

### 1. **Dashboard**
- Overview of all available products
- Summary statistics (total products, average prediction, last update)
- Interactive product selector
- Historical sales trend visualization with actual vs. predicted sales

### 2. **CSV Upload**
- Bulk upload CSV files containing sales data
- Automatic validation and processing
- Batch predictions for multiple products
- Results displayed in a formatted table with confidence scores

### 3. **Manual Prediction**
- Select individual products
- Input optional parameters:
  - Last month's sales
  - Trend factor (growth rate)
  - Seasonality factor
- Get instant predictions with confidence scores

## File Structure

```
src/
├── components/
│   ├── Dashboard.jsx          # Main dashboard with charts
│   ├── CSVUpload.jsx          # CSV upload component
│   └── ManualPredictor.jsx    # Manual prediction form
├── pages/
│   └── MainPage.jsx           # Main page with tab navigation
├── styles/
│   ├── Dashboard.css          # Dashboard styles
│   ├── CSVUpload.css          # CSV upload styles
│   ├── ManualPredictor.css    # Manual predictor styles
│   └── MainPage.css           # Main page styles
├── App.js                     # Main app component
└── index.js                   # Entry point
```

## Setup & Installation

1. Install dependencies:
```bash
npm install
```

2. Make sure the backend FastAPI server is running on `http://127.0.0.1:8000`:
```bash
cd ../model/src
uvicorn app:app --reload
```

3. Start the development server:
```bash
npm start
```

The app will open at `http://localhost:3000`

## Dependencies

- **React** 18+
- **axios** - HTTP client for API calls
- **react-router-dom** - Navigation between pages
- **recharts** - Interactive charts and visualizations

## API Integration

The frontend connects to the FastAPI backend with the following endpoints:

- `GET /predict/summary` - Get dashboard summary and available products
- `GET /predict/next?product={name}` - Get product history and next prediction
- `POST /predict/manual` - Generate prediction with manual parameters
- `POST /predict/csv` - Upload and process CSV file

## CSV Format

For CSV uploads, ensure your file contains the following columns:
- `product_name` - Name of the product
- `date` - Sales date (YYYY-MM-DD format recommended)
- `quantity` - Sales quantity

Example:
```csv
product_name,date,quantity
Gents Shoes,2025-01-15,150
Ladies Bags,2025-01-15,200
```

## Styling

The application uses a modern gradient-based design with:
- Purple/blue gradient backgrounds (#667eea to #764ba2)
- Smooth transitions and hover effects
- Responsive grid layouts
- Mobile-friendly design

## Customization

### Change API Base URL
Edit the axios calls in each component to point to your backend URL:
```javascript
axios.get("http://YOUR_BACKEND_URL:8000/predict/...")
```

### Update Colors
Modify the gradient colors in CSS files:
```css
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
```

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers

## Troubleshooting

**CORS Errors**: Make sure the backend has CORS enabled for `http://localhost:3000`

**Connection Errors**: Verify the backend is running on `http://127.0.0.1:8000`

**CSV Upload Fails**: Check CSV format matches the required columns
