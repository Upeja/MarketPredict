const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const express = require("express");
const axios = require("axios");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

const JWT_SECRET = "marketpredict_secret_key";

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Access denied" });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: "Invalid token" });
    }
    req.user = user;
    next();
  });
};


const app = express();
app.use(cors());
app.use(express.json());

/* ============================================================
   MYSQL CONNECTION
   ============================================================ */
const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "upeja",
  database: "marketpredict_db",
  waitForConnections: true,
  connectionLimit: 10
});

/* ============================================================
   LOGIN ROUTE (DEBUG-ENABLED)
   ============================================================ */
app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const [rows] = await pool.query(
      "SELECT * FROM users WHERE username = ?",
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // ✅ CREATE JWT
    const token = jwt.sign(
  { id: user.id, username: user.username, role: user.role },
  JWT_SECRET,
  { expiresIn: "1d" }
);

res.json({
  message: "Login successful",
  token,
  user: {
    id: user.id,
    username: user.username,
    role: user.role
  }
});


  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

/* ============================================================
   ROUTE 1 — GET ALL UNIQUE PRODUCTS FROM CSV
   ============================================================ */
app.get("/api/products", async (req, res) => {
  try {
    const csvPath = path.join(
      __dirname,
      "..",
      "model",
      "dataset",
      "cleaned_sales_long.csv"
    );

    const csv = fs.readFileSync(csvPath, "utf8");
    const lines = csv.split(/\r?\n/);

    const headers = lines[0].split(",");
    const productIndex = headers.indexOf("product");

    const products = new Set();

    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].trim();
      if (!row) continue;

      const cols = row.split(",");
      if (cols[productIndex]) {
        products.add(cols[productIndex]);
      }
    }

    res.json(Array.from(products).sort());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load products" });
  }
});

/* ============================================================
   ROUTE 2 — GET SALES HISTORY
   ============================================================ */
app.get("/api/history", async (req, res) => {
  try {
    const { product } = req.query;
    if (!product) {
      return res.status(400).json({ error: "Product required" });
    }

    const csvPath = path.join(
      __dirname,
      "..",
      "model",
      "dataset",
      "cleaned_sales_long.csv"
    );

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
        history.push({
          month: cols[monthIndex],
          value: Number(cols[valueIndex])
        });
      }
    }

    res.json({
      product,
      history: history.sort(
        (a, b) => new Date(a.month) - new Date(b.month)
      )
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load history" });
  }
});

/* ============================================================
   ROUTE 3 — GET PREDICTION FROM FASTAPI
   ============================================================ */
app.get("/api/predict/next", async (req, res) => {
  try {
    const { product } = req.query;
    if (!product) {
      return res.status(400).json({ error: "Product required" });
    }

    const fastApiUrl = `http://127.0.0.1:8000/predict/next/${encodeURIComponent(
      product
    )}`;

    const response = await axios.get(fastApiUrl);

    res.json({
      product: response.data.product,
      prediction: response.data.next_month_prediction
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Prediction failed" });
  }
});

/* ============================================================
   ROUTE 4 — SAVE PREDICTION
   ============================================================ */
app.post("/api/save-prediction", authenticateToken, async (req, res) => {
  try {
    const { product, predicted_value, predicted_for } = req.body;

    if (!product || predicted_value === undefined || !predicted_for) {
      return res.status(400).json({ error: "Missing fields" });
    }

    await pool.execute(
      `INSERT INTO forecasts (product, predicted_value, predicted_for)
       VALUES (?, ?, ?)`,
      [product, predicted_value, predicted_for]
    );

    res.json({ message: "Prediction saved successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save prediction" });
  }
});

/* ============================================================
   ROUTE 5 — GET SAVED FORECASTS
   ============================================================ */
app.get("/api/forecasts", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, product, predicted_value, predicted_for, created_at
       FROM forecasts
       ORDER BY created_at DESC`
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load forecasts" });
  }
});

/* ============================================================
   START SERVER
   ============================================================ */
app.listen(5000, () => {
  console.log("✅ Backend running on http://127.0.0.1:5000");
});
