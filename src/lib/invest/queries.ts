import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { HoldingPrice, Trade } from "./types";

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

/** Prices the user typed with "Update price". */
export async function loadHoldingPrices(): Promise<HoldingPrice[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("holding_prices").select("asset, company, price, updated_at");
  if (error) throw new Error(`[invest] loading holding prices failed: ${error.message}`);
  return data;
}
