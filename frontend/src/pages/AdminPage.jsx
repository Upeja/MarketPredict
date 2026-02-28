import React, { useState } from "react";
import { useAppContext } from "../context/AppContext";
import { Navigate } from "react-router-dom";
import UserManagement from "../components/admin/UserManagement";
import AuditLogs from "../components/admin/AuditLogs";
import ModelRunLogs from "../components/admin/ModelRunLogs";
import "./AdminPage.css";

function AdminPage() {
    const { currentUser } = useAppContext();
    const [activeTab, setActiveTab] = useState("users");

    // Extra safety guard (App.js AdminRoute handles primary guarding)
    if (!currentUser || currentUser.role !== "admin") {
        return <Navigate to="/dashboard" replace />;
    }

    const TABS = [
        { key: "users", label: "👥 Users", component: <UserManagement /> },
        { key: "audit", label: "📋 Audit Logs", component: <AuditLogs /> },
        { key: "models", label: "📊 Model Logs", component: <ModelRunLogs /> },
    ];

    const active = TABS.find((t) => t.key === activeTab);

    return (
        <div className="admin-page">
            {/* Header */}
            <div className="admin-header">
                <div className="admin-header-inner">
                    <div>
                        <h1 className="admin-title">⚙️ Admin Panel</h1>
                        <p className="admin-subtitle">System management and monitoring tools</p>
                    </div>
                    <div className="admin-badge">
                        <span>👑</span>
                        <span>Signed in as <strong>{currentUser.username}</strong></span>
                    </div>
                </div>

                {/* Tab bar */}
                <div className="admin-tabs">
                    {TABS.map((t) => (
                        <button
                            key={t.key}
                            className={`admin-tab ${activeTab === t.key ? "active" : ""}`}
                            onClick={() => setActiveTab(t.key)}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Content */}
            <div className="admin-content">
                <div className="admin-panel">
                    {active?.component}
                </div>
            </div>
        </div>
    );
}

export default AdminPage;
