/**
 * Companies whose silver prices we read automatically.
 * `company` values in investment_trades use these keys; any other value is a company name the user typed.
 */
export const PRICE_SOURCES = {
  phuquy: { label: "Phú Quý", website: "https://giabac.phuquygroup.vn/" },
  ancarat: { label: "Ancarat", website: "https://ancarat.com/gia-vang" },
} as const;

export type PriceSource = keyof typeof PRICE_SOURCES;

export function isPriceSource(value: string): value is PriceSource {
  return value in PRICE_SOURCES;
}

/** Display name for a company key or a typed name. */
export function companyLabel(company: string): string {
  return isPriceSource(company) ? PRICE_SOURCES[company].label : company;
}

/** 1 lượng = 37.5 g, so 1 kg = 26.666… lượng. */
export const LUONG_PER_KG = 1000 / 37.5;
