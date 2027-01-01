"use server";

import { z } from "zod";

import { failed, invalid, isoDate, money, note, refresh, type ActionState } from "@/lib/action-helpers";
import { CATEGORY_COLORS, CATEGORY_ICONS } from "@/lib/budget/categories";
import {
  INSTALLMENT_DELETE_SCOPES,
  MAX_INSTALLMENT_MONTHS,
  MIN_INSTALLMENT_MONTHS,
  splitInstallments,
  type InstallmentDeleteScope,
} from "@/lib/budget/installments";
import { parseLink } from "@/lib/budget/links";
import { parseVndInput } from "@/lib/budget/money";
import { isMonthKey, isStartDay, monthStart, shiftMonth, type MonthKey } from "@/lib/budget/month";
import { ASSET_CONFIG, isUnitOf } from "@/lib/invest/assets";
import { parseQuantityInput, toBaseQuantity } from "@/lib/invest/units";
import { createClient } from "@/lib/supabase/server";

/**
 * Server actions for the budget pages.
 * Every write goes through Supabase as the signed-in user, so Row Level Security
 * (and the database foreign keys) stop anyone from touching another user's rows.
 */
export type { ActionError, ActionState } from "@/lib/action-helpers";

const monthKey = z.string().refine(isMonthKey);

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

const transactionSchema = z.object({
  categoryId: z.uuid(),
  amount: money,
  occurredOn: isoDate,
  note,
  // What an expense paid for (see lib/budget/links.ts); empty = nothing.
  link: z.string().default(""),
  linkQuantity: z.string().default(""),
  linkUnit: z.string().default(""),
});

/** Turns the link fields into add_transaction() arguments, or null when they don't make sense. */
function linkArguments(link: string, quantityText: string, unitText: string) {
  const target = parseLink(link);
  if (target === null) return null;
  if (target === "none") return {};
  if (target.kind === "goal") {
    return z.uuid().safeParse(target.goalId).success ? { p_goal_id: target.goalId } : null;
  }
  const quantity = parseQuantityInput(quantityText, ASSET_CONFIG[target.asset].decimals);
  const unit = unitText || ASSET_CONFIG[target.asset].baseUnit;
  if (quantity === null || !isUnitOf(target.asset, unit)) return null;
  return {
    p_invest_asset: target.asset,
    p_invest_company: target.company,
    p_invest_quantity: toBaseQuantity(quantity, unit, target.asset),
  };
}

export async function addTransaction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = transactionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { categoryId, amount, occurredOn, note, link, linkQuantity, linkUnit } = parsed.data;
  const linkArgs = linkArguments(link, linkQuantity, linkUnit);
  if (linkArgs === null) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: category, error: lookupError } = await supabase
    .from("categories")
    .select("deleted_from")
    .eq("id", categoryId)
    .maybeSingle();
  if (lookupError) return failed("checking category", lookupError);
  if (!category || category.deleted_from) return { error: "invalidInput" };

  // One database call, so the expense and what it paid for are saved together or not at all.
  const { error } = await supabase.rpc("add_transaction", {
    p_category_id: categoryId,
    p_amount: amount,
    p_occurred_on: occurredOn,
    p_note: note,
    ...linkArgs,
  });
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
// Installment expenses
// ---------------------------------------------------------------------------

const installmentSchema = z.object({
  categoryId: z.uuid(),
  total: money,
  months: z.coerce.number().int().min(MIN_INSTALLMENT_MONTHS).max(MAX_INSTALLMENT_MONTHS),
  startOn: isoDate,
  note,
});

/** Saves one purchase as one expense per month, from the start date on. */
export async function addInstallments(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = installmentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { categoryId, total, months, startOn, note } = parsed.data;
  const installments = splitInstallments(total, months, startOn);
  if (!installments) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: category, error: lookupError } = await supabase
    .from("categories")
    .select("id")
    .eq("id", categoryId)
    .eq("kind", "expense")
    .is("deleted_from", null)
    .maybeSingle();
  if (lookupError) return failed("checking installment category", lookupError);
  if (!category) return { error: "invalidInput" };

  // One insert: every month is saved, or nothing is.
  const installmentId = crypto.randomUUID();
  const { error } = await supabase.from("transactions").insert(
    installments.map(({ no, amount, occurredOn }) => ({
      category_id: categoryId,
      amount,
      occurred_on: occurredOn,
      note,
      installment_id: installmentId,
      installment_no: no,
      installment_count: months,
    })),
  );
  if (error) return failed("adding installments", error);

  refresh();
  return { ok: true };
}

