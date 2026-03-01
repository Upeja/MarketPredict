import React, { useState, useEffect } from "react";
import axios from "axios";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import {
  LineChart,
  Line as RechartsLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer
} from "recharts";
import { useAppContext } from "../context/AppContext";
import "../styles/Dashboard.css";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

function Dashboard() {
  const { selectedProduct, setSelectedProduct, setLastUpdated } = useAppContext();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [prediction, setPrediction] = useState(null);
  const [chartData, setChartData] = useState(null);
  const [decompData, setDecompData] = useState(null);
  const [productLoading, setProductLoading] = useState(false);

  useEffect(() => {
    fetchSummary();
  }, []);

  const fetchSummary = async () => {
    try {
      const response = await axios.get(
        "http://127.0.0.1:8000/predict/summary"
      );
      setSummary(response.data);
      if (response.data.available_products?.length > 0) {
        setSelectedProduct(response.data.available_products[0]);
      }
      // Update global last updated
      if (response.data.last_updated) {
        setLastUpdated(response.data.last_updated.substring(0, 7));
      }
    } catch (err) {
      console.error("Failed to load summary:", err);
      setSummary({
        available_products: [],
        total_products: 0,
        average_prediction: null,
        last_updated: null
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedProduct) {
      fetchProductData(selectedProduct);
    }
  }, [selectedProduct]);

  const fetchProductData = async (product) => {
    setProductLoading(true);
    setPrediction(null);
    setChartData(null);
    setDecompData(null);

    try {
      // Get next month prediction
      const predRes = await axios.get(
        "http://127.0.0.1:8000/predict/next",
        { params: { product } }
      );
      setPrediction(predRes.data);

      // Get chart data (historical + predictions)
      const chartRes = await axios.get(
        "http://127.0.0.1:8000/predict/chart",
        { params: { product, history_months: 24, forecast_months: 3 } }
      );

      if (chartRes.data.chart_data && chartRes.data.chart_data.length > 0) {
        // Prepare data for Chart.js
        const months = chartRes.data.chart_data.map(d => d.month);
        const sales = chartRes.data.chart_data.map(d => d.sales);
        const types = chartRes.data.chart_data.map(d => d.type);

        const chartConfig = {
          labels: months,
          datasets: [
            {
              label: "Actual Sales",
              data: chartRes.data.chart_data.map((d, idx) =>
                d.type === "Actual" ? d.sales : null
              ),
              borderColor: "#667eea",
              backgroundColor: "rgba(102, 126, 234, 0.1)",
              fill: false,
              tension: 0.4,
              borderWidth: 2,
              pointRadius: 5,
              pointBackgroundColor: "#667eea",
              pointBorderColor: "#fff",
              pointBorderWidth: 2,
            },
            {
              label: "Predicted Sales",
              data: chartRes.data.chart_data.map((d, idx) =>
                d.type === "Predicted" ? d.sales : null
              ),
              borderColor: "#82ca9d",
              backgroundColor: "rgba(130, 202, 157, 0.1)",
              fill: false,
              tension: 0.4,
              borderWidth: 2,
              borderDash: [5, 5],
              pointRadius: 5,
              pointBackgroundColor: "#82ca9d",
              pointBorderColor: "#fff",
              pointBorderWidth: 2,
            }
          ]
        };

        setChartData(chartConfig);
      }

      // Get seasonal decomposition data
      try {
        const decompRes = await axios.get(
          "http://127.0.0.1:8000/predict/decomposition",
          { params: { product } }
        );
        setDecompData(decompRes.data.decomposition);
      } catch (err) {
        console.error("Failed to load decomposition data:", err);
      }
    } catch (err) {
      console.error("Failed to load product data:", err);
    } finally {
      setProductLoading(false);
    }
  };

  if (loading) {
    return <div className="dashboard-loading">Loading dashboard...</div>;
  }

  return (
    <div className="dashboard-container">
      <h1>Sales Prediction Dashboard</h1>

      {summary && (
        <>
          {/* Summary Cards */}
          <div className="summary-cards">
            <div className="card">
              <h3>Total Products</h3>
              <p className="big-number">{summary.total_products || 0}</p>
            </div>
            <div className="card">
              <h3>Average Sales</h3>
              <p className="big-number">
                {summary.average_prediction || 0}
              </p>
            </div>
            <div className="card">
              <h3>Last Updated</h3>
              <p className="big-number">
                {summary.last_updated ? summary.last_updated.substring(0, 7) : "N/A"}
              </p>
            </div>
          </div>

          {/* Product Selector and Analysis */}
          {summary.available_products && summary.available_products.length > 0 && (
            <div className="product-analysis">
              <div className="product-selector">
                <label>Select Product:</label>
                <select
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  disabled={productLoading}
                >
                  {summary.available_products.map((product) => (
                    <option key={product} value={product}>
                      {product}
                    </option>
                  ))}
                </select>
              </div>

              {productLoading && <div className="loading">Loading predictions...</div>}

              {/* Next Month Prediction Summary */}
              {prediction && (
                <div className="prediction-summary">
                  <div className="summary-item">
                    <span className="label">Last Month Sales:</span>
                    <span className="value">{prediction.last_month_sales}</span>
                  </div>
                  <div className="summary-item">
                    <span className="label">Next Month Predicted:</span>
                    <span className={`value ${prediction.growth_percent >= 0 ? 'positive' : 'negative'}`}>
                      {prediction.predicted_sales}
                    </span>
                  </div>
                  <div className={`summary-item ${prediction.growth_percent >= 0 ? 'positive' : 'negative'}`}>
                    <span className="label">Growth:</span>
                    <span className="value">{prediction.growth_percent}%</span>
                  </div>
                </div>
              )}

              {/* Chart with Chart.js */}
              {chartData && (
                <div className="chart-container">
                  <h3>{selectedProduct} - Sales Trend (24 months history + 3 months forecast)</h3>
                  <div className="chart-wrapper">
                    <Line
                      data={chartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: true,
                        plugins: {
                          legend: {
                            position: "top",
                            labels: {
                              usePointStyle: true,
                              padding: 20,
                              font: {
                                size: 12,
                                weight: "600"
                              }
                            }
                          },
                          tooltip: {
                            backgroundColor: "rgba(0, 0, 0, 0.8)",
                            padding: 12,
                            titleFont: {
                              size: 13,
                              weight: "bold"
                            },
                            bodyFont: {
                              size: 12
                            },
                            displayColors: true,
                            borderColor: "#ddd",
                            borderWidth: 1
                          }
                        },
                        scales: {
                          y: {
                            beginAtZero: false,
                            ticks: {
                              font: {
                                size: 11
                              }
                            },
                            grid: {
                              color: "rgba(0, 0, 0, 0.05)"
                            }
                          },
                          x: {
                            ticks: {
                              font: {
                                size: 11
                              },
                              maxRotation: 45,
                              minRotation: 45
                            },
                            grid: {
                              display: false
                            }
                          }
                        }
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Seasonal Decomposition */}
              {decompData && decompData.length > 0 && (
                <div className="chart-container" style={{ marginTop: '30px' }}>
                  <h3>Seasonality Analysis</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '15px' }}>
                    {/* Seasonality Chart */}
                    <div className="decomp-chart-card">
                      <h4 style={{ marginBottom: '10px', color: '#a0aec0' }}>Seasonal Component</h4>
                      <ResponsiveContainer width="100%" height={200}>
                        <LineChart data={decompData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                          <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#a0aec0' }} minTickGap={30} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: '#a0aec0' }} width={40} tickLine={false} axisLine={false} />
                          <RechartsTooltip contentStyle={{ backgroundColor: '#1a202c', borderColor: '#2d3748', color: '#fff', borderRadius: '8px' }} itemStyle={{ color: '#ed64a6' }} />
                          <RechartsLine type="monotone" dataKey="seasonal" stroke="#ed64a6" strokeWidth={3} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default Dashboard;
