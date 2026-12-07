// Worker-specific piece-rate management utility
import { LabourCharge } from "../types";

const STORAGE_KEY = "furniture_worker_product_rates_v2";

/**
 * Rate-sheet entries seeded or saved as worker piece-rate templates use an epoch workDate (< year 2000)
 * so they never clutter Khatabook statements, work tickets, or daily production logs.
 */
export function isRateSheetCharge(charge: { workDate?: unknown }): boolean {
  if (!charge.workDate) return false;
  const d = new Date(String(charge.workDate));
  return !isNaN(d.getTime()) && d.getUTCFullYear() < 2000;
}

/**
 * Builds a lookup map (`${labourId}_${productId}` -> piece rate) from database LabourCharge records.
 */
export function buildWorkerRateLookup(
  labourCharges: LabourCharge[] = []
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const charge of labourCharges) {
    const key = `${charge.labourId}_${charge.productId}`;
    if (isRateSheetCharge(charge) || map[key] === undefined) {
      map[key] =
        typeof charge.ratePerUnit === "number"
          ? charge.ratePerUnit
          : charge.chargeAmount;
    }
  }
  return map;
}

/**
 * Builds a product-level lookup of previously saved labour rates (`productId` -> piece rate),
 * preferring rate-sheet templates before falling back to recent production charges.
 */
export function buildProductRateLookup(
  labourCharges: LabourCharge[] = []
): Record<number, number> {
  const map: Record<number, number> = {};
  for (const charge of labourCharges) {
    const rate =
      typeof charge.ratePerUnit === "number" && charge.ratePerUnit > 0
        ? charge.ratePerUnit
        : charge.chargeAmount;
    if (rate > 0 && (isRateSheetCharge(charge) || map[charge.productId] === undefined)) {
      map[charge.productId] = rate;
    }
  }
  return map;
}

/**
 * Calculates a sensible default piece-rate based on craftsman specialty and product value
 */
export function getDefaultWorkerPieceRate(
  workerName: string = "",
  productPrice: number = 10000,
  category: string = ""
): number {
  const nameLower = workerName.toLowerCase();
  const catLower = category.toLowerCase();

  // 1. Worker specialization adjustments
  if (nameLower.includes("carpenter") || nameLower.includes("wood")) {
    // Master carpentry / frame building
    if (productPrice >= 30000) return 2500;
    if (productPrice >= 15000) return 1800;
    return 1500;
  }

  if (nameLower.includes("cutter") || nameLower.includes("tailor") || nameLower.includes("fabric")) {
    // Foam cutting, fabric patterning, upholstery cutting
    if (productPrice >= 30000) return 1800;
    if (productPrice >= 15000) return 1400;
    return 1200;
  }

  if (nameLower.includes("polish") || nameLower.includes("finish") || nameLower.includes("paint")) {
    // Sanding, staining, lacquering
    if (productPrice >= 30000) return 1200;
    if (productPrice >= 15000) return 1000;
    return 800;
  }

  // 2. Category fallback
  if (catLower.includes("sofa") || catLower.includes("living")) {
    return Math.max(1200, Math.round((productPrice * 0.1) / 100) * 100);
  }

  // 3. General baseline ~ 10% of furniture item price rounded to nearest 50
  const baseline = Math.round((productPrice * 0.1) / 50) * 50;
  return Math.max(600, baseline || 1000);
}

/**
 * Retrieves the specific piece-rate for a worker & product combination
 */
export function getWorkerProductRate(
  workerId: number,
  productId: number,
  workerName: string = "",
  productPrice: number = 10000,
  category: string = "",
  dbRatesMap?: Record<string, number>,
  previousProductRatesMap?: Record<number, number>
): number {
  const key = `${workerId}_${productId}`;

  if (
    workerId > 0 &&
    dbRatesMap &&
    typeof dbRatesMap[key] === "number" &&
    dbRatesMap[key] >= 0
  ) {
    return dbRatesMap[key];
  }

  if (workerId > 0 && typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const rates = JSON.parse(raw);
        if (typeof rates[key] === "number" && rates[key] >= 0) {
          return rates[key];
        }
      }
    } catch (e) {
      console.error("Failed to read worker product rates:", e);
    }
  }

  if (
    previousProductRatesMap &&
    typeof previousProductRatesMap[productId] === "number" &&
    previousProductRatesMap[productId] > 0
  ) {
    return previousProductRatesMap[productId];
  }

  return getDefaultWorkerPieceRate(workerName, productPrice, category);
}

/**
 * Saves/updates a custom piece-rate for a specific worker and product
 */
export function setWorkerProductRate(
  workerId: number,
  productId: number,
  rate: number
): void {
  if (typeof window === "undefined" || !workerId || !productId || rate <= 0) return;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const rates: Record<string, number> = raw ? JSON.parse(raw) : {};
    rates[`${workerId}_${productId}`] = Math.round(rate);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rates));
  } catch (e) {
    console.error("Failed to save worker product rate:", e);
  }
}
