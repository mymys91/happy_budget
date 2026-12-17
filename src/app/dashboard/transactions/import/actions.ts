"use server";

import { z } from "zod";

import { failed, isoDate, refresh, type ActionState } from "@/lib/action-helpers";
import { MAX_AMOUNT } from "@/lib/budget/money";
import { expenseKey } from "@/lib/import/statement";
import { createClient } from "@/lib/supabase/server";

/**
 * Saves the expenses picked in the statement preview. The file itself is read in the browser;
 * only the rows the person confirmed reach the server, and RLS keeps them in their own account.
 */

/** A statement has a few hundred rows at most; the cap keeps one request small. */
const MAX_ROWS = 500;

const amount = z.number().int().positive().max(MAX_AMOUNT);

const importSchema = z
  .array(
    z.object({
      categoryId: z.uuid(),
      amount,
      occurredOn: isoDate,
      note: z.string().trim().max(200).transform((v) => v || null),
    }),
  )
  .min(1)
  .max(MAX_ROWS);

export type ImportRow = z.input<typeof importSchema>[number];

export async function importExpenses(rows: ImportRow[]): Promise<ActionState & { count?: number }> {
  const parsed = importSchema.safeParse(rows);
  if (!parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const categoryIds = [...new Set(parsed.data.map((r) => r.categoryId))];
  const { data: categories, error: lookupError } = await supabase
    .from("categories")
    .select("id")
    .in("id", categoryIds)
    .eq("kind", "expense")
    .is("deleted_from", null);
  if (lookupError) return failed("checking import categories", lookupError);
  if (categories.length !== categoryIds.length) return { error: "invalidInput" };

  // One insert: the whole statement is saved, or nothing is.
  const { error } = await supabase.from("transactions").insert(
    parsed.data.map((r) => ({ category_id: r.categoryId, amount: r.amount, occurred_on: r.occurredOn, note: r.note })),
  );
  if (error) return failed("importing expenses", error);

  refresh();
  return { ok: true, count: parsed.data.length };
}

const duplicateSchema = z.object({ from: isoDate, to: isoDate });

/**
 * Returns "date|amount" keys of expenses already saved between two dates, so the preview
 * can untick rows that were probably imported before (or typed in by hand).
 */
export async function existingExpenseKeys(range: z.input<typeof duplicateSchema>): Promise<string[]> {
  const parsed = duplicateSchema.safeParse(range);
  if (!parsed.success) return [];

  const supabase = await createClient();
  const expenseCategories = await supabase.from("categories").select("id").eq("kind", "expense");
  if (expenseCategories.error) {
    failed("reading expense categories", expenseCategories.error);
    return [];
  }
  const { data, error } = await supabase
    .from("transactions")
    .select("occurred_on, amount")
    .in("category_id", expenseCategories.data.map((c) => c.id))
    .gte("occurred_on", parsed.data.from)
    .lte("occurred_on", parsed.data.to);
  if (error) {
    failed("checking duplicates", error);
    return [];
  }
  return data.map((tx) => expenseKey(tx.occurred_on, Number(tx.amount)));
}
