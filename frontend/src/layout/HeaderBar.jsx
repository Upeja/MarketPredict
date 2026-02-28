import React from "react";
import { useLocation } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import "./HeaderBar.css";

// Maps route path → human-readable page title
const PAGE_TITLES = {
    "/dashboard": "Dashboard",
    "/upload": "CSV Upload",
    "/manual": "Manual Predict",
    "/inventory": "Inventory",
    "/analytics": "Model Analytics",
    "/reports": "Reports",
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

                {/* Divider */}
                <div className="header-divider" />

                {/* Last Updated */}
                <div className="header-meta-item">
                    <span className="header-meta-label">Last Updated</span>
                    <span className="header-meta-value">
                        {lastUpdated ?? "Not Available"}
                    </span>
                </div>

                {/* Divider */}
                <div className="header-divider" />

                {/* Data Source badge */}
                <div className="header-meta-item">
                    <span className="header-meta-label">Data Source</span>
                    <span className={`header-ds-badge ${dsMeta.cls}`}>
                        {dsMeta.icon} {dataSource}
                    </span>
                </div>
            </div>
        </header>
    );
}

export default HeaderBar;
