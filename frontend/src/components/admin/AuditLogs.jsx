import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useToast } from "../../context/ToastContext";

const API = "http://127.0.0.1:5000";
const getAuthHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

function AuditLogs() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState("");
    const { showToast } = useToast();

    const fetchLogs = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/api/admin/logs?limit=200`, { headers: getAuthHeaders() });
            setLogs(res.data);
        } catch {
            showToast("Failed to load audit logs.", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => { fetchLogs(); }, [fetchLogs]);

    const ACTION_COLORS = {
        LOGIN: { bg: "rgba(201,169,110,0.10)", color: "#A07840" },
        SAVE_FORECAST: { bg: "#f0fdf4", color: "#166534" },
        CREATE_USER: { bg: "rgba(201,169,110,0.14)", color: "#8C6430" },
        UPDATE_USER: { bg: "rgba(201,169,110,0.08)", color: "#C9A96E" },
        UPLOAD_DATASET: { bg: "#f0f9ff", color: "#0369a1" },
    };

    const filtered = filter
        ? logs.filter((l) => l.action.includes(filter.toUpperCase()) || l.username.includes(filter))
        : logs;

    return (
        <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h3 style={{ margin: 0, fontSize: "1rem", color: "#2d3436" }}>Audit Log ({filtered.length} entries)</h3>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    <input
                        placeholder="Filter by user or action…"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        style={{ padding: "0.45rem 0.8rem", border: "1.5px solid rgba(201,169,110,0.25)", borderRadius: "8px", fontSize: "0.875rem", width: "220px", fontFamily: "'Inter', sans-serif" }}
                    />
                    <button onClick={fetchLogs} style={{ padding: "0.45rem 0.9rem", background: "#A07840", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "0.875rem", fontWeight: 600, fontFamily: "'Inter', sans-serif" }}>
                        ↻ Refresh
                    </button>
                </div>
            </div>

            {loading ? (
                <p style={{ color: "#999", textAlign: "center", padding: "2rem" }}>Loading logs…</p>
            ) : filtered.length === 0 ? (
                <p style={{ color: "#bbb", textAlign: "center", padding: "2rem" }}>No audit log entries found.</p>
            ) : (
                <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
                        <thead>
                            <tr style={{ background: "rgba(201,169,110,0.06)" }}>
                                {["Time", "User", "Action", "Entity", "IP Address"].map((h) => (
                                    <th key={h} style={{ padding: "0.65rem 1rem", textAlign: "left", fontSize: "0.72rem", fontWeight: 700, color: "#5f6368", textTransform: "uppercase", letterSpacing: "0.5px", whiteSpace: "nowrap" }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((log) => {
                                const c = ACTION_COLORS[log.action] || { bg: "#f3f4f6", color: "#374151" };
                                return (
                                    <tr key={log.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                                        <td style={{ padding: "0.7rem 1rem", color: "#888", fontSize: "0.8rem", whiteSpace: "nowrap" }}>
                                            {new Date(log.created_at).toLocaleString()}
                                        </td>
                                        <td style={{ padding: "0.7rem 1rem", fontWeight: 600 }}>{log.username}</td>
                                        <td style={{ padding: "0.7rem 1rem" }}>
                                            <span style={{ padding: "0.2rem 0.6rem", borderRadius: "20px", fontSize: "0.75rem", fontWeight: 700, background: c.bg, color: c.color }}>
                                                {log.action}
                                            </span>
                                        </td>
                                        <td style={{ padding: "0.7rem 1rem", color: "#636e72", maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {log.entity || "—"}
                                        </td>
                                        <td style={{ padding: "0.7rem 1rem", color: "#b2bec3", fontSize: "0.8rem" }}>
                                            {log.ip_address || "—"}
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

export default AuditLogs;
