import React from "react";
import { Outlet } from "react-router-dom";
import { useState } from "react";
import Sidebar from "./Sidebar";
import HeaderBar from "./HeaderBar";
import "./AppLayout.css";
import "./Sidebar.css";
import "./HeaderBar.css";

function AppLayout() {
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <div className="app-shell">
            {/* ── Hamburger (mobile only) ── */}
            <button
                className="sidebar-toggle"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="Toggle sidebar"
            >
                {mobileOpen ? "✕" : "☰"}
            </button>

            {/* ── Left sidebar ── */}
            <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

            {/* ── Main area ── */}
            <div className="app-main">
                <div className="app-header">
                    <HeaderBar />
                </div>

                <div className="app-content">
                    {/* Each route renders here */}
                    <Outlet />
                </div>
            </div>
        </div>
    );
}

export default AppLayout;
