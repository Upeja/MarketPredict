const express = require("express");
const axios = require("axios");
const router = express.Router();

router.get("/next", async (req, res) => {
    try {
        const response = await axios.get("http://127.0.0.1:8000/predict/next");

        return res.json({
            success: true,
            prediction: response.data.next_month_prediction
        });

    } catch (err) {
        console.error("Prediction API Error:", err.message);
        return res.status(500).json({ success: false, message: "Prediction failed" });
    }
});

module.exports = router;
