import { ASSET_CONFIG, UNIT_SIZE, type Asset, type QuantityUnit } from "./assets";

/**
 * Reads a quantity typed by a person: "2", "2,5" (Vietnamese decimal comma) or "2.5".
 * Returns null for anything that is not a positive number with at most `maxDecimals` decimals.
 */
export function parseQuantityInput(value: string, maxDecimals = 3): number | null {
  const normalized = value.trim().replace(",", ".");
  const pattern = maxDecimals > 0 ? new RegExp(`^\\d+(\\.\\d{1,${maxDecimals}})?$`) : /^\d+$/;
  if (!pattern.test(normalized)) return null;
  const quantity = Number(normalized);
  return quantity > 0 && quantity <= 1_000_000_000 ? quantity : null;
}

/** Converts a typed quantity to the asset's base unit, rounded as stored in the database. */
export function toBaseQuantity(quantity: number, unit: QuantityUnit, asset: Asset): number {
  const factor = 10 ** ASSET_CONFIG[asset].decimals;
  return Math.round(quantity * UNIT_SIZE[unit] * factor) / factor;
}
