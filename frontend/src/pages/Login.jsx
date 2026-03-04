import React, { useState } from "react";
import { useAppContext } from "../context/AppContext";
import { useToast } from "../context/ToastContext";
import axios from "axios";
import "./Login.css";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { login } = useAppContext();
  const { showToast } = useToast();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post("http://127.0.0.1:5000/api/login", { username, password });
      login(res.data.token, res.data.user);
      showToast(`Welcome back, ${res.data.user.username}!`, "success");
      window.location.href = "/dashboard";
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid username or password.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* Background decorative blobs */}
      <div className="login-blob login-blob-1" />
      <div className="login-blob login-blob-2" />

      <div className="login-card">
        {/* Brand header */}
        <div className="login-brand">
          <img
            src="/ll-logo.jpg"
            alt="Lanka Leather Leader"
            className="login-brand-logo"
          />
          <h1 className="login-brand-name">Lanka Leather</h1>
          <p className="login-brand-tagline">Leader</p>
          <p className="login-brand-sub">Sales Intelligence Platform</p>
        </div>

        <div className="login-divider" />

        <h2 className="login-title">Sign In</h2>
        <p className="login-subtitle">Access your forecasting dashboard</p>

        {error && (
          <div className="login-error">
            <span>⚠</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="login-form">
          <div className="login-field">
            <label className="login-label">Username</label>
            <div className="login-input-wrap">
              <span className="login-input-icon">👤</span>
              <input
                className="login-input"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                disabled={loading}
              />
            </div>
          </div>

          <div className="login-field">
            <label className="login-label">Password</label>
            <div className="login-input-wrap">
              <span className="login-input-icon">🔒</span>
              <input
                className="login-input"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={loading}
              />
            </div>
          </div>

          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? (
              <>
                <span className="login-spinner" />
                Signing in…
              </>
            ) : (
              "Sign In →"
            )}
          </button>
        </form>

        <p className="login-footer">
          Lanka Leather Leader · Internal Portal · 2026
        </p>
      </div>
    </div>
  );
}

export default Login;
