import React, { useState } from "react";
import Dashboard from "../components/Dashboard";
import CSVUpload from "../components/CSVUpload";
import ManualPredictor from "../components/ManualPredictor";
import InventoryRecommendations from "../components/InventoryRecommendations";
import Reports from "../components/Reports";
import "../styles/MainPage.css";

function MainPage() {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <div className="main-page">
      <nav className="navbar">
        <div className="navbar-container">
          <div className="navbar-brand">
            <h1>📊 MarketPredict</h1>
            <p>Sales Forecasting Platform</p>
          </div>
          <div className="navbar-tabs">
            <button
              className={`tab ${activeTab === "dashboard" ? "active" : ""}`}
              onClick={() => setActiveTab("dashboard")}
            >
              Dashboard
            </button>
            <button
              className={`tab ${activeTab === "csv" ? "active" : ""}`}
              onClick={() => setActiveTab("csv")}
            >
              CSV Upload
            </button>
            <button
              className={`tab ${activeTab === "manual" ? "active" : ""}`}
              onClick={() => setActiveTab("manual")}
            >
              Manual Predict
            </button>
            <button
              className={`tab ${activeTab === "inventory" ? "active" : ""}`}
              onClick={() => setActiveTab("inventory")}
            >
              📦 Inventory
            </button>
            <button
              className={`tab ${activeTab === "reports" ? "active" : ""}`}
              onClick={() => setActiveTab("reports")}
            >
              📄 Reports
            </button>
          </div>
        </div>
      </nav>

      <main className="main-content">
        {activeTab === "dashboard" && <Dashboard />}
        {activeTab === "csv" && <CSVUpload />}
        {activeTab === "manual" && <ManualPredictor />}
        {activeTab === "inventory" && <InventoryRecommendations />}
        {activeTab === "reports" && <Reports />}
      </main>

      <footer className="footer">
        <p>&copy; 2026 MarketPredict. Powered by GRU Neural Networks.</p>
      </footer>
    </div>
  );
}

export default MainPage;
