import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useToast } from "../../context/ToastContext";

const API = "http://127.0.0.1:5000";

function getAuthHeaders() {
    const token = localStorage.getItem("token");
    return { Authorization: `Bearer ${token}` };
}

function UserManagement() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({ username: "", password: "", role: "staff" });
    const [submitting, setSubmitting] = useState(false);
    const { showToast } = useToast();

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/api/admin/users`, { headers: getAuthHeaders() });
            setUsers(res.data);
        } catch {
            showToast("Failed to load users.", "error");
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => { fetchUsers(); }, [fetchUsers]);

    const handleCreate = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await axios.post(`${API}/api/admin/users`, form, { headers: getAuthHeaders() });
            showToast(`User "${form.username}" created successfully.`, "success");
            setForm({ username: "", password: "", role: "staff" });
            setShowForm(false);
            fetchUsers();
        } catch (err) {
            showToast(err.response?.data?.error || "Failed to create user.", "error");
        } finally {
            setSubmitting(false);
        }
    };

    const toggleActive = async (user) => {
        try {
            await axios.put(`${API}/api/admin/users/${user.id}`, { is_active: user.is_active ? 0 : 1 }, { headers: getAuthHeaders() });
            showToast(`User "${user.username}" ${user.is_active ? "deactivated" : "activated"}.`, "success");
            fetchUsers();
        } catch (err) {
            showToast(err.response?.data?.error || "Failed to update user.", "error");
        }
    };

    return (
        <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
                <h3 style={{ margin: 0, fontSize: "1rem", color: "#2d3436" }}>User Accounts ({users.length})</h3>
                <button onClick={() => setShowForm((v) => !v)} style={btnStyle("#667eea")}>
                    {showForm ? "✕ Cancel" : "+ Add User"}
                </button>
            </div>

            {showForm && (
                <form onSubmit={handleCreate} style={formStyle}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr auto", gap: "0.75rem", alignItems: "flex-end" }}>
                        <div>
                            <label style={labelStyle}>Username</label>
                            <input style={inputStyle} placeholder="e.g. john_staff" value={form.username}
                                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} required />
                        </div>
                        <div>
                            <label style={labelStyle}>Password</label>
                            <input style={inputStyle} type="password" placeholder="Min 6 characters" value={form.password}
                                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} required minLength={6} />
                        </div>
                        <div>
                            <label style={labelStyle}>Role</label>
                            <select style={inputStyle} value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
                                <option value="staff">Staff</option>
                                <option value="admin">Admin</option>
                            </select>
                        </div>
                        <button type="submit" disabled={submitting} style={btnStyle("#22c55e")}>
                            {submitting ? "Creating…" : "Create"}
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <p style={{ color: "#999", textAlign: "center", padding: "2rem" }}>Loading users…</p>
            ) : (
                <div style={{ overflowX: "auto" }}>
                    <table style={tableStyle}>
                        <thead>
                            <tr style={{ background: "#f8f9fa" }}>
                                {["ID", "Username", "Role", "Status", "Created", "Actions"].map((h) => (
                                    <th key={h} style={thStyle}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u) => (
                                <tr key={u.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                                    <td style={tdStyle}>#{u.id}</td>
                                    <td style={{ ...tdStyle, fontWeight: 700 }}>{u.username}</td>
                                    <td style={tdStyle}>
                                        <span style={roleBadge(u.role)}>{u.role === "admin" ? "👑 Admin" : "🧑 Staff"}</span>
                                    </td>
                                    <td style={tdStyle}>
                                        <span style={{ ...statusBadge, background: u.is_active ? "#dcfce7" : "#fee2e2", color: u.is_active ? "#166534" : "#991b1b" }}>
                                            {u.is_active ? "● Active" : "○ Inactive"}
                                        </span>
                                    </td>
                                    <td style={{ ...tdStyle, color: "#888", fontSize: "0.82rem" }}>
                                        {new Date(u.created_at).toLocaleDateString()}
                                    </td>
                                    <td style={tdStyle}>
                                        <button onClick={() => toggleActive(u)} style={btnSmall(u.is_active ? "#ef4444" : "#22c55e")}>
                                            {u.is_active ? "Deactivate" : "Activate"}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

/* ── Shared inline styles ── */
const btnStyle = (color) => ({
    padding: "0.5rem 1.1rem", background: color, color: "#fff", border: "none",
    borderRadius: "8px", fontSize: "0.875rem", fontWeight: 600, cursor: "pointer",
});
const btnSmall = (color) => ({
    padding: "0.3rem 0.7rem", background: "transparent", color, border: `1.5px solid ${color}`,
    borderRadius: "6px", fontSize: "0.75rem", fontWeight: 700, cursor: "pointer",
});
const formStyle = { background: "#f8f9fa", borderRadius: "10px", padding: "1rem", marginBottom: "1.25rem" };
const labelStyle = { display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#5f6368", marginBottom: "0.3rem", textTransform: "uppercase" };
const inputStyle = { width: "100%", padding: "0.55rem 0.75rem", border: "1.5px solid #e0e0e0", borderRadius: "8px", fontSize: "0.9rem", boxSizing: "border-box" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" };
const thStyle = { padding: "0.65rem 1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: 700, color: "#5f6368", textTransform: "uppercase", letterSpacing: "0.5px", whiteSpace: "nowrap" };
const tdStyle = { padding: "0.75rem 1rem" };
const roleBadge = (role) => ({
    padding: "0.2rem 0.6rem", borderRadius: "20px", fontSize: "0.78rem", fontWeight: 700,
    background: role === "admin" ? "rgba(118,75,162,0.1)" : "rgba(102,126,234,0.1)",
    color: role === "admin" ? "#764ba2" : "#667eea",
});
const statusBadge = { padding: "0.2rem 0.6rem", borderRadius: "20px", fontSize: "0.78rem", fontWeight: 700 };

export default UserManagement;
