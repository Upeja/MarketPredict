import React, { useState } from "react";
import axios from "axios";
import { useToast } from "../context/ToastContext";
import "../styles/CSVUpload.css";

function CSVUpload({ onUploadSuccess }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const { showToast } = useToast();

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith(".csv")) {
        setError("Please upload a CSV file");
        return;
      }
      setFile(selectedFile);
      setError("");
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError("Please select a file");
      return;
    }

    setLoading(true);
    setError("");
    setResults(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await axios.post(
        "http://127.0.0.1:8000/predict/upload",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setResults(response.data);
      setFile(null);
      showToast("CSV uploaded and predictions generated successfully!", "success");
      // Notify parent page so it can update global state
      if (onUploadSuccess) onUploadSuccess();
    } catch (err) {
      const errMsg = err.response?.data?.detail || "Error processing CSV. Please check the format.";
      setError(errMsg);
      showToast(errMsg, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="csv-upload-container">
      <div className="upload-box">
        <h2>Upload Sales Data (CSV)</h2>
        <p className="hint">
          CSV should contain: product, month (YYYY-MM), sales
        </p>

        <div className="file-input-wrapper">
          <input
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            disabled={loading}
            id="csv-file"
          />
          <label htmlFor="csv-file" className="file-label">
            {file ? file.name : "Choose CSV file"}
          </label>
        </div>

        <button
          className="upload-btn"
          onClick={handleUpload}
          disabled={!file || loading}
        >
          {loading ? "Processing..." : "Upload & Predict"}
        </button>

        {error && <div className="error-message">{error}</div>}
      </div>

      {results && (
        <div className="results-container">
          <h3>Prediction Results</h3>

          {results.data_appended && (
            <div className="success-message">
              ✓ {results.message}
            </div>
          )}

          <div className="results-table">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Last Sales</th>
                  <th>Predicted Month 1</th>
                  <th>Trend</th>
                  <th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {results.predictions &&
                  results.predictions.map((pred, idx) => (
                    <tr key={idx}>
                      <td>{pred.product}</td>
                      <td>{pred.last_sales.toFixed(2)}</td>
                      <td>{pred.forecast_3_months[0]?.predicted_sales.toFixed(2)}</td>
                      <td>{pred.forecast_3_months[0]?.trend}</td>
                      <td>{pred.confidence_level}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default CSVUpload;
