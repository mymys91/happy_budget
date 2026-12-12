import { LUONG_PER_KG } from "./sources";

export type QuantityUnit = "luong" | "kg";

/**
 * Reads a quantity typed by a person: "2", "2,5" (Vietnamese decimal comma) or "2.5".
 * Returns null for anything that is not a positive number with at most 3 decimals.
 */
export function parseQuantityInput(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) return null;
  const quantity = Number(normalized);
  return quantity > 0 && quantity <= 1_000_000 ? quantity : null;
}

/** Converts a quantity to lượng, rounded to 3 decimals as stored in the database. */
export function toLuong(quantity: number, unit: QuantityUnit): number {
  const luong = unit === "kg" ? quantity * LUONG_PER_KG : quantity;
  return Math.round(luong * 1000) / 1000;
}
