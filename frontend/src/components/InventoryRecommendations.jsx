import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    Cell,
} from "recharts";
import { calcInventoryRecommendation, calcSensitivityAnalysis } from "../utils/inventory";
import { useAppContext } from "../context/AppContext";
import "../styles/InventoryRecommendations.css";

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const SERVICE_LEVELS = [90, 95, 97, 99];

const CHART_COLORS = {
    current: "#667eea",
    forecast: "#f6c90e",
    reorder: "#82ca9d",
};

const RISK_META = {
    safe: { emoji: "🟢", label: "Safe", cls: "safe" },
    medium: { emoji: "🟡", label: "Medium Risk", cls: "medium" },
    high: { emoji: "🔴", label: "High Risk", cls: "high" },
};

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────
function InventoryRecommendations() {
    // Pull product list + selected product from global context
    const {
        products,
        productsLoading,
        selectedProduct,
        setSelectedProduct,
    } = useAppContext();

    // Forecast demand fetched from API
    const [forecastDemand, setForecastDemand] = useState(null);
    const [forecastLoading, setForecastLoading] = useState(false);

    // Form inputs
    const [currentInventory, setCurrentInventory] = useState("");
    const [leadTimeDays, setLeadTimeDays] = useState(14);
    const [serviceLevel, setServiceLevel] = useState(95);
    const [reviewPeriodDays, setReviewPeriodDays] = useState(30);

    // Form validation errors
    const [errors, setErrors] = useState({});

    // Calculated result
    const [result, setResult] = useState(null);

    // Sensitivity analysis (95% vs 99%)
    const [sensitivity, setSensitivity] = useState(null);

    // API error
    const [apiError, setApiError] = useState("");

    // ── Fetch forecast demand when product changes ───────────────
    const fetchForecast = useCallback(async (product) => {
        if (!product) return;
        setForecastLoading(true);
        setForecastDemand(null);
        setResult(null);
        setApiError("");
        try {
            const res = await axios.get("http://127.0.0.1:8000/predict/next", {
                params: { product },
            });
            const demand = res.data?.predicted_sales ?? null;
            setForecastDemand(demand);
        } catch (err) {
            console.error("Failed to fetch forecast:", err);
            setApiError(
                "Could not load forecast for this product. Using 0 as default — enter manually if needed."
            );
            setForecastDemand(0);
        } finally {
            setForecastLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchForecast(selectedProduct);
    }, [selectedProduct, fetchForecast]);

    // ── Validation ───────────────────────────────────────────────
    const validate = () => {
        const newErrors = {};
        const inv = parseFloat(currentInventory);

        if (currentInventory === "" || isNaN(inv)) {
            newErrors.currentInventory = "Current inventory is required";
        } else if (inv < 0) {
            newErrors.currentInventory = "Inventory cannot be negative";
        }

        const lt = parseFloat(leadTimeDays);
        if (!lt || lt <= 0) {
            newErrors.leadTimeDays = "Lead time must be a positive number";
        }

        const rp = parseFloat(reviewPeriodDays);
        if (!rp || rp <= 0) {
            newErrors.reviewPeriodDays = "Review period must be a positive number";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    // ── Generate recommendation ──────────────────────────────────
    const handleGenerate = () => {
        if (!validate()) return;

        const demand = forecastDemand ?? 0;
        const inv = parseFloat(currentInventory);
        const lt = parseFloat(leadTimeDays);

        const recommendation = calcInventoryRecommendation({
            forecastDemand: demand,
            currentInventory: inv,
            leadTimeDays: lt,
            serviceLevel: parseInt(serviceLevel, 10),
            reviewPeriodDays: parseFloat(reviewPeriodDays),
        });

        const sensitivityData = calcSensitivityAnalysis({
            forecastDemand: demand,
            currentInventory: inv,
            leadTimeDays: lt,
        });

        setResult(recommendation);
        setSensitivity(sensitivityData);
    };

    // ── Chart data ───────────────────────────────────────────────
    const chartData = result
        ? [
            { name: "Current\nInventory", value: Math.round(parseFloat(currentInventory)), fill: CHART_COLORS.current },
            { name: "Forecast\nDemand", value: result.forecastDemand, fill: CHART_COLORS.forecast },
            { name: "Reorder\nQty", value: result.reorderQty, fill: CHART_COLORS.reorder },
        ]
        : [];

    const isGenerateDisabled =
        productsLoading || forecastLoading || !selectedProduct || forecastDemand === null;

    // ─────────────────────────────────────────────────────────────
    // Render
    // ─────────────────────────────────────────────────────────────
    return (
        <div className="inventory-container">
            <h1>📦 Inventory Recommendations</h1>

            {/* ── API error banner ── */}
            {apiError && <div className="inv-error-banner">⚠️ {apiError}</div>}

            {/* ══════════════════════════════════════════════════════
          INPUTS CARD
         ══════════════════════════════════════════════════════ */}
            <div className="inv-inputs-card">
                <h2>🔧 Configure Parameters</h2>

                <div className="inv-form-grid">
                    {/* Product */}
                    <div className="inv-form-group">
                        <label htmlFor="inv-product">Product</label>
                        {productsLoading ? (
                            <div className="inv-loading" style={{ padding: "0.9rem", marginBottom: 0 }}>
                                Loading products…
                            </div>
                        ) : (
                            <select
                                id="inv-product"
                                value={selectedProduct}
                                onChange={(e) => setSelectedProduct(e.target.value)}
                                disabled={forecastLoading}
                            >
                                {products.length === 0 && (
                                    <option value="">No products available</option>
                                )}
                                {products.map((p) => (
                                    <option key={p} value={p}>
                                        {p}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    {/* Current Inventory */}
                    <div className="inv-form-group">
                        <label htmlFor="inv-current">Current Inventory</label>
                        <input
                            id="inv-current"
                            type="number"
                            min="0"
                            placeholder="e.g. 500"
                            value={currentInventory}
                            onChange={(e) => {
                                setCurrentInventory(e.target.value);
                                if (errors.currentInventory)
                                    setErrors((prev) => ({ ...prev, currentInventory: undefined }));
                            }}
                            className={errors.currentInventory ? "input-error" : ""}
                        />
                        {errors.currentInventory && (
                            <span className="field-error">{errors.currentInventory}</span>
                        )}
                    </div>

                    {/* Lead Time */}
                    <div className="inv-form-group">
                        <label htmlFor="inv-lead">Lead Time (days)</label>
                        <input
                            id="inv-lead"
                            type="number"
                            min="1"
                            placeholder="14"
                            value={leadTimeDays}
                            onChange={(e) => {
                                setLeadTimeDays(e.target.value);
                                if (errors.leadTimeDays)
                                    setErrors((prev) => ({ ...prev, leadTimeDays: undefined }));
                            }}
                            className={errors.leadTimeDays ? "input-error" : ""}
                        />
                        {errors.leadTimeDays && (
                            <span className="field-error">{errors.leadTimeDays}</span>
                        )}
                    </div>

                    {/* Service Level */}
                    <div className="inv-form-group">
                        <label htmlFor="inv-sl">Service Level</label>
                        <select
                            id="inv-sl"
                            value={serviceLevel}
                            onChange={(e) => setServiceLevel(parseInt(e.target.value, 10))}
                        >
                            {SERVICE_LEVELS.map((sl) => (
                                <option key={sl} value={sl}>
                                    {sl}%
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Review Period */}
                    <div className="inv-form-group">
                        <label htmlFor="inv-review">Review Period (days)</label>
                        <input
                            id="inv-review"
                            type="number"
                            min="1"
                            placeholder="30"
                            value={reviewPeriodDays}
                            onChange={(e) => {
                                setReviewPeriodDays(e.target.value);
                                if (errors.reviewPeriodDays)
                                    setErrors((prev) => ({ ...prev, reviewPeriodDays: undefined }));
                            }}
                            className={errors.reviewPeriodDays ? "input-error" : ""}
                        />
                        {errors.reviewPeriodDays && (
                            <span className="field-error">{errors.reviewPeriodDays}</span>
                        )}
                    </div>

                    {/* Forecast demand (read-only from API) */}
                    <div className="inv-form-group">
                        <label>Forecast Demand (30 days)</label>
                        <input
                            type="text"
                            readOnly
                            value={
                                forecastLoading
                                    ? "Loading…"
                                    : forecastDemand !== null
                                        ? Math.round(forecastDemand)
                                        : "—"
                            }
                            style={{ background: "#f8f9fa", cursor: "default", color: "#667eea", fontWeight: 700 }}
                        />
                    </div>
                </div>

                {/* Generate button */}
                <button
                    className="inv-generate-btn"
                    onClick={handleGenerate}
                    disabled={isGenerateDisabled}
                    id="inv-generate-btn"
                >
                    {forecastLoading ? "⏳ Loading Forecast…" : "🚀 Generate Recommendation"}
                </button>
            </div>

            {/* ══════════════════════════════════════════════════════
          RESULTS SECTION
         ══════════════════════════════════════════════════════ */}
            {result && (
                <div className="inv-results-section">
                    {/* Reorder Point info pill */}
                    <div className="inv-rop-info">
                        ℹ️ Reorder Point for <strong>{selectedProduct}</strong> is{" "}
                        <strong>{result.reorderPoint} units</strong> — trigger a new order when
                        stock drops to this level.
                    </div>

                    {/* 4 metric cards */}
                    <div className="inv-results-grid">
                        {/* Card 1: Forecast Demand */}
                        <div className="inv-metric-card">
                            <span className="inv-metric-icon">📈</span>
                            <div className="inv-metric-label">Forecast Demand (30 days)</div>
                            <div className="inv-metric-value">
                                {result.forecastDemand.toLocaleString()}
                            </div>
                        </div>

                        {/* Card 2: Safety Stock */}
                        <div className="inv-metric-card">
                            <span className="inv-metric-icon">🛡️</span>
                            <div className="inv-metric-label">Safety Stock</div>
                            <div className="inv-metric-value">
                                {result.safetyStock.toLocaleString()}
                            </div>
                        </div>

                        {/* Card 3: Reorder Quantity */}
                        <div className="inv-metric-card">
                            <span className="inv-metric-icon">🛒</span>
                            <div className="inv-metric-label">Recommended Reorder Qty</div>
                            <div className="inv-metric-value">
                                {result.reorderQty.toLocaleString()}
                            </div>
                        </div>

                        {/* Card 4: Stock Risk */}
                        <div className="inv-metric-card">
                            <span className="inv-metric-icon">⚡</span>
                            <div className="inv-metric-label">Stock Risk</div>
                            <div className="inv-metric-value">
                                <span className={`inv-risk-badge ${RISK_META[result.riskLevel].cls}`}>
                                    {RISK_META[result.riskLevel].emoji}{" "}
                                    {RISK_META[result.riskLevel].label}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Bar Chart */}
                    <div className="inv-chart-card">
                        <h3>📊 Inventory Overview — {selectedProduct}</h3>
                        <div className="inv-chart-wrapper">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={chartData}
                                    margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
                                    barSize={56}
                                >
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                                    <XAxis
                                        dataKey="name"
                                        tick={{ fontSize: 13, fontWeight: 600, fill: "#5f6368" }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 12, fill: "#888" }}
                                        axisLine={false}
                                        tickLine={false}
                                        width={60}
                                    />
                                    <Tooltip
                                        formatter={(value, name) => [value.toLocaleString(), name]}
                                        contentStyle={{
                                            borderRadius: 10,
                                            border: "1px solid #e0e0e0",
                                            boxShadow: "0 8px 20px rgba(0,0,0,0.1)",
                                            fontSize: 13,
                                        }}
                                        cursor={{ fill: "rgba(102,126,234,0.06)" }}
                                    />
                                    <Legend
                                        formatter={(value) => (
                                            <span style={{ fontSize: 13, fontWeight: 600, color: "#5f6368" }}>
                                                {value}
                                            </span>
                                        )}
                                    />
                                    <Bar dataKey="value" name="Units" radius={[6, 6, 0, 0]}>
                                        {chartData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.fill} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* ── Sensitivity Analysis Card ── */}
                    {sensitivity && (
                        <div className="inv-sensitivity-card">
                            <div className="inv-sensitivity-header">
                                <span className="inv-sensitivity-icon">🎯</span>
                                <div>
                                    <h3>Sensitivity Analysis</h3>
                                    <p className="inv-sensitivity-subtitle">Service Level Impact on Safety Stock &amp; Reorder Quantity</p>
                                </div>
                            </div>

                            <div className="inv-sensitivity-table-wrapper">
                                <table className="inv-sensitivity-table">
                                    <thead>
                                        <tr>
                                            <th>Service Level</th>
                                            <th>Z-Score</th>
                                            <th>Safety Stock</th>
                                            <th>Reorder Qty</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sensitivity.rows.map((row) => {
                                            const isSelected = row.serviceLevel === serviceLevel;
                                            return (
                                                <tr
                                                    key={row.serviceLevel}
                                                    className={isSelected ? "inv-sens-row-active" : ""}
                                                >
                                                    <td>
                                                        <span className="inv-sens-sl-badge">
                                                            {row.serviceLevel}%
                                                        </span>
                                                        {isSelected && (
                                                            <span className="inv-sens-selected-tag">current</span>
                                                        )}
                                                    </td>
                                                    <td className="inv-sens-mono">{row.z.toFixed(2)}</td>
                                                    <td className="inv-sens-num">{row.safetyStock.toLocaleString()}</td>
                                                    <td className="inv-sens-num">{row.reorderQty.toLocaleString()}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Insight text */}
                            <div className="inv-sensitivity-insight">
                                <span className="inv-insight-icon">💡</span>
                                <span>
                                    Increasing service level from{" "}
                                    <strong>95% → 99%</strong> raises safety stock by{" "}
                                    <strong className="inv-insight-highlight">
                                        {sensitivity.insight.ssIncreasePercent}%
                                    </strong>
                                    {" "}(
                                    {sensitivity.rows[0].safetyStock.toLocaleString()} →{" "}
                                    {sensitivity.rows[1].safetyStock.toLocaleString()} units).{" "}
                                    {sensitivity.insight.reorderQtyIncreased ? (
                                        <>
                                            Reorder quantity{" "}
                                            <strong className="inv-insight-highlight">
                                                increases by {sensitivity.insight.reorderQtyDelta.toLocaleString()} units
                                            </strong>{" "}
                                            to maintain the higher service level.
                                        </>
                                    ) : (
                                        <>
                                            Reorder quantity{" "}
                                            <strong>stays the same</strong> — current inventory already
                                            covers the additional safety buffer.
                                        </>
                                    )}
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default InventoryRecommendations;
