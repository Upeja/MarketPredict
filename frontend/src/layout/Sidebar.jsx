import React from "react";
import { NavLink } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import "./AppLayout.css";
import "./Sidebar.css";

const NAV_ITEMS = [
    { path: "/dashboard", label: "Dashboard", icon: "◎" },
    { path: "/upload", label: "CSV Upload", icon: "↑" },
    { path: "/manual", label: "Manual Predict", icon: "✦" },
    { path: "/inventory", label: "Inventory", icon: "▣" },
    { path: "/reports", label: "Reports", icon: "≡" },
];

function Sidebar({ mobileOpen, onClose }) {
    const { currentUser } = useAppContext();

    return (
        <>
            {/* Mobile overlay */}
            <div
                className={`sidebar-overlay ${mobileOpen ? "visible" : ""}`}
                onClick={onClose}
            />

            <aside className={`app-sidebar ${mobileOpen ? "open" : ""}`}>
                {/* ── Brand ── */}
                <div className="sidebar-brand">
                    <img
                        src="/ll-logo.jpg"
                        alt="Lanka Leather Leader"
                        className="sidebar-logo-img"
                    />
                    <div className="sidebar-brand-text">
                        <span className="sidebar-brand-name">Lanka Leather</span>
                        <span className="sidebar-brand-sub">Sales Intelligence</span>
                    </div>
                </div>

                {/* ── Nav label ── */}
                <p className="sidebar-section-label" style={{ marginTop: "1.2rem" }}>Navigation</p>

                {/* ── Nav items ── */}
                <nav className="sidebar-nav">
                    {NAV_ITEMS.map(({ path, label, icon }) => (
                        <NavLink
                            key={path}
                            to={path}
                            onClick={onClose}
                            className={({ isActive }) =>
                                `sidebar-nav-item ${isActive ? "active" : ""}`
                            }
                        >
                            <span className="sidebar-nav-icon">{icon}</span>
                            <span className="sidebar-nav-label">{label}</span>
                        </NavLink>
                    ))}
                </nav>

                {/* ── Admin section (admin role only) ── */}
                {currentUser?.role === "admin" && (
                    <>
                        <div className="sidebar-divider" style={{ margin: "0.8rem 1rem" }} />
                        <p className="sidebar-section-label">Administration</p>
                        <nav className="sidebar-nav">
                            <NavLink
                                to="/admin"
                                onClick={onClose}
                                className={({ isActive }) =>
                                    `sidebar-nav-item admin-nav-item ${isActive ? "active" : ""}`
                                }
                            >
                                <span className="sidebar-nav-icon">⚙</span>
                                <span className="sidebar-nav-label">Admin Panel</span>
                            </NavLink>
                        </nav>
                    </>
                )}

                {/* ── Footer ── */}
                <div className="sidebar-footer">
                    <div className="sidebar-footer-badge">
                        <span>⚡</span>
                        <span>Powered by GRU Neural Networks</span>
                    </div>
                    <p className="sidebar-version">v1.0.0 · Lanka Leather Leader © 2026</p>
                </div>
            </aside>
        </>
    );
}

export default Sidebar;
