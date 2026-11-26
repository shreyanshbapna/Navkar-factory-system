// Worker-specific piece-rate management utility

const STORAGE_KEY = "furniture_worker_product_rates_v2";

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
  category: string = ""
): number {
  if (typeof window === "undefined") {
    return getDefaultWorkerPieceRate(workerName, productPrice, category);
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const rates = JSON.parse(raw);
      const key = `${workerId}_${productId}`;
      if (typeof rates[key] === "number" && rates[key] > 0) {
        return rates[key];
      }
    }
  } catch (e) {
    console.error("Failed to read worker product rates:", e);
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
