import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { HoldingPrice, MarketPrice, Trade } from "./types";

/* Row Level Security limits trades to the signed-in user; market prices are shared public data. */

export async function loadTrades(): Promise<Trade[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("investment_trades")
    .select("id, asset, company, side, quantity, amount, occurred_on, note, created_at, transaction_id")
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`[invest] loading trades failed: ${error.message}`);
  // numeric columns arrive as strings from PostgREST.
  return data.map((row) => ({ ...row, quantity: Number(row.quantity) }));
}

export async function loadLatestPrices(): Promise<MarketPrice[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("latest_market_prices")
    .select("source, asset, product, buy_price, sell_price, fetched_at");
  if (error) throw new Error(`[invest] loading prices failed: ${error.message}`);
  return data;
}

/** Prices the user typed for holdings without an automatic price. */
export async function loadHoldingPrices(): Promise<HoldingPrice[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("holding_prices").select("asset, company, price, updated_at");
  if (error) throw new Error(`[invest] loading holding prices failed: ${error.message}`);
  return data;
}
