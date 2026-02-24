import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import MainPage from "./pages/MainPage";
import PredictionPage from "./pages/PredictionPage";
import ForecastHistory from "./pages/ForecastHistory";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<PredictionPage />} />
        <Route path="/forecast-history" element={<ForecastHistory />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
