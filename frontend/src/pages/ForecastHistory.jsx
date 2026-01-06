// frontend/src/pages/ForecastHistory.js

import React, { useEffect, useState } from "react";
import axios from "axios";

function ForecastHistory() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchForecasts();
  }, []);

  const fetchForecasts = async () => {
    setLoading(true);
    setError("");

    try {
      // 🔐 Get JWT token from localStorage
      const token = localStorage.getItem("token");

      if (!token) {
        setError("You are not logged in.");
        setLoading(false);
        return;
      }

      // ✅ Call protected API with Authorization header
      const res = await axios.get(
        "http://127.0.0.1:5000/api/forecasts",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Backend returns rows array
      setRows(res.data || []);
    } catch (err) {
      console.error("Failed to load forecasts", err);
      setError("Failed to load forecast history.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ marginTop: 40 }}>
      {/* 🔹 BACK TO DASHBOARD BUTTON */}
      <div style={{ marginBottom: 20 }}>
        <button
          onClick={() => window.location.href = "/dashboard"}
          style={{ padding: "8px 12px" }}
        >
          Back to Dashboard
        </button>
      </div>

      <h2>Saved Forecast History</h2>

      {loading && <p>Loading...</p>}

      {!loading && error && (
        <p style={{ color: "red" }}>{error}</p>
      )}

      {!loading && !error && rows.length === 0 && (
        <p>No saved forecasts yet.</p>
      )}

      {!loading && rows.length > 0 && (
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginTop: 16,
          }}
        >
          <thead>
            <tr style={{ background: "#f5f5f5" }}>
              <th style={th}>Product</th>
              <th style={th}>Predicted Value</th>
              <th style={th}>Predicted For</th>
              <th style={th}>Saved At</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td style={td}>{r.product}</td>
                <td style={td}>
                  {Number(r.predicted_value).toLocaleString()}
                </td>
                <td style={td}>{r.predicted_for}</td>
                <td style={td}>
                  {new Date(r.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

const th = {
  padding: 10,
  borderBottom: "1px solid #ddd",
  textAlign: "left",
};

const td = {
  padding: 10,
  borderBottom: "1px solid #eee",
};

export default ForecastHistory;
