// frontend/src/pages/PredictionPage.jsx

import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer
} from "recharts";

function PredictionPage() {
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  /* =========================
     LOAD PRODUCTS
     ========================= */
  useEffect(() => {
    axios
      .get("http://127.0.0.1:5000/api/products")
      .then(res => {
        setProducts(res.data);
        if (res.data.length) setSelected(res.data[0]);
      })
      .catch(() => console.error("Failed to load products"));
  }, []);

  /* =========================
     FETCH HISTORY + PREDICTION
     ========================= */
  const fetchAll = async (product) => {
    if (!product) return;

    setLoading(true);
    setPrediction(null);
    setHistory([]);

    try {
      // HISTORY (Node / Flask)
      const histRes = await axios.get(
        "http://127.0.0.1:5000/api/history",
        { params: { product } }
      );

      const hist = histRes.data.history || [];
      setHistory(hist.slice(-12));

      // PREDICTION (FastAPI - GRU)
      try {
        const predRes = await axios.get(
          "http://127.0.0.1:8000/predict/next",
          { params: { product } }
        );

        const value = Number(predRes.data.predicted_sales);
        setPrediction(isNaN(value) ? null : value);
      } catch {
        setPrediction(null);
      }

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selected) fetchAll(selected);
  }, [selected]);

  /* =========================
     KPI CALCULATIONS (FIXED)
     ========================= */
  const lastMonth =
    history.length > 0
      ? Number(history[history.length - 1].value)
      : null;

  const avgSales =
    history.length > 0
      ? history.reduce((sum, h) => sum + Number(h.value), 0) / history.length
      : null;

  const growth =
    lastMonth !== null &&
    !isNaN(lastMonth) &&
    prediction !== null &&
    !isNaN(prediction)
      ? ((prediction - lastMonth) / lastMonth) * 100
      : null;

  /* =========================
     CHART DATA (Option B)
     ========================= */
  const chartData = [...history];

  if (prediction !== null && history.length) {
    chartData.push({
      month: "Next",
      value: prediction
    });
  }

  /* =========================
     UI
     ========================= */
  return (
    <div style={{ padding: 30, maxWidth: 1200, margin: "auto" }}>

      {/* NAV BAR */}
      <div style={{ marginBottom: 20 }}>
        <button
          onClick={() => window.location.href = "/forecast-history"}
          style={{ marginRight: 10 }}
        >
          Forecast History
        </button>

        <button
          onClick={() => {
            localStorage.removeItem("token");
            window.location.href = "/";
          }}
        >
          Logout
        </button>
      </div>

      <h1>MarketPredict Dashboard</h1>

      <select
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        style={{ padding: 8, marginBottom: 20 }}
      >
        {products.map(p => (
          <option key={p} value={p}>{p}</option>
        ))}
      </select>

      {/* KPI CARDS */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        gap: 16,
        marginBottom: 30
      }}>
        <KPI title="Predicted Sales" value={prediction} />
        <KPI title="Last Month" value={lastMonth} />
        <KPI title="Avg (12M)" value={avgSales} />
        <KPI title="Growth %" value={growth} isPercent />
      </div>

      {/* CHART */}
      <div style={{
        background: "#fff",
        padding: 20,
        borderRadius: 12,
        boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
      }}>
        <h3>Sales Trend</h3>
        <div style={{ height: 320 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line
                dataKey="value"
                stroke="#1976d2"
                strokeWidth={3}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {loading && <p>Loading...</p>}
    </div>
  );
}

/* =========================
   KPI COMPONENT
   ========================= */
const KPI = ({ title, value, isPercent }) => {
  const isValid = value !== null && !isNaN(value);

  return (
    <div style={{
      background: "#fff",
      padding: 18,
      borderRadius: 12,
      boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
    }}>
      <div style={{ color: "#666", fontSize: 14 }}>{title}</div>
      <div style={{ fontSize: 26, fontWeight: "bold" }}>
        {isValid
          ? isPercent
            ? value.toFixed(1) + "%"
            : Number(value).toLocaleString()
          : "N/A"}
      </div>
    </div>
  );
};

export default PredictionPage;
