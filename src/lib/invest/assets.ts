import { LUONG_PER_KG } from "./sources";

/**
 * Kinds of investment. Each trade stores its quantity in the asset's base unit
 * (lượng for silver and gold, coins, shares, fund units), rounded to `decimals`.
 * Must match the check on investment_trades.asset in supabase/migrations.
 */
export const ASSETS = ["silver", "gold", "crypto", "stock", "fund", "other"] as const;
export type Asset = (typeof ASSETS)[number];

export type QuantityUnit = "luong" | "kg" | "chi" | "coin" | "share" | "fundUnit" | "unit";

/** What a holding's name means for this asset, used for form labels. */
export type NameKind = "company" | "coin" | "ticker" | "name";

type AssetConfig = {
  baseUnit: QuantityUnit;
  /** Units people can type in; the first is the default. */
  units: QuantityUnit[];
  /** Decimals kept for quantities (and allowed when typing). */
  decimals: number;
  nameKind: NameKind;
};

export const ASSET_CONFIG: Record<Asset, AssetConfig> = {
  silver: { baseUnit: "luong", units: ["luong", "kg"], decimals: 3, nameKind: "company" },
  gold: { baseUnit: "luong", units: ["chi", "luong"], decimals: 3, nameKind: "company" },
  crypto: { baseUnit: "coin", units: ["coin"], decimals: 8, nameKind: "coin" },
  stock: { baseUnit: "share", units: ["share"], decimals: 0, nameKind: "ticker" },
  fund: { baseUnit: "fundUnit", units: ["fundUnit"], decimals: 2, nameKind: "ticker" },
  other: { baseUnit: "unit", units: ["unit"], decimals: 3, nameKind: "name" },
};

/** How many base units one of this unit is (1 kg = 26.67 lượng, 1 chỉ = 0.1 lượng). */
export const UNIT_SIZE: Record<QuantityUnit, number> = {
  luong: 1,
  kg: LUONG_PER_KG,
  chi: 0.1,
  coin: 1,
  share: 1,
  fundUnit: 1,
  unit: 1,
};

export function isAsset(value: unknown): value is Asset {
  return typeof value === "string" && (ASSETS as readonly string[]).includes(value);
}

export function isUnitOf(asset: Asset, unit: unknown): unit is QuantityUnit {
  return typeof unit === "string" && (ASSET_CONFIG[asset].units as string[]).includes(unit);
}
