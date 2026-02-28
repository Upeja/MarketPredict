import React from "react";
import { useLocation } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import "./HeaderBar.css";

const PAGE_TITLES = {
    "/dashboard": "Dashboard",
    "/upload": "CSV Upload",
    "/manual": "Manual Predict",
    "/inventory": "Inventory",
    "/reports": "Reports",
    "/admin": "Admin Panel",
};

const DATA_SOURCE_META = {
    "CSV Upload": { cls: "ds-csv", icon: "📁" },
    "Manual": { cls: "ds-manual", icon: "🔮" },
    "POS Export": { cls: "ds-pos", icon: "🏪" },
};

function HeaderBar() {
    const location = useLocation();
    const {
        products,
        productsLoading,
        selectedProduct,
        setSelectedProduct,
        lastUpdated,
        dataSource,
        currentUser,
        logout,
    } = useAppContext();

    const pageTitle = PAGE_TITLES[location.pathname] ?? "MarketPredict";
    const dsMeta = DATA_SOURCE_META[dataSource] ?? DATA_SOURCE_META["POS Export"];

    return (
        <header className="header-bar">
            {/* ── Left: page title ── */}
            <div className="header-left">
                <h2 className="header-page-title">{pageTitle}</h2>
            </div>

            {/* ── Right: controls ── */}
            <div className="header-right">
                {/* Global product selector */}
                <div className="header-control">
                    <label className="header-control-label">Product</label>
                    {productsLoading ? (
                        <span className="header-loading">Loading…</span>
                    ) : products.length === 0 ? (
                        <span className="header-loading">No products</span>
                    ) : (
                        <select
                            className="header-product-select"
                            value={selectedProduct}
                            onChange={(e) => setSelectedProduct(e.target.value)}
                        >
                            {products.map((p) => (
                                <option key={p} value={p}>{p}</option>
                            ))}
                        </select>
                    )}
                </div>

                <div className="header-divider" />

                {/* Last Updated */}
                <div className="header-meta-item">
                    <span className="header-meta-label">Last Updated</span>
                    <span className="header-meta-value">{lastUpdated ?? "N/A"}</span>
                </div>

                <div className="header-divider" />

                {/* Data Source badge */}
                <div className="header-meta-item">
                    <span className="header-meta-label">Data Source</span>
                    <span className={`header-ds-badge ${dsMeta.cls}`}>
                        {dsMeta.icon} {dataSource}
                    </span>
                </div>

                <div className="header-divider" />

                {/* User info + logout */}
                {currentUser && (
                    <div className="header-user">
                        <div className="header-user-avatar">
                            {currentUser.username.charAt(0).toUpperCase()}
                        </div>
                        <div className="header-user-info">
                            <span className="header-user-name">{currentUser.username}</span>
                            <span className={`header-user-role ${currentUser.role}`}>
                                {currentUser.role === "admin" ? "👑 Admin" : "🧑 Staff"}
                            </span>
                        </div>
                        <button className="header-logout-btn" onClick={logout} title="Sign out">
                            ⬡ Logout
                        </button>
                    </div>
                )}
            </div>
        </header>
    );
}

export default HeaderBar;
