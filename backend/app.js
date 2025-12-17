const express = require("express");
const axios = require("axios");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const db = require("./db");
const app = express();
app.use(cors());
app.use(express.json());

/* ============================================================
   ROUTE B — GET ALL UNIQUE PRODUCT NAMES FROM CSV
   ============================================================ */
app.get("/api/products", async (req, res) => {
  try {
    const csvPath = path.resolve(
      __dirname,
      "..",
      "model",
      "dataset",
      "cleaned_sales_long.csv"
    );

    if (!fs.existsSync(csvPath)) {
      return res.status(500).json({ error: "CSV file not found" });
    }

    const csvData = fs.readFileSync(csvPath, "utf8");
    const lines = csvData.split(/\r?\n/).filter(Boolean);

    const headers = lines[0].split(",").map((h) => h.trim());
    const productIndex = headers.indexOf("product");

    if (productIndex === -1) {
      return res.status(500).json({ error: "Product column not found" });
    }

    const productsSet = new Set();

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",");
      const product = cols[productIndex]?.trim();
      if (product) productsSet.add(product);
    }

    res.json(Array.from(productsSet).sort());
  } catch (err) {
    console.error("Products API error:", err.message);
    res.status(500).json({ error: "Failed to load products" });
  }
});

/* ============================================================
   ROUTE C — GET FULL SALES HISTORY FOR A PRODUCT (FOR CHARTS)
   ============================================================ */
app.get("/api/history", async (req, res) => {
  try {
    const { product } = req.query;

    if (!product) {
      return res.status(400).json({ error: "Product is required" });
    }

    const csvPath = path.resolve(
      __dirname,
      "..",
      "model",
      "dataset",
      "cleaned_sales_long.csv"
    );

    if (!fs.existsSync(csvPath)) {
      return res.status(500).json({ error: "CSV file missing" });
    }

    const csvData = fs.readFileSync(csvPath, "utf8");
    const lines = csvData.split(/\r?\n/).filter(Boolean);

    const headers = lines[0].split(",");
    const monthIndex = headers.indexOf("month");
    const valueIndex = headers.indexOf("value");
    const productIndex = headers.indexOf("product");

    const history = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",");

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
    console.error("History API error:", err.message);
    res.status(500).json({ error: "Failed to load history" });
  }
});

/* ============================================================
   ROUTE A — PREDICT NEXT MONTH SALES
   ============================================================ */
app.get("/api/predict/next", async (req, res) => {
  try {
    const { product } = req.query;

    if (!product) {
      return res.status(400).json({ error: "Product is required" });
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
    console.error("Backend Error:", err.message);
    res.status(500).json({ error: "Prediction failed" });
  }
});

/* ============================================================
   START SERVER
   ============================================================ */
app.listen(5000, () => {
  console.log("Backend running on port 5000");
});


/* ============================================================
   ROUTE D — SAVE PREDICTION TO MYSQL
   ============================================================ */
app.post("/api/save-prediction", async (req, res) => {
  try {
    const { product, predicted_value, forecast_date } = req.body;

    if (!product || predicted_value == null) {
      return res.status(400).json({ error: "Missing data" });
    }

    // If frontend didn't send date, calculate next month
    let dateToSave = forecast_date;
    if (!dateToSave) {
      const now = new Date();
      now.setMonth(now.getMonth() + 1);
      dateToSave = now.toISOString().slice(0, 10);
    }

    await db.execute(
      `INSERT INTO forecasts (product_category, forecast_date, forecast_value)
       VALUES (?, ?, ?)`,
      [product, dateToSave, predicted_value]
    );

    res.json({ message: "Prediction saved successfully" });
  } catch (err) {
    console.error("Save prediction error:", err.message);
    res.status(500).json({ error: "Failed to save prediction" });
  }
});