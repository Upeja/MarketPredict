import React, { useState } from "react";
import axios from "axios";

function PredictionPage() {
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);

  const getPrediction = async () => {
    setLoading(true);
    try {
      const res = await axios.get("http://localhost:5000/api/predict/next");
      setPrediction(res.data.prediction);
    } catch (error) {
      console.error("Prediction error:", error);
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: "30px" }}>
      <h2>Next Month Sales Forecast</h2>

      <button onClick={getPrediction} style={{ padding: 10, marginTop: 20 }}>
        Get Prediction
      </button>

      {loading && <p>Loading...</p>}

      {prediction && (
        <h3 style={{ marginTop: 20 }}>
          Predicted Sales: <b>{prediction.toLocaleString()}</b>
        </h3>
      )}
    </div>
  );
}

export default PredictionPage;
