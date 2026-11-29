/** Formats whole VND, e.g. 1500000 -> "1.500.000 ₫". */
export function formatVnd(amount: number): string {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(amount);
}

/** Short form for tight spaces, e.g. 1500000 -> "1,5 tr". Used in charts and on small screens. */
export function formatVndShort(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amount);
}

/** Largest amount we accept (1,000 billion VND): far above real use, well inside safe integers. */
export const MAX_AMOUNT = 1_000_000_000_000;

/**
 * Reads what people type in a money field: "1.500.000", "1,500,000", "1500000 đ".
 * Returns whole VND, or null when there is no usable number.
 */
export function parseVndInput(value: string): number | null {
  const digits = value.replace(/\D/g, "");
  if (!digits) return null;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) && amount <= MAX_AMOUNT ? amount : null;
}
