require("dotenv").config();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const express = require("express");
const axios = require("axios");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

const JWT_SECRET = process.env.JWT_SECRET || "marketpredict_secret_key_2026";

/* ============================================================
   MYSQL POOL
   ============================================================ */
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "upeja",
  database: process.env.DB_NAME || "marketpredict_db",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/* ============================================================
   MIDDLEWARE — JWT AUTH
   ============================================================ */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) return res.status(401).json({ message: "Access denied. No token provided." });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: "Invalid or expired token." });
    req.user = user;
    next();
  });
};

/* ============================================================
   MIDDLEWARE — ADMIN ONLY
   ============================================================ */
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Access denied. Admin role required." });
  }
  next();
};

/* ============================================================
   HELPER — WRITE AUDIT LOG
   ============================================================ */
async function writeAuditLog({ userId, username, action, entity = null, details = null, ip = null }) {
  try {
    await pool.execute(
      `INSERT INTO audit_logs (user_id, username, action, entity, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId || null, username || "system", action, entity, details ? JSON.stringify(details) : null, ip]
    );
  } catch (err) {
    console.error("Audit log write failed:", err.message);
  }
}

/* ============================================================
   EXPRESS APP
   ============================================================ */
const app = express();
app.use(cors());
app.use(express.json());

/* ============================================================
   ROUTE — LOGIN
   ============================================================ */
app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: "Username and password are required." });
    }

    const [rows] = await pool.query("SELECT * FROM users WHERE username = ?", [username]);

    if (rows.length === 0) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const user = rows[0];

    if (!user.is_active) {
      return res.status(403).json({ message: "Account is deactivated. Contact an administrator." });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: "1d" }
    );

    // Write audit log
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
    await writeAuditLog({ userId: user.id, username: user.username, action: "LOGIN", ip });

    res.json({
      message: "Login successful",
      token,
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

/* ============================================================
   ROUTE — CHECK TOKEN (used by frontend auth guard)
   ============================================================ */
app.get("/api/me", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, username, role, is_active FROM users WHERE id = ?",
      [req.user.id]
    );
    if (rows.length === 0 || !rows[0].is_active) {
      return res.status(403).json({ message: "Account not found or deactivated." });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

/* ============================================================
   ROUTE — GET ALL UNIQUE PRODUCTS FROM CSV
   ============================================================ */
app.get("/api/products", async (req, res) => {
  try {
    const csvPath = path.join(__dirname, "..", "model", "dataset", "cleaned_sales_long.csv");
    const csv = fs.readFileSync(csvPath, "utf8");
    const lines = csv.split(/\r?\n/);
    const headers = lines[0].split(",");
    const productIndex = headers.indexOf("product");

    const products = new Set();
    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].trim();
      if (!row) continue;
      const cols = row.split(",");
      if (cols[productIndex]) products.add(cols[productIndex]);
    }
    res.json(Array.from(products).sort());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load products." });
  }
});

/* ============================================================
   ROUTE — GET SALES HISTORY
   ============================================================ */
app.get("/api/history", async (req, res) => {
  try {
    const { product } = req.query;
    if (!product) return res.status(400).json({ error: "Product required." });

    const csvPath = path.join(__dirname, "..", "model", "dataset", "cleaned_sales_long.csv");
    const csv = fs.readFileSync(csvPath, "utf8");
    const lines = csv.split(/\r?\n/);
    const headers = lines[0].split(",");

    const productIndex = headers.indexOf("product");
    const monthIndex = headers.indexOf("month");
    const valueIndex = headers.indexOf("value");

    const history = [];
    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].trim();
      if (!row) continue;
      const cols = row.split(",");
      if (cols[productIndex] === product) {
        history.push({ month: cols[monthIndex], value: Number(cols[valueIndex]) });
      }
    }

    res.json({ product, history: history.sort((a, b) => new Date(a.month) - new Date(b.month)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load history." });
  }
});

/* ============================================================
   ROUTE — GET PREDICTION FROM FASTAPI
   ============================================================ */
app.get("/api/predict/next", async (req, res) => {
  try {
    const { product } = req.query;
    if (!product) return res.status(400).json({ error: "Product required." });

    const fastApiUrl = `http://127.0.0.1:8000/predict/next/${encodeURIComponent(product)}`;
    const response = await axios.get(fastApiUrl);

    res.json({
      product: response.data.product,
      prediction: response.data.next_month_prediction,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Prediction failed." });
  }
});

/* ============================================================
   ROUTE — SAVE PREDICTION
   ============================================================ */
app.post("/api/save-prediction", authenticateToken, async (req, res) => {
  try {
    const { product, predicted_value, predicted_for } = req.body;

    if (!product || predicted_value === undefined || !predicted_for) {
      return res.status(400).json({ error: "Missing fields: product, predicted_value, predicted_for." });
    }

    await pool.execute(
      `INSERT INTO forecasts (user_id, product, predicted_value, predicted_for) VALUES (?, ?, ?, ?)`,
      [req.user.id, product, predicted_value, predicted_for]
    );

    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
    await writeAuditLog({
      userId: req.user.id,
      username: req.user.username,
      action: "SAVE_FORECAST",
      entity: product,
      details: { predicted_value, predicted_for },
      ip,
    });

    res.json({ message: "Prediction saved successfully." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save prediction." });
  }
});

/* ============================================================
   ROUTE — GET SAVED FORECASTS
   ============================================================ */
app.get("/api/forecasts", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, product, predicted_value, predicted_for, created_at FROM forecasts ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load forecasts." });
  }
});

/* ============================================================
   ADMIN ROUTES — USER MANAGEMENT
   ============================================================ */

// GET all users
app.get("/api/admin/users", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT id, username, role, is_active, created_at FROM users ORDER BY created_at DESC"
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to load users." });
  }
});

