/**
 * Silver companies offered in the trade form.
 * `company` values in investment_trades use these keys; any other value is a company name the user typed.
 */
export const SILVER_COMPANIES = {
  phuquy: { label: "Phú Quý" },
  ancarat: { label: "Ancarat" },
} as const;

export type SilverCompany = keyof typeof SILVER_COMPANIES;

export function isSilverCompany(value: string): value is SilverCompany {
  return value in SILVER_COMPANIES;
}

/** Display name for a company key or a typed name. */
export function companyLabel(company: string): string {
  return isSilverCompany(company) ? SILVER_COMPANIES[company].label : company;
}

/** 1 lượng = 37.5 g, so 1 kg = 26.666… lượng. */
export const LUONG_PER_KG = 1000 / 37.5;
