import type { Asset } from "./assets";

export type { Asset } from "./assets";
export type TradeSide = "buy" | "sell";

/**
 * A row of investment_trades. quantity is in the asset's base unit (see assets.ts);
 * amount is the total VND paid (buy) or received (sell).
 */
export type Trade = {
  id: string;
  asset: Asset;
  company: string;
  side: TradeSide;
  quantity: number;
  amount: number;
  occurred_on: string; // YYYY-MM-DD
  note: string | null;
  created_at: string;
  /** Set when an expense in Income & expenses paid for this buy. */
  transaction_id?: string | null;
};

/** A row of holding_prices: a price the user typed, VND per base unit. */
export type HoldingPrice = {
  asset: Asset;
  company: string;
  price: number;
  updated_at: string;
};
