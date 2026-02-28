import React, { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip,
    Legend, ResponsiveContainer, Cell,
} from "recharts";
import { Line } from "react-chartjs-2";
import {
    Chart as ChartJS, CategoryScale, LinearScale, PointElement,
    LineElement, Title, Tooltip, Legend as ChartLegend,
} from "chart.js";
import { useAppContext } from "../context/AppContext";
import "../styles/Reports.css";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, ChartLegend);

const API = "http://127.0.0.1:8000";

const TREND_META = {
    Growing: { cls: "trend-growing", icon: "📈" },
    Stable: { cls: "trend-stable", icon: "➡️" },
    Declining: { cls: "trend-declining", icon: "📉" },
};

const SECTION_TABS = [
    { id: "forecast", label: "📋 Forecast Summary" },
    { id: "comparison", label: "🔄 MoM Comparison" },
    { id: "ranking", label: "🏆 Performance Ranking" },
    { id: "export", label: "📥 Export / Download" },
];

// ─── helpers ─────────────────────────────────────────────────────────────────
function trendLabel(growth) {
    if (growth < -5) return "Declining";
    if (growth > 5) return "Growing";
    return "Stable";
}

// ─── Sub‑section 1: Forecast Summary ─────────────────────────────────────────
function ForecastSummary({ products }) {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [generated, setGenerated] = useState(false);
    const [sortKey, setSortKey] = useState("product");
    const [sortAsc, setSortAsc] = useState(true);

    const generate = async () => {
        setLoading(true);
        setGenerated(false);
        try {
            const results = await Promise.allSettled(
                products.map((p) =>
                    axios.all([
                        axios.get(`${API}/predict/next`, { params: { product: p } }),
                        axios.get(`${API}/predict/rolling`, { params: { product: p, months: 3 } }),
                    ])
                )
            );
            const data = results
                .map((r, i) => {
                    if (r.status !== "fulfilled") return null;
                    const [nextRes, rollingRes] = r.value;
                    const n = nextRes.data;
                    const preds = rollingRes.data.rolling_predictions || [];
                    return {
                        product: products[i],
                        lastSales: n.last_month_sales,
                        m1: preds[0]?.predicted_sales ?? "—",
                        m2: preds[1]?.predicted_sales ?? "—",
                        m3: preds[2]?.predicted_sales ?? "—",
                        m1Label: preds[0]?.month ?? "",
                        m2Label: preds[1]?.month ?? "",
                        m3Label: preds[2]?.month ?? "",
                        growth: n.growth_percent,
                        trend: trendLabel(n.growth_percent),
                    };
                })
                .filter(Boolean);
            setRows(data);
            setGenerated(true);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const sort = (key) => {
        if (sortKey === key) setSortAsc((a) => !a);
        else { setSortKey(key); setSortAsc(true); }
    };

    const sorted = [...rows].sort((a, b) => {
        const av = a[sortKey], bv = b[sortKey];
        if (typeof av === "string") return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        return sortAsc ? av - bv : bv - av;
    });

    const headers = sorted[0] ? [
        { key: "product", label: "Product" },
        { key: "lastSales", label: "Last Actual" },
        { key: "m1", label: sorted[0].m1Label || "Month 1" },
        { key: "m2", label: sorted[0].m2Label || "Month 2" },
        { key: "m3", label: sorted[0].m3Label || "Month 3" },
        { key: "growth", label: "Growth %" },
        { key: "trend", label: "Trend" },
    ] : [];

    return (
        <div className="rpt-section">
            <div className="rpt-section-header">
                <div>
                    <h2>📋 Forecast Summary Report</h2>
                    <p className="rpt-section-desc">All-products side-by-side: last actual + 3-month rolling forecast</p>
                </div>
                <button
                    className="rpt-btn rpt-btn-primary"
                    onClick={generate}
                    disabled={loading || products.length === 0}
                >
                    {loading ? "⏳ Generating…" : "🚀 Generate Report"}
                </button>
            </div>

            {loading && (
                <div className="rpt-loading">
                    Loading forecasts for {products.length} products…
                </div>
            )}

            {generated && !loading && (
                <div className="rpt-table-wrapper">
                    <table className="rpt-table">
                        <thead>
                            <tr>
                                {headers.map((h) => (
                                    <th key={h.key} onClick={() => sort(h.key)} className="rpt-th-sort">
                                        {h.label}
                                        {sortKey === h.key ? (sortAsc ? " ▲" : " ▼") : " ↕"}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {sorted.map((row) => {
                                const tm = TREND_META[row.trend] || TREND_META.Stable;
                                return (
                                    <tr key={row.product}>
                                        <td className="rpt-td-product">{row.product}</td>
                                        <td>{typeof row.lastSales === "number" ? row.lastSales.toLocaleString() : row.lastSales}</td>
                                        <td className="rpt-td-forecast">{typeof row.m1 === "number" ? row.m1.toLocaleString() : row.m1}</td>
                                        <td className="rpt-td-forecast">{typeof row.m2 === "number" ? row.m2.toLocaleString() : row.m2}</td>
                                        <td className="rpt-td-forecast">{typeof row.m3 === "number" ? row.m3.toLocaleString() : row.m3}</td>
                                        <td className={row.growth >= 0 ? "rpt-td-pos" : "rpt-td-neg"}>
                                            {row.growth >= 0 ? "+" : ""}{row.growth}%
                                        </td>
                                        <td>
                                            <span className={`rpt-trend-badge ${tm.cls}`}>
                                                {tm.icon} {row.trend}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

// ─── Sub‑section 2: MoM Comparison ───────────────────────────────────────────
function MoMComparison({ products }) {
    const [productA, setProductA] = useState(products[0] || "");
    const [productB, setProductB] = useState(products[1] || products[0] || "");
    const [historyMonths, setHistoryMonths] = useState(12);
    const [chartData, setChartData] = useState(null);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(false);

    const compare = async () => {
        if (!productA || !productB) return;
        setLoading(true);
        setChartData(null);
        setStats(null);
        try {
            const [resA, resB] = await Promise.all([
                axios.get(`${API}/predict/chart`, { params: { product: productA, history_months: historyMonths, forecast_months: 3 } }),
                axios.get(`${API}/predict/chart`, { params: { product: productB, history_months: historyMonths, forecast_months: 3 } }),
            ]);

            const dataA = resA.data.chart_data || [];
            const dataB = resB.data.chart_data || [];

            // Build unified label set
            const labelsA = dataA.map((d) => d.month);
            const labelsB = dataB.map((d) => d.month);
            const allLabels = [...new Set([...labelsA, ...labelsB])].sort();

            const mapSales = (data) => {
                const m = {};
                data.forEach((d) => { m[d.month] = d.sales; });
                return allLabels.map((l) => m[l] ?? null);
            };

            // Compute stats
            const valuesA = dataA.filter(d => d.type === "Actual").map(d => d.sales);
            const valuesB = dataB.filter(d => d.type === "Actual").map(d => d.sales);
            const avg = (arr) => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
            const peak = (arr) => arr.length ? Math.max(...arr) : 0;
            const low = (arr) => arr.length ? Math.min(...arr) : 0;

            setStats({
                a: { avg: avg(valuesA).toFixed(0), peak: peak(valuesA), low: low(valuesA) },
                b: { avg: avg(valuesB).toFixed(0), peak: peak(valuesB), low: low(valuesB) },
            });

            setChartData({
                labels: allLabels,
                datasets: [
                    {
                        label: productA,
                        data: mapSales(dataA),
                        borderColor: "#667eea",
                        backgroundColor: "rgba(102,126,234,0.08)",
                        tension: 0.4, borderWidth: 2.5, pointRadius: 4,
                        pointBackgroundColor: "#667eea", pointBorderColor: "#fff", pointBorderWidth: 2,
                        fill: false,
                    },
                    {
                        label: productB,
                        data: mapSales(dataB),
                        borderColor: "#f59e0b",
                        backgroundColor: "rgba(245,158,11,0.08)",
                        tension: 0.4, borderWidth: 2.5, pointRadius: 4,
                        pointBackgroundColor: "#f59e0b", pointBorderColor: "#fff", pointBorderWidth: 2,
                        fill: false,
                    },
                ],
            });
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="rpt-section">
            <div className="rpt-section-header">
                <div>
                    <h2>🔄 Month-over-Month Comparison</h2>
                    <p className="rpt-section-desc">Overlay two products on a timeline to spot divergence and alignment</p>
                </div>
            </div>

            <div className="rpt-compare-controls">
                <div className="rpt-control-group">
                    <label>Product A</label>
                    <select value={productA} onChange={(e) => setProductA(e.target.value)}>
                        {products.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                </div>
                <div className="rpt-vs-badge">VS</div>
                <div className="rpt-control-group">
                    <label>Product B</label>
                    <select value={productB} onChange={(e) => setProductB(e.target.value)}>
                        {products.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                </div>
                <div className="rpt-control-group">
                    <label>History (months)</label>
                    <select value={historyMonths} onChange={(e) => setHistoryMonths(Number(e.target.value))}>
                        {[6, 12, 18, 24].map((m) => <option key={m} value={m}>{m} months</option>)}
                    </select>
                </div>
                <button
                    className="rpt-btn rpt-btn-primary"
                    onClick={compare}
                    disabled={loading}
                >
                    {loading ? "⏳ Loading…" : "🔍 Compare"}
                </button>
            </div>

            {loading && <div className="rpt-loading">Fetching chart data…</div>}

            {stats && (
                <div className="rpt-stats-row">
                    {[{ label: productA, s: stats.a, color: "#667eea" }, { label: productB, s: stats.b, color: "#f59e0b" }].map(({ label, s, color }) => (
                        <div key={label} className="rpt-stats-card" style={{ borderTopColor: color }}>
                            <div className="rpt-stats-title" style={{ color }}>{label}</div>
                            <div className="rpt-stats-grid">
                                <div><span className="rpt-stat-key">Avg</span><span className="rpt-stat-val">{Number(s.avg).toLocaleString()}</span></div>
                                <div><span className="rpt-stat-key">Peak</span><span className="rpt-stat-val">{s.peak.toLocaleString()}</span></div>
                                <div><span className="rpt-stat-key">Low</span><span className="rpt-stat-val">{s.low.toLocaleString()}</span></div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {chartData && (
                <div className="rpt-chart-wrapper">
                    <Line
                        data={chartData}
                        options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { position: "top", labels: { usePointStyle: true, padding: 20, font: { size: 12, weight: "600" } } },
                                tooltip: { backgroundColor: "rgba(0,0,0,0.8)", padding: 12, bodyFont: { size: 12 } },
                            },
                            scales: {
                                y: { beginAtZero: false, ticks: { font: { size: 11 } }, grid: { color: "rgba(0,0,0,0.05)" } },
                                x: { ticks: { font: { size: 11 }, maxRotation: 45, minRotation: 45 }, grid: { display: false } },
                            },
                        }}
                    />
                </div>
            )}
        </div>
    );
}

// ─── Sub‑section 3: Performance Ranking ──────────────────────────────────────
const BAR_COLORS = ["#667eea", "#764ba2", "#f59e0b", "#10b981", "#ef4444", "#06b6d4", "#8b5cf6", "#ec4899"];

function PerformanceRanking({ products }) {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [generated, setGenerated] = useState(false);
    const [rankBy, setRankBy] = useState("m1");

    const generate = async () => {
        setLoading(true);
        setGenerated(false);
        try {
            const results = await Promise.allSettled(
                products.map((p) =>
                    axios.all([
                        axios.get(`${API}/predict/next`, { params: { product: p } }),
                        axios.get(`${API}/predict/rolling`, { params: { product: p, months: 3 } }),
                    ])
                )
            );
            const data = results
                .map((r, i) => {
                    if (r.status !== "fulfilled") return null;
                    const [nextRes, rollingRes] = r.value;
                    const n = nextRes.data;
                    const preds = rollingRes.data.rolling_predictions || [];
                    return {
                        product: products[i],
                        lastSales: n.last_month_sales,
                        m1: preds[0]?.predicted_sales ?? 0,
                        m2: preds[1]?.predicted_sales ?? 0,
                        m3: preds[2]?.predicted_sales ?? 0,
                        growth: n.growth_percent,
                        trend: trendLabel(n.growth_percent),
                    };
                })
                .filter(Boolean);
            setRows(data);
            setGenerated(true);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const ranked = [...rows].sort((a, b) => b[rankBy] - a[rankBy]);

    const barData = ranked.map((r, idx) => ({
        name: r.product.length > 14 ? r.product.slice(0, 13) + "…" : r.product,
        value: r[rankBy],
        fill: BAR_COLORS[idx % BAR_COLORS.length],
    }));

    return (
        <div className="rpt-section">
            <div className="rpt-section-header">
                <div>
                    <h2>🏆 Product Performance Ranking</h2>
                    <p className="rpt-section-desc">Rank all products by forecasted sales — spot your top performers instantly</p>
                </div>
                <div className="rpt-ranking-controls">
                    <select value={rankBy} onChange={(e) => setRankBy(e.target.value)} className="rpt-rank-select">
                        <option value="m1">Next Month Forecast</option>
                        <option value="m2">Month +2 Forecast</option>
                        <option value="m3">Month +3 Forecast</option>
                        <option value="lastSales">Last Actual Sales</option>
                        <option value="growth">Growth %</option>
                    </select>
                    <button
                        className="rpt-btn rpt-btn-primary"
                        onClick={generate}
                        disabled={loading}
                    >
                        {loading ? "⏳ Loading…" : "🚀 Run Ranking"}
                    </button>
                </div>
            </div>

            {loading && <div className="rpt-loading">Ranking {products.length} products…</div>}

            {generated && !loading && (
                <>
                    {/* Top 3 podium */}
                    <div className="rpt-podium">
                        {ranked.slice(0, 3).map((r, idx) => (
                            <div key={r.product} className={`rpt-podium-card rpt-podium-${idx + 1}`}>
                                <div className="rpt-podium-medal">
                                    {idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉"}
                                </div>
                                <div className="rpt-podium-name">{r.product}</div>
                                <div className="rpt-podium-value">{Number(r[rankBy]).toLocaleString()}</div>
                                <div className={`rpt-podium-trend ${TREND_META[r.trend]?.cls}`}>
                                    {TREND_META[r.trend]?.icon} {r.trend}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Bar chart */}
                    <div className="rpt-bar-chart-wrapper">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={barData} margin={{ top: 10, right: 30, left: 10, bottom: 60 }} barSize={28}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
                                <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 600, fill: "#5f6368" }} angle={-35} textAnchor="end" interval={0} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: "#888" }} axisLine={false} tickLine={false} width={70} tickFormatter={(v) => v.toLocaleString()} />
                                <RechartTooltip
                                    formatter={(v) => [v.toLocaleString(), "Sales"]}
                                    contentStyle={{ borderRadius: 10, border: "1px solid #e0e0e0", fontSize: 13 }}
                                    cursor={{ fill: "rgba(102,126,234,0.06)" }}
                                />
                                <Bar dataKey="value" name="Sales" radius={[6, 6, 0, 0]}>
                                    {barData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.fill} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Full ranked table */}
                    <div className="rpt-table-wrapper" style={{ marginTop: "2rem" }}>
                        <table className="rpt-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Product</th>
                                    <th>Last Actual</th>
                                    <th>Month +1</th>
                                    <th>Month +2</th>
                                    <th>Month +3</th>
                                    <th>Growth %</th>
                                    <th>Trend</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ranked.map((r, idx) => {
                                    const tm = TREND_META[r.trend] || TREND_META.Stable;
                                    return (
                                        <tr key={r.product} className={idx < 3 ? "rpt-tr-top" : ""}>
                                            <td className="rpt-td-rank">{idx + 1}</td>
                                            <td className="rpt-td-product">{r.product}</td>
                                            <td>{r.lastSales.toLocaleString()}</td>
                                            <td className="rpt-td-forecast">{Number(r.m1).toLocaleString()}</td>
                                            <td className="rpt-td-forecast">{Number(r.m2).toLocaleString()}</td>
                                            <td className="rpt-td-forecast">{Number(r.m3).toLocaleString()}</td>
                                            <td className={r.growth >= 0 ? "rpt-td-pos" : "rpt-td-neg"}>
                                                {r.growth >= 0 ? "+" : ""}{r.growth}%
                                            </td>
                                            <td>
                                                <span className={`rpt-trend-badge ${tm.cls}`}>{tm.icon} {r.trend}</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}

// ─── Sub‑section 4: Export / Download ────────────────────────────────────────
function ExportDownload({ products }) {
    const [selectedProduct, setSelectedProduct] = useState(products[0] || "");
    const [exportType, setExportType] = useState("all");
    const [forecastMonths, setForecastMonths] = useState(3);
    const [historyMonths, setHistoryMonths] = useState(24);
    const [loading, setLoading] = useState(false);
    const [preview, setPreview] = useState(null);

    const fetchData = async () => {
        setLoading(true);
        setPreview(null);
        try {
            if (exportType === "all") {
                // All-products summary CSV
                const results = await Promise.allSettled(
                    products.map((p) =>
                        axios.all([
                            axios.get(`${API}/predict/next`, { params: { product: p } }),
                            axios.get(`${API}/predict/rolling`, { params: { product: p, months: forecastMonths } }),
                        ])
                    )
                );
                const rows = results
                    .map((r, i) => {
                        if (r.status !== "fulfilled") return null;
                        const [nextRes, rollingRes] = r.value;
                        const n = nextRes.data;
                        const preds = rollingRes.data.rolling_predictions || [];
                        const base = { Product: products[i], "Last Actual Sales": n.last_month_sales, "Growth %": n.growth_percent, Trend: trendLabel(n.growth_percent) };
                        preds.forEach((p, idx) => { base[`Forecast ${p.month}`] = p.predicted_sales; });
                        return base;
                    })
                    .filter(Boolean);
                setPreview(rows);
                return rows;
            } else {
                // Single product chart data
                const res = await axios.get(`${API}/predict/chart`, {
                    params: { product: selectedProduct, history_months: historyMonths, forecast_months: forecastMonths },
                });
                const rows = res.data.chart_data.map((d) => ({ Month: d.month, Sales: d.sales, Type: d.type }));
                setPreview(rows);
                return rows;
            }
        } catch (e) {
            console.error(e);
            return null;
        } finally {
            setLoading(false);
        }
    };

    const downloadCSV = async () => {
        const data = preview || (await fetchData());
        if (!data || data.length === 0) return;
        const headers = Object.keys(data[0]);
        const csv = [headers.join(","), ...data.map((r) => headers.map((h) => `"${r[h] ?? ""}"`).join(","))].join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `marketpredict_report_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const downloadPDF = async () => {
        await fetchData();
        window.print();
    };

    const previewCols = preview && preview.length > 0 ? Object.keys(preview[0]) : [];

    return (
        <div className="rpt-section">
            <div className="rpt-section-header">
                <div>
                    <h2>📥 Export / Download</h2>
                    <p className="rpt-section-desc">Download forecast data as CSV or generate a print-ready PDF report</p>
                </div>
            </div>

            <div className="rpt-export-grid">
                {/* Config card */}
                <div className="rpt-export-config">
                    <h3>⚙️ Export Options</h3>

                    <div className="rpt-form-group">
                        <label>Export Type</label>
                        <select value={exportType} onChange={(e) => setExportType(e.target.value)}>
                            <option value="all">All Products Summary</option>
                            <option value="single">Single Product Detail</option>
                        </select>
                    </div>

                    {exportType === "single" && (
                        <div className="rpt-form-group">
                            <label>Product</label>
                            <select value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)}>
                                {products.map((p) => <option key={p} value={p}>{p}</option>)}
                            </select>
                        </div>
                    )}

                    <div className="rpt-form-group">
                        <label>Forecast Months</label>
                        <select value={forecastMonths} onChange={(e) => setForecastMonths(Number(e.target.value))}>
                            {[1, 2, 3, 6].map((m) => <option key={m} value={m}>{m} month{m > 1 ? "s" : ""}</option>)}
                        </select>
                    </div>

                    {exportType === "single" && (
                        <div className="rpt-form-group">
                            <label>History Months</label>
                            <select value={historyMonths} onChange={(e) => setHistoryMonths(Number(e.target.value))}>
                                {[6, 12, 18, 24].map((m) => <option key={m} value={m}>{m} months</option>)}
                            </select>
                        </div>
                    )}

                    <div className="rpt-export-actions">
                        <button className="rpt-btn rpt-btn-outline" onClick={fetchData} disabled={loading}>
                            {loading ? "⏳ Loading…" : "👁️ Preview Data"}
                        </button>
                        <button className="rpt-btn rpt-btn-primary" onClick={downloadCSV} disabled={loading}>
                            ⬇️ Download CSV
                        </button>
                        <button className="rpt-btn rpt-btn-secondary" onClick={downloadPDF} disabled={loading}>
                            🖨️ Print / PDF
                        </button>
                    </div>
                </div>

                {/* Preview panel */}
                <div className="rpt-export-preview">
                    <h3>👁️ Data Preview</h3>
                    {loading && <div className="rpt-loading">Fetching data…</div>}
                    {!loading && !preview && (
                        <div className="rpt-preview-empty">
                            Click <strong>Preview Data</strong> or <strong>Download CSV</strong> to see a sample
                        </div>
                    )}
                    {!loading && preview && (
                        <div className="rpt-table-wrapper" style={{ maxHeight: "380px", overflowY: "auto" }}>
                            <table className="rpt-table">
                                <thead>
                                    <tr>{previewCols.map((c) => <th key={c}>{c}</th>)}</tr>
                                </thead>
                                <tbody>
                                    {preview.slice(0, 15).map((row, i) => (
                                        <tr key={i}>
                                            {previewCols.map((c) => <td key={c}>{row[c]}</td>)}
                                        </tr>
                                    ))}
                                    {preview.length > 15 && (
                                        <tr><td colSpan={previewCols.length} className="rpt-preview-more">…and {preview.length - 15} more rows</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── Main Reports Component ───────────────────────────────────────────────────
function Reports() {
    const { products, productsLoading } = useAppContext();
    const [activeSection, setActiveSection] = useState("forecast");

    if (productsLoading) {
        return <div className="rpt-page-loading">Loading product list…</div>;
    }

    if (!products || products.length === 0) {
        return (
            <div className="rpt-container">
                <h1>📄 Reports</h1>
                <div className="rpt-empty">No products found. Please ensure the model API is running and data is loaded.</div>
            </div>
        );
    }

    return (
        <div className="rpt-container">
            <h1>📄 Reports</h1>
            <p className="rpt-subtitle">
                Deep-dive analytics across all <strong>{products.length}</strong> products — powered by your GRU forecasting model
            </p>

            {/* Section tab bar */}
            <div className="rpt-tabs">
                {SECTION_TABS.map((t) => (
                    <button
                        key={t.id}
                        className={`rpt-tab ${activeSection === t.id ? "rpt-tab-active" : ""}`}
                        onClick={() => setActiveSection(t.id)}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            <div className="rpt-content">
                {activeSection === "forecast" && <ForecastSummary products={products} />}
                {activeSection === "comparison" && <MoMComparison products={products} />}
                {activeSection === "ranking" && <PerformanceRanking products={products} />}
                {activeSection === "export" && <ExportDownload products={products} />}
            </div>
        </div>
    );
}

export default Reports;
