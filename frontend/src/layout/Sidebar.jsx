import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import "./AppLayout.css";

const NAV_ITEMS = [
    { path: "/dashboard", label: "Dashboard", icon: "📊" },
    { path: "/upload", label: "CSV Upload", icon: "📁" },
    { path: "/manual", label: "Manual Predict", icon: "🔮" },
    { path: "/inventory", label: "Inventory", icon: "📦" },
    { path: "/reports", label: "Reports", icon: "📋" },
];

function Sidebar({ mobileOpen, onClose }) {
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
                    <div className="sidebar-logo">📈</div>
                    <div className="sidebar-brand-text">
                        <span className="sidebar-brand-name">MarketPredict</span>
                        <span className="sidebar-brand-sub">Sales Forecasting</span>
                    </div>
                </div>

                <div className="sidebar-divider" />

                {/* ── Nav label ── */}
                <p className="sidebar-section-label">NAVIGATION</p>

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

                {/* ── Footer ── */}
                <div className="sidebar-footer">
                    <div className="sidebar-footer-badge">
                        <span>⚡</span>
                        <span>Powered by GRU Neural Networks</span>
                    </div>
                    <p className="sidebar-version">v1.0.0 · 2026</p>
                </div>
            </aside>
        </>
    );
}

export default Sidebar;
