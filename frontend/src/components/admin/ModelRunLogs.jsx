import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useToast } from "../../context/ToastContext";

const API = "http://127.0.0.1:5000";
const getAuthHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const STATUS_META = {
    success: { bg: "#dcfce7", color: "#166534", label: "✅ Success" },
    failed: { bg: "#fee2e2", color: "#991b1b", label: "❌ Failed" },
    running: { bg: "#fef3c7", color: "#92400e", label: "⏳ Running" },
};

function ModelRunLogs() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const { showToast } = useToast();

    const fetchLogs = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/api/admin/model-logs`, { headers: getAuthHeaders() });
            setLogs(res.data);
        } catch {
            showToast("Failed to load model logs.", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => { fetchLogs(); }, [fetchLogs]);

    const avg = (field) => {
        const vals = logs.filter((l) => l[field] !== null).map((l) => Number(l[field]));
        return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(4) : "—";
    };

    return (
        <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h3 style={{ margin: 0, fontSize: "1rem", color: "#2d3436" }}>Model Run History ({logs.length} runs)</h3>
                <button onClick={fetchLogs} style={{ padding: "0.45rem 0.9rem", background: "#A07840", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "0.875rem", fontWeight: 600, fontFamily: "'Inter', sans-serif" }}>
                    ↻ Refresh
                </button>
            </div>

            {/* Summary metrics */}
            {logs.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "0.75rem", marginBottom: "1.25rem" }}>
                    {[
                        { label: "Avg MSE", value: avg("mse") },
                        { label: "Avg MAE", value: avg("mae") },
                        { label: "Avg MAPE (%)", value: avg("mape") },
                    ].map((m) => (
                        <div key={m.label} style={{ background: "rgba(201,169,110,0.07)", borderRadius: "10px", padding: "0.75rem 1rem", textAlign: "center", border: "1px solid rgba(201,169,110,0.15)" }}>
                            <div style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: "#9B9B9B", letterSpacing: "1px" }}>{m.label}</div>
                            <div style={{ fontSize: "1.3rem", fontWeight: 800, background: "linear-gradient(135deg,#C9A96E,#A07840)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginTop: "0.15rem", fontFamily: "'Outfit',sans-serif" }}>{m.value}</div>
                        </div>
                    ))}
                </div>
            )}

            {loading ? (
                <p style={{ color: "#999", textAlign: "center", padding: "2rem" }}>Loading model logs…</p>
            ) : logs.length === 0 ? (
                <p style={{ color: "#bbb", textAlign: "center", padding: "2rem" }}>No model runs recorded yet.</p>
            ) : (
                <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
                        <thead>
                            <tr style={{ background: "rgba(201,169,110,0.06)" }}>
                                {["Time", "Triggered By", "Product", "Horizon", "MSE", "MAE", "MAPE %", "Status"].map((h) => (
                                    <th key={h} style={{ padding: "0.65rem 1rem", textAlign: "left", fontSize: "0.72rem", fontWeight: 700, color: "#5f6368", textTransform: "uppercase", letterSpacing: "0.5px", whiteSpace: "nowrap" }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {logs.map((log) => {
                                const s = STATUS_META[log.status] || STATUS_META.running;
                                return (
                                    <tr key={log.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                                        <td style={{ padding: "0.7rem 1rem", color: "#888", fontSize: "0.8rem", whiteSpace: "nowrap" }}>
                                            {new Date(log.ran_at).toLocaleString()}
                                        </td>
                                        <td style={{ padding: "0.7rem 1rem", fontWeight: 600 }}>{log.triggered_by || "—"}</td>
                                        <td style={{ padding: "0.7rem 1rem" }}>{log.product || "All"}</td>
                                        <td style={{ padding: "0.7rem 1rem", color: "#636e72" }}>{log.forecast_horizon ? `${log.forecast_horizon}d` : "—"}</td>
                                        <td style={{ padding: "0.7rem 1rem", fontFamily: "monospace" }}>{log.mse !== null ? Number(log.mse).toFixed(4) : "—"}</td>
                                        <td style={{ padding: "0.7rem 1rem", fontFamily: "monospace" }}>{log.mae !== null ? Number(log.mae).toFixed(4) : "—"}</td>
                                        <td style={{ padding: "0.7rem 1rem", fontFamily: "monospace" }}>{log.mape !== null ? `${Number(log.mape).toFixed(2)}%` : "—"}</td>
                                        <td style={{ padding: "0.7rem 1rem" }}>
                                            <span style={{ padding: "0.2rem 0.6rem", borderRadius: "20px", fontSize: "0.75rem", fontWeight: 700, background: s.bg, color: s.color }}>
                                                {s.label}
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

export default ModelRunLogs;
