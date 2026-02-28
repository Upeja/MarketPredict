import React, { useState, useEffect } from "react";
import axios from "axios";
import "../styles/ManualPredictor.css";

function ManualPredictor({ initialProduct, onPredictSuccess }) {
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState({
    product: initialProduct || "",
    last_sales: "",
    trend: "",
    seasonality: "",
  });
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Sync initialProduct into form when it changes (e.g. user changes global selector)
  useEffect(() => {
    if (initialProduct) {
      setFormData((prev) => ({ ...prev, product: initialProduct }));
    }
  }, [initialProduct]);

  useEffect(() => {
    // Get available products from summary endpoint
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get("http://127.0.0.1:8000/predict/summary");
      if (response.data.available_products) {
        setProducts(response.data.available_products);
      }
    } catch (err) {
      console.error("Failed to load products:", err);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setError("");
    setPrediction(null);

    if (!formData.product) {
      setError("Please select a product");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        "http://127.0.0.1:8000/predict/manual",
        {
          product: formData.product,
          last_sales: parseFloat(formData.last_sales) || null,
          trend: parseFloat(formData.trend) || null,
          seasonality: parseFloat(formData.seasonality) || null,
        }
      );

      setPrediction(response.data);
      // Notify parent page to update global data source
      if (onPredictSuccess) onPredictSuccess();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Error generating prediction"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="manual-predictor-container">
      <div className="predictor-form">
        <h2>Manual Prediction</h2>
        <form onSubmit={handlePredict}>
          <div className="form-group">
            <label htmlFor="product">Select Product *</label>
            <select
              id="product"
              name="product"
              value={formData.product}
              onChange={handleInputChange}
              required
            >
              <option value="">-- Choose a product --</option>
              {products.map((prod) => (
                <option key={prod} value={prod}>
                  {prod}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="last_sales">Last Month Sales (optional)</label>
            <input
              type="number"
              id="last_sales"
              name="last_sales"
              placeholder="e.g., 1500"
              value={formData.last_sales}
              onChange={handleInputChange}
              step="0.01"
            />
          </div>

          <div className="form-group">
            <label htmlFor="trend">Trend (optional)</label>
            <input
              type="number"
              id="trend"
              name="trend"
              placeholder="e.g., 0.05 for 5% growth"
              value={formData.trend}
              onChange={handleInputChange}
              step="0.01"
            />
          </div>

          <div className="form-group">
            <label htmlFor="seasonality">Seasonality Factor (optional)</label>
            <input
              type="number"
              id="seasonality"
              name="seasonality"
              placeholder="e.g., 1.1 for 10% seasonal boost"
              value={formData.seasonality}
              onChange={handleInputChange}
              step="0.01"
            />
          </div>

          <button type="submit" disabled={loading} className="predict-btn">
            {loading ? "Predicting..." : "Generate Prediction"}
          </button>
        </form>

        {error && <div className="error-message">{error}</div>}
      </div>

      {prediction && (
        <div className="prediction-result">
          <h3>Prediction Result</h3>
          <div className="result-card">
            <div className="result-item">
              <span className="label">Product:</span>
              <span className="value">{prediction.product}</span>
            </div>
            <div className="result-item highlight">
              <span className="label">Predicted Sales:</span>
              <span className="value">
                {prediction.predicted_sales.toFixed(2)}
              </span>
            </div>
            {prediction.confidence && (
              <div className="result-item">
                <span className="label">Confidence:</span>
                <span className="value">
                  {(prediction.confidence * 100).toFixed(1)}%
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ManualPredictor;
