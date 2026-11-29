"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { CATEGORY_COLORS, CATEGORY_ICONS } from "@/lib/budget/categories";
import { parseVndInput } from "@/lib/budget/money";
import { isMonthKey, monthRange, shiftMonth, type MonthKey } from "@/lib/budget/month";
import { createClient } from "@/lib/supabase/server";

/**
 * Server actions for the budget pages.
 * Every write goes through Supabase as the signed-in user, so Row Level Security
 * (and the database foreign keys) stop anyone from touching another user's rows.
 * `error` values are translation keys under "budgetErrors".
 */
export type ActionState = { ok?: boolean; error?: ActionError };
export type ActionError = "invalidAmount" | "invalidInput" | "saveFailed";

const money = z.string().transform((value, ctx) => {
  const amount = parseVndInput(value);
  if (amount === null || amount <= 0) {
    ctx.addIssue({ code: "custom", message: "invalidAmount" });
    return z.NEVER;
  }
  return amount;
});
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const monthKey = z.string().refine(isMonthKey);

function refresh() {
  revalidatePath("/dashboard", "layout");
}

function failed(context: string, error: { message: string; code?: string }): ActionState {
  console.error(`[budget] ${context} failed`, error);
  return { error: "saveFailed" };
}

function invalid(issues: z.core.$ZodIssue[]): ActionState {
  return { error: issues.some((i) => i.message === "invalidAmount") ? "invalidAmount" : "invalidInput" };
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

const transactionSchema = z.object({
  categoryId: z.uuid(),
  amount: money,
  occurredOn: isoDate,
  note: z.string().trim().max(200).optional().transform((v) => v || null),
});

export async function addTransaction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = transactionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { categoryId, amount, occurredOn, note } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("transactions")
    .insert({ category_id: categoryId, amount, occurred_on: occurredOn, note });
  if (error) return failed("adding transaction", error);

  refresh();
  return { ok: true };
}

export async function deleteTransaction(id: string): Promise<ActionState> {
  if (!z.uuid().safeParse(id).success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) return failed("deleting transaction", error);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Monthly plan
// ---------------------------------------------------------------------------

/** Form fields are named "plan:<categoryId>"; an empty field removes that category's plan. */
export async function savePlan(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const month = monthKey.safeParse(formData.get("month"));
  if (!month.success) return { error: "invalidInput" };
  const monthStart = monthRange(month.data as MonthKey).start;

  const upserts: { month: string; category_id: string; amount: number }[] = [];
  const removals: string[] = [];
  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith("plan:") || typeof raw !== "string") continue;
    const categoryId = key.slice("plan:".length);
    if (!z.uuid().safeParse(categoryId).success) return { error: "invalidInput" };
    const amount = raw.trim() === "" ? 0 : parseVndInput(raw);
    if (amount === null) return { error: "invalidAmount" };
    if (amount === 0) removals.push(categoryId);
    else upserts.push({ month: monthStart, category_id: categoryId, amount });
  }

  const supabase = await createClient();
  if (upserts.length > 0) {
    const { error } = await supabase
      .from("monthly_plans")
      .upsert(upserts, { onConflict: "user_id,month,category_id" });
    if (error) return failed("saving plan", error);
  }
  if (removals.length > 0) {
    const { error } = await supabase
      .from("monthly_plans")
      .delete()
      .eq("month", monthStart)
      .in("category_id", removals);
    if (error) return failed("clearing plan rows", error);
  }

  refresh();
  return { ok: true };
}

/** Copies last month's plan into an empty month, so people don't retype it every month. */
export async function copyPreviousPlan(month: string): Promise<ActionState> {
  if (!isMonthKey(month)) return { error: "invalidInput" };
  const target = monthRange(month).start;
  const source = monthRange(shiftMonth(month, -1)).start;

  const supabase = await createClient();
  const { data, error } = await supabase.from("monthly_plans").select("category_id, amount").eq("month", source);
  if (error) return failed("reading previous plan", error);
  if (data.length === 0) return { ok: true };

  const { error: insertError } = await supabase.from("monthly_plans").upsert(
    data.map((row) => ({ ...row, month: target })),
    { onConflict: "user_id,month,category_id", ignoreDuplicates: true },
  );
  if (insertError) return failed("copying plan", insertError);

  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

const categorySchema = z.object({
  kind: z.enum(["income", "expense"]),
  name: z.string().trim().min(1).max(60),
  icon: z.string().refine((v) => v in CATEGORY_ICONS),
  color: z.string().refine((v) => v in CATEGORY_COLORS),
});

export async function addCategory(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { error } = await supabase.from("categories").insert({ ...parsed.data, sort_order: 1000 });
  if (error) return failed("adding category", error);

  refresh();
  return { ok: true };
}

export async function renameCategory(id: string, name: string): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), name: z.string().trim().min(1).max(60) }).safeParse({ id, name });
  if (!parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { error } = await supabase.from("categories").update({ name: parsed.data.name }).eq("id", id);
  if (error) return failed("renaming category", error);

  refresh();
  return { ok: true };
}

/** Hides or shows a category. Old transactions keep it, so history stays correct. */
export async function setCategoryArchived(id: string, archived: boolean): Promise<ActionState> {
  if (!z.uuid().safeParse(id).success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase.from("categories").update({ archived }).eq("id", id);
  if (error) return failed("archiving category", error);
  refresh();
  return { ok: true };
}