/** Deletes one month of an installment expense, that month and the later ones, or all of it. */
export async function deleteInstallments(id: string, scope: InstallmentDeleteScope): Promise<ActionState> {
  if (!INSTALLMENT_DELETE_SCOPES.includes(scope)) return { error: "invalidInput" };
  if (scope === "one") return deleteTransaction(id);
  if (!z.uuid().safeParse(id).success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: picked, error: lookupError } = await supabase
    .from("transactions")
    .select("installment_id, installment_no")
    .eq("id", id)
    .not("installment_id", "is", null)
    .maybeSingle();
  if (lookupError) return failed("finding installment", lookupError);
  if (!picked) return { error: "invalidInput" };

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("installment_id", picked.installment_id)
    .gte("installment_no", scope === "all" ? 1 : picked.installment_no);
  if (error) return failed("deleting installments", error);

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
  const planMonth = monthStart(month.data as MonthKey);

  const upserts: { month: string; category_id: string; amount: number }[] = [];
  const removals: string[] = [];
  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith("plan:") || typeof raw !== "string") continue;
    const categoryId = key.slice("plan:".length);
    if (!z.uuid().safeParse(categoryId).success) return { error: "invalidInput" };
    const amount = raw.trim() === "" ? 0 : parseVndInput(raw);
    if (amount === null) return { error: "invalidAmount" };
    if (amount === 0) removals.push(categoryId);
    else upserts.push({ month: planMonth, category_id: categoryId, amount });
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
      .eq("month", planMonth)
      .in("category_id", removals);
    if (error) return failed("clearing plan rows", error);
  }

  refresh();
  return { ok: true };
}

/** Copies last month's plan into an empty month, so people don't retype it every month. */
export async function copyPreviousPlan(month: string): Promise<ActionState> {
  if (!isMonthKey(month)) return { error: "invalidInput" };
  const target = monthStart(month);
  const source = monthStart(shiftMonth(month, -1));

  const supabase = await createClient();
  const [previous, deleted] = await Promise.all([
    supabase.from("monthly_plans").select("category_id, amount").eq("month", source),
    supabase.from("categories").select("id").not("deleted_from", "is", null),
  ]);
  if (previous.error) return failed("reading previous plan", previous.error);
  if (deleted.error) return failed("reading deleted categories", deleted.error);

  // Deleted categories stay in last month's plan but must not come back.
  const deletedIds = new Set(deleted.data.map((c) => c.id));
  const rows = previous.data.filter((row) => !deletedIds.has(row.category_id));
  if (rows.length === 0) return { ok: true };

  const { error: insertError } = await supabase.from("monthly_plans").upsert(
    rows.map((row) => ({ ...row, month: target })),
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

const categoryEditSchema = z.object({
  id: z.uuid(),
  // Null keeps the current label (built-in categories then stay translated).
  name: z.string().trim().min(1).max(60).nullable(),
  icon: categorySchema.shape.icon,
  color: categorySchema.shape.color,
});

export async function updateCategory(input: z.input<typeof categoryEditSchema>): Promise<ActionState> {
  const parsed = categoryEditSchema.safeParse(input);
  if (!parsed.success) return { error: "invalidInput" };

  const { id, name, icon, color } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .update(name === null ? { icon, color } : { name, icon, color })
    .eq("id", id);
  if (error) return failed("updating category", error);

  refresh();
  return { ok: true };
}

/**
 * Deletes a category from this month on: its plans and transactions from this month
 * onward go too, earlier months keep them. See delete_category() in supabase/migrations.
 */
export async function deleteCategory(id: string): Promise<ActionState> {
  if (!z.uuid().safeParse(id).success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_category", { target: id });
  if (error) return failed("deleting category", error);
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

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/** Day the budget month starts on, e.g. payday. Only changes how dates are grouped; no data moves. */
export async function saveMonthStartDay(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const day = Number(formData.get("monthStartDay"));
  if (!isStartDay(day)) return { error: "invalidInput" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "invalidInput" };

  const { error } = await supabase.from("profiles").update({ month_start_day: day }).eq("id", user.id);
  if (error) return failed("saving month start day", error);

  refresh();
  return { ok: true };
}
