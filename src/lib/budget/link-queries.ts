import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Asset } from "@/lib/invest/assets";

import type { LinkOptions } from "./links";

/** Goals and investment holdings an expense can pay for. Row Level Security limits both to the user. */
export async function loadLinkOptions(): Promise<LinkOptions> {
  const supabase = await createClient();
  const [goals, trades] = await Promise.all([
    supabase.from("savings_goals").select("id, name").eq("archived", false).order("created_at"),
    supabase.from("investment_trades").select("asset, company"),
  ]);
  if (goals.error) throw new Error(`[links] loading goals failed: ${goals.error.message}`);
  if (trades.error) throw new Error(`[links] loading holdings failed: ${trades.error.message}`);

  const seen = new Set<string>();
  const holdings: LinkOptions["holdings"] = [];
  for (const { asset, company } of trades.data as { asset: Asset; company: string }[]) {
    const key = `${asset}|${company}`;
    if (!seen.has(key)) {
      seen.add(key);
      holdings.push({ asset, company });
    }
  }
  return { goals: goals.data, holdings };
}

export type TransactionLink = { kind: "goal"; name: string } | { kind: "invest"; asset: Asset; company: string };

/** What each of these transactions paid for, by transaction id. */
export async function loadTransactionLinks(transactionIds: string[]): Promise<Map<string, TransactionLink>> {
  const links = new Map<string, TransactionLink>();
  if (transactionIds.length === 0) return links;

  const supabase = await createClient();
  const [entries, trades, goals] = await Promise.all([
    supabase.from("savings_entries").select("transaction_id, goal_id").in("transaction_id", transactionIds),
    supabase.from("investment_trades").select("transaction_id, asset, company").in("transaction_id", transactionIds),
    supabase.from("savings_goals").select("id, name"),
  ]);
  if (entries.error) throw new Error(`[links] loading linked entries failed: ${entries.error.message}`);
  if (trades.error) throw new Error(`[links] loading linked trades failed: ${trades.error.message}`);
  if (goals.error) throw new Error(`[links] loading goal names failed: ${goals.error.message}`);

  const goalName = new Map(goals.data.map((g) => [g.id, g.name]));
  for (const e of entries.data) if (e.transaction_id) links.set(e.transaction_id, { kind: "goal", name: goalName.get(e.goal_id) ?? "" });
  for (const t of trades.data as { transaction_id: string | null; asset: Asset; company: string }[]) {
    if (t.transaction_id) links.set(t.transaction_id, { kind: "invest", asset: t.asset, company: t.company });
  }
  return links;
}