// POST create new user
app.post("/api/admin/users", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { username, password, role } = req.body;

    if (!username || !password || !role) {
      return res.status(400).json({ error: "username, password, and role are required." });
    }
    if (!["admin", "staff"].includes(role)) {
      return res.status(400).json({ error: "Role must be 'admin' or 'staff'." });
    }

    const hash = await bcrypt.hash(password, 10);

    const [result] = await pool.execute(
      "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
      [username, hash, role]
    );

    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
    await writeAuditLog({
      userId: req.user.id,
      username: req.user.username,
      action: "CREATE_USER",
      entity: username,
      details: { role },
      ip,
    });

    res.status(201).json({ message: "User created.", id: result.insertId });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Username already exists." });
    }
    console.error(err);
    res.status(500).json({ error: "Failed to create user." });
  }
});

// PUT update user (role, active status)
app.put("/api/admin/users/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { role, is_active } = req.body;

    // Prevent disabling own account
    if (parseInt(id) === req.user.id && is_active === 0) {
      return res.status(400).json({ error: "You cannot deactivate your own account." });
    }

    await pool.execute(
      "UPDATE users SET role = COALESCE(?, role), is_active = COALESCE(?, is_active) WHERE id = ?",
      [role || null, is_active !== undefined ? is_active : null, id]
    );

    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
    await writeAuditLog({
      userId: req.user.id,
      username: req.user.username,
      action: "UPDATE_USER",
      entity: `user_id:${id}`,
      details: { role, is_active },
      ip,
    });

    res.json({ message: "User updated." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update user." });
  }
});

/* ============================================================
   ADMIN ROUTES — AUDIT LOGS
   ============================================================ */
app.get("/api/admin/logs", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 100, 500);
    const [rows] = await pool.execute(
      `SELECT id, username, action, entity, details, ip_address, created_at
       FROM audit_logs ORDER BY created_at DESC LIMIT ?`,
      [limit]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load audit logs." });
  }
});

/* ============================================================
   ADMIN ROUTES — UPLOADED DATASETS
   ============================================================ */
app.get("/api/admin/datasets", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT d.id, u.username, d.filename, d.row_count, d.file_size, d.status, d.notes, d.uploaded_at
       FROM uploaded_datasets d
       LEFT JOIN users u ON u.id = d.user_id
       ORDER BY d.uploaded_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load datasets." });
  }
});

app.post("/api/admin/datasets", authenticateToken, async (req, res) => {
  try {
    const { filename, row_count, file_size, notes } = req.body;
    if (!filename) return res.status(400).json({ error: "filename is required." });

    const [result] = await pool.execute(
      "INSERT INTO uploaded_datasets (user_id, filename, row_count, file_size, notes) VALUES (?, ?, ?, ?, ?)",
      [req.user.id, filename, row_count || null, file_size || null, notes || null]
    );

    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
    await writeAuditLog({
      userId: req.user.id,
      username: req.user.username,
      action: "UPLOAD_DATASET",
      entity: filename,
      details: { row_count, file_size },
      ip,
    });

    res.status(201).json({ message: "Dataset logged.", id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to log dataset." });
  }
});

/* ============================================================
   ADMIN ROUTES — MODEL RUN LOGS
   ============================================================ */
app.get("/api/admin/model-logs", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT ml.id, u.username AS triggered_by, ml.product, ml.forecast_horizon,
              ml.mse, ml.mae, ml.mape, ml.status, ml.error_message, ml.ran_at
       FROM model_run_logs ml
       LEFT JOIN users u ON u.id = ml.triggered_by
       ORDER BY ml.ran_at DESC LIMIT 200`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load model logs." });
  }
});

app.post("/api/admin/model-logs", authenticateToken, async (req, res) => {
  try {
    const { product, forecast_horizon, mse, mae, mape, status, error_message } = req.body;

    const [result] = await pool.execute(
      `INSERT INTO model_run_logs (triggered_by, product, forecast_horizon, mse, mae, mape, status, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, product || null, forecast_horizon || null, mse || null, mae || null, mape || null, status || "success", error_message || null]
    );

    res.status(201).json({ message: "Model run logged.", id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to log model run." });
  }
});

/* ============================================================
   START SERVER
   ============================================================ */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Backend running on http://127.0.0.1:${PORT}`);
});
