import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppProvider, useAppContext } from "./context/AppContext";
import { ToastProvider } from "./context/ToastContext";
import AppLayout from "./layout/AppLayout";

// Pages
import DashboardPage from "./pages/DashboardPage";
import CSVUploadPage from "./pages/CSVUploadPage";
import ManualPredictPage from "./pages/ManualPredictPage";
import InventoryPage from "./pages/InventoryPage";
import Login from "./pages/Login";
import ReportsPage from "./pages/ReportsPage";
import AdminPage from "./pages/AdminPage";

/* ------------------------------------------------------------------ *
 * PrivateRoute — redirects to /login if not authenticated             *
 * AdminRoute  — also checks role === 'admin'                          *
 * ------------------------------------------------------------------ */
function PrivateRoute({ children }) {
  const { currentUser } = useAppContext();
  if (!currentUser) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { currentUser } = useAppContext();
  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role !== "admin") return <Navigate to="/dashboard" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />

      {/* Protected — all share AppLayout */}
      <Route
        element={
          <PrivateRoute>
            <AppLayout />
          </PrivateRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/upload" element={<CSVUploadPage />} />
        <Route path="/manual" element={<ManualPredictPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/reports" element={<ReportsPage />} />

        {/* Admin only */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />

        {/* Legacy redirect */}
        <Route path="/forecast-history" element={<Navigate to="/dashboard" replace />} />
        {/* 404 fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <AppProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </AppProvider>
  );
}

export default App;
