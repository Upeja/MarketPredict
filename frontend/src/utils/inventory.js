/**
 * inventory.js
 * Pure JS helpers for inventory recommendation calculations.
 * No React dependencies — can be moved to a backend API later.
 */

// ─────────────────────────────────────────────────────────────
// Service Level → Z-score mapping
// ─────────────────────────────────────────────────────────────
const Z_SCORES = {
  90: 1.28,
  95: 1.65,
  97: 1.88,
  99: 2.33,
};

/**
 * Returns the Z-score for a given service level percentage.
 * @param {number} serviceLevel - 90 | 95 | 97 | 99
 * @returns {number}
 */
export function zScoreFromServiceLevel(serviceLevel) {
  return Z_SCORES[serviceLevel] ?? 1.65; // default 95%
}

// ─────────────────────────────────────────────────────────────
// Safety Stock
// ─────────────────────────────────────────────────────────────
/**
 * Calculates safety stock.
 * Formula: z * stdDev * sqrt(leadTimeDays / 30)
 *
 * @param {number} z           - Z-score
 * @param {number} stdDev      - Demand std deviation (units)
 * @param {number} leadTimeDays - Lead time in days
 * @returns {number} Safety stock (rounded to whole units)
 */
export function calcSafetyStock(z, stdDev, leadTimeDays) {
  const raw = z * stdDev * Math.sqrt(leadTimeDays / 30);
  return Math.round(raw);
}

// ─────────────────────────────────────────────────────────────
// Reorder Point
// ─────────────────────────────────────────────────────────────
/**
 * Calculates the reorder point.
 * Formula: (forecastDemand / 30) * leadTimeDays + safetyStock
 *
 * @param {number} forecastDemand - Forecast for 30 days
 * @param {number} leadTimeDays
 * @param {number} safetyStock
 * @returns {number}
 */
export function calcReorderPoint(forecastDemand, leadTimeDays, safetyStock) {
  return Math.round((forecastDemand / 30) * leadTimeDays + safetyStock);
}

// ─────────────────────────────────────────────────────────────
// Reorder Quantity
// ─────────────────────────────────────────────────────────────
/**
 * Recommended reorder quantity to cover forecast + safety stock.
 * Formula: max(0, forecastDemand + safetyStock - currentInventory)
 *
 * @param {number} forecastDemand
 * @param {number} safetyStock
 * @param {number} currentInventory
 * @returns {number} Whole-number units to order
 */
export function calcReorderQty(forecastDemand, safetyStock, currentInventory) {
  const target = forecastDemand + safetyStock;
  return Math.max(0, Math.round(target - currentInventory));
}

// ─────────────────────────────────────────────────────────────
// Risk Level
// ─────────────────────────────────────────────────────────────
/**
 * Returns stock risk classification.
 * - "safe"   : currentInventory >= forecastDemand + safetyStock
 * - "medium" : currentInventory >= forecastDemand
 * - "high"   : currentInventory < forecastDemand
 *
 * @param {number} currentInventory
 * @param {number} forecastDemand
 * @param {number} safetyStock
 * @returns {"safe"|"medium"|"high"}
 */
export function calcRiskLevel(currentInventory, forecastDemand, safetyStock) {
  if (currentInventory >= forecastDemand + safetyStock) return "safe";
  if (currentInventory >= forecastDemand) return "medium";
  return "high";
}

// ─────────────────────────────────────────────────────────────
// Orchestrator
// ─────────────────────────────────────────────────────────────
/**
 * Runs all inventory calculations from a single input object.
 *
 * @param {{
 *   forecastDemand: number,
 *   currentInventory: number,
 *   leadTimeDays: number,
 *   serviceLevel: number,
 *   reviewPeriodDays: number
 * }} inputs
 *
 * @returns {{
 *   forecastDemand: number,
 *   safetyStock: number,
 *   reorderPoint: number,
 *   reorderQty: number,
 *   riskLevel: "safe"|"medium"|"high",
 *   stdDev: number,
 *   z: number
 * }}
 */
export function calcInventoryRecommendation(inputs) {
  const {
    forecastDemand,
    currentInventory,
    leadTimeDays,
    serviceLevel,
    reviewPeriodDays,
  } = inputs;

  // Approximate demand variability — use 15% of forecast if historical data unavailable
  const stdDev = forecastDemand * 0.15;

  const z = zScoreFromServiceLevel(serviceLevel);
  const safetyStock = calcSafetyStock(z, stdDev, leadTimeDays);
  const reorderPoint = calcReorderPoint(forecastDemand, leadTimeDays, safetyStock);
  const reorderQty = calcReorderQty(forecastDemand, safetyStock, currentInventory);
  const riskLevel = calcRiskLevel(currentInventory, forecastDemand, safetyStock);

  return {
    forecastDemand: Math.round(forecastDemand),
    safetyStock,
    reorderPoint,
    reorderQty,
    riskLevel,
    stdDev: Math.round(stdDev),
    z,
    reviewPeriodDays,
  };
}

// ─────────────────────────────────────────────────────────────
// Sensitivity Analysis
// ─────────────────────────────────────────────────────────────
/**
 * Computes a sensitivity table comparing 95% and 99% service levels.
 * Uses the same stdDev / leadTimeDays / currentInventory as the main
 * recommendation so all numbers are directly comparable.
 *
 * @param {{
 *   forecastDemand: number,
 *   currentInventory: number,
 *   leadTimeDays: number
 * }} sharedInputs
 *
 * @returns {{
 *   rows: Array<{ serviceLevel: number, z: number, safetyStock: number, reorderQty: number }>,
 *   insight: { ssIncreasePercent: number, reorderQtyDelta: number, reorderQtyIncreased: boolean }
 * }}
 */
export function calcSensitivityAnalysis({ forecastDemand, currentInventory, leadTimeDays }) {
  const stdDev = forecastDemand * 0.15;

  const rows = [95, 99].map((sl) => {
    const z = zScoreFromServiceLevel(sl);
    const safetyStock = calcSafetyStock(z, stdDev, leadTimeDays);
    const reorderQty = calcReorderQty(forecastDemand, safetyStock, currentInventory);
    return { serviceLevel: sl, z, safetyStock, reorderQty };
  });

  const [row95, row99] = rows;
  const ssIncreasePercent =
    row95.safetyStock === 0
      ? 0
      : Math.round(((row99.safetyStock - row95.safetyStock) / row95.safetyStock) * 100);
  const reorderQtyDelta = row99.reorderQty - row95.reorderQty;

  return {
    rows,
    insight: {
      ssIncreasePercent,
      reorderQtyDelta,
      reorderQtyIncreased: reorderQtyDelta > 0,
    },
  };
}
