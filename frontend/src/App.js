// frontend/src/App.js
import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ResponsiveContainer
} from "recharts";

function App() {
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [message, setMessage] = useState("");

  /* ============================================================
     STEP 1.5 — LOAD PRODUCTS
     ============================================================ */
  useEffect(() => {
    const loadProducts = async () => {
      try {
        const res = await axios.get("http://127.0.0.1:5000/api/products");
        const list = Array.isArray(res.data) ? res.data : [];
        setProducts(list);
        if (list.length > 0) setSelected(list[0]);
      } catch (err) {
        console.error(err);
        setMessage("Failed to load products.");
      }
    };
    loadProducts();
  }, []);

  /* ============================================================
     FETCH PREDICTION + HISTORY
     ============================================================ */
  const fetchAll = async (product) => {
    if (!product) return;

    setLoading(true);
    setMessage("");
    setPrediction(null);
    setHistory([]);

    try {
      // Prediction
      const predRes = await axios.get(
        "http://127.0.0.1:5000/api/predict/next",
        { params: { product } }
      );
      setPrediction(Number(predRes.data.prediction));

      // History
      const histRes = await axios.get(
        "http://127.0.0.1:5000/api/history",
        { params: { product } }
      );

      const hist = (histRes.data.history || []).map(h => ({
        month: h.month,
        value: Number(h.value)
      }));

      setHistory(hist.slice(-12));
    } catch (err) {
      console.error(err);
      setMessage("Failed to fetch prediction or history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selected) fetchAll(selected);
  }, [selected]);

  /* ============================================================
     SAVE PREDICTION TO BACKEND (MYSQL)
     ============================================================ */
  const savePrediction = async () => {
    if (!selected || prediction == null) {
      setMessage("No prediction to save.");
      return;
    }

    try {
      const res = await axios.post(
        "http://127.0.0.1:5000/api/save-prediction",
        {
          product: selected,
          predicted_value: prediction
        }
      );

      setMessage(res.data.message || "Prediction saved successfully.");
    } catch (err) {
      console.error(err);
      setMessage("Failed to save prediction.");
    }
  };

  /* ============================================================
     CHART DATA (history + predicted point)
     ============================================================ */
  const chartData = (() => {
    const out = history.map(h => ({
      month: h.month,
      value: h.value,
      predicted: false
    }));

    if (prediction != null) {
      let nextLabel = "Next";
      if (history.length > 0) {
        const last = history[history.length - 1].month;
        const d = new Date(last.length === 7 ? last + "-01" : last);
        d.setMonth(d.getMonth() + 1);
        nextLabel = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      }

      out.push({
        month: nextLabel,
        value: prediction,
        predicted: true
      });
    }

    return out;
  })();

  return (
    <div style={{ padding: 28, maxWidth: 1000, margin: "0 auto" }}>
      <h1>MarketPredict — Product Forecast</h1>

      <label>
        <strong>Select product:</strong>{" "}
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {products.map(p => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </label>

      <div style={{ margin: "16px 0" }}>
        <button onClick={() => fetchAll(selected)} disabled={loading}>
          {loading ? "Loading..." : "Get Prediction"}
        </button>

        <button
          onClick={savePrediction}
          disabled={prediction == null}
          style={{ marginLeft: 10 }}
        >
          Save Prediction
        </button>
      </div>

      <h3>Prediction</h3>
      <div style={{ fontSize: 22, fontWeight: "bold" }}>
        {prediction == null ? "—" : prediction.toLocaleString()}
      </div>

      <div style={{ height: 320, marginTop: 20 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip />
            <Legend />

            <Line
              type="monotone"
              dataKey="value"
              stroke="#1976d2"
              strokeWidth={2}
              dot={(props) => {
                const { cx, cy, payload } = props;
                if (payload?.predicted) {
                  return <circle cx={cx} cy={cy} r={7} fill="#e53935" />;
                }
                return <circle cx={cx} cy={cy} r={3} fill="#1976d2" />;
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p style={{ color: "#666" }}>{message}</p>
    </div>
  );
}

export default App;
