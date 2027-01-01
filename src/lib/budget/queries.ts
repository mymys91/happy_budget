import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import { monthStart, periodRange, type MonthKey } from "./month";
import type { TrendPlan, TrendTransaction } from "./trend";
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
    .eq("month", monthStart(month));
  if (error) throw new Error(`[budget] loading plans failed: ${error.message}`);
  return data;
}

/** Transactions in one budget month (which may start on payday, see month.ts). */
export async function loadTransactions(month: MonthKey, startDay: number): Promise<Transaction[]> {
  const supabase = await createClient();
  const { start, end } = periodRange(month, startDay);
  const { data, error } = await supabase
    .from("transactions")
    .select("id, category_id, amount, occurred_on, note, installment_id, installment_no, installment_count")
    .gte("occurred_on", start)
    .lt("occurred_on", end)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`[budget] loading transactions failed: ${error.message}`);
  return data;
}

export async function loadMonth(month: MonthKey, startDay: number) {
  const [categories, plans, transactions] = await Promise.all([
    loadCategories(),
    loadPlans(month),
    loadTransactions(month, startDay),
  ]);
  return { categories, plans, transactions };
}

/** Supabase returns at most 1000 rows per request, so longer lists are read page by page. */
const PAGE_SIZE = 1000;

/**
 * Plans and transactions for a run of budget months (oldest first), for the spending trend.
 * Only the columns the chart needs are loaded.
 */
export async function loadTrendData(months: MonthKey[], startDay: number): Promise<{ plans: TrendPlan[]; transactions: TrendTransaction[] }> {
  const supabase = await createClient();
  const first = months[0];
  const last = months[months.length - 1];
  const { start } = periodRange(first, startDay);
  const { end } = periodRange(last, startDay);

  const plansQuery = supabase
    .from("monthly_plans")
    .select("category_id, amount, month")
    .gte("month", monthStart(first))
    .lte("month", monthStart(last));

  const loadTransactionPage = (page: number) =>
    supabase
      .from("transactions")
      .select("category_id, amount, occurred_on")
      .gte("occurred_on", start)
      .lt("occurred_on", end)
      .order("id")
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

  const [plans, transactions] = await Promise.all([
    plansQuery.then(({ data, error }) => {
      if (error) throw new Error(`[budget] loading trend plans failed: ${error.message}`);
      return data;
    }),
    (async () => {
      const rows: TrendTransaction[] = [];
      for (let page = 0; ; page++) {
        const { data, error } = await loadTransactionPage(page);
        if (error) throw new Error(`[budget] loading trend transactions failed: ${error.message}`);
        rows.push(...data);
        if (data.length < PAGE_SIZE) return rows;
      }
    })(),
  ]);
  return { plans, transactions };
}

/** Day the user's budget month starts on (1 = calendar months). Cached for one request. */
export const loadMonthStartDay = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("month_start_day").maybeSingle();
  if (error) throw new Error(`[budget] loading month start day failed: ${error.message}`);
  return data?.month_start_day ?? 1;
});
