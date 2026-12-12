import "server-only";

import { createClient } from "@/lib/supabase/server";

import { monthRange, type MonthKey } from "./month";
import type { Category, MonthlyPlan, Transaction } from "./types";

/*
 * Data loading for the budget pages.
 * No "where user_id = ..." is needed: Row Level Security already limits every query to the signed-in user.
 * Errors are thrown so Next.js shows the error page and the real cause lands in the server logs.
 */

export async function loadCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, kind, preset, name, icon, color, sort_order, archived, deleted_from")
    .order("sort_order");
  if (error) throw new Error(`[budget] loading categories failed: ${error.message}`);
  return data;
}

export async function loadPlans(month: MonthKey): Promise<MonthlyPlan[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("monthly_plans")
    .select("category_id, amount")
    .eq("month", monthRange(month).start);
  if (error) throw new Error(`[budget] loading plans failed: ${error.message}`);
  return data;
}

export async function loadTransactions(month: MonthKey): Promise<Transaction[]> {
  const supabase = await createClient();
  const { start, end } = monthRange(month);
  const { data, error } = await supabase
    .from("transactions")
    .select("id, category_id, amount, occurred_on, note")
    .gte("occurred_on", start)
    .lt("occurred_on", end)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`[budget] loading transactions failed: ${error.message}`);
  return data;
}

export async function loadMonth(month: MonthKey) {
  const [categories, plans, transactions] = await Promise.all([
    loadCategories(),
    loadPlans(month),
    loadTransactions(month),
  ]);
  return { categories, plans, transactions };
}
