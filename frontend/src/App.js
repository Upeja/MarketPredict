import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppProvider } from "./context/AppContext";
import AppLayout from "./layout/AppLayout";

// Pages
import DashboardPage from "./pages/DashboardPage";
import CSVUploadPage from "./pages/CSVUploadPage";
import ManualPredictPage from "./pages/ManualPredictPage";
import InventoryPage from "./pages/InventoryPage";
import Login from "./pages/Login";
import ReportsPage from "./pages/ReportsPage";



function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          {/* Public route — no layout */}
          <Route path="/login" element={<Login />} />

          {/* All platform pages share AppLayout */}
          <Route element={<AppLayout />}>
            {/* Index: redirect / to /dashboard */}
            <Route index element={<Navigate to="/dashboard" replace />} />

            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/upload" element={<CSVUploadPage />} />
            <Route path="/manual" element={<ManualPredictPage />} />
            <Route path="/inventory" element={<InventoryPage />} />

            {/* Reports */}
            <Route path="/reports" element={<ReportsPage />} />

            {/* Legacy redirect: old /dashboard route kept for backwards compat */}
            <Route path="/forecast-history" element={<Navigate to="/dashboard" replace />} />

            {/* 404 fallback */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
