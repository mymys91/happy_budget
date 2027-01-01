"use server";

import { z } from "zod";

import { failed, invalid, isoDate, money, note, optionalMoney, refresh, type ActionState } from "@/lib/action-helpers";
import { CATEGORY_COLORS } from "@/lib/budget/categories";
import { GOAL_ICONS } from "@/lib/savings/icons";
import { createClient } from "@/lib/supabase/server";

/** Savings goals. Row Level Security and the database foreign keys keep every row the user's own. */

const goalFields = z.object({
  name: z.string().trim().min(1).max(60),
  target: money,
  started_on: isoDate,
  deadline: z.union([isoDate, z.literal("")]).transform((v) => v || null),
  icon: z.string().refine((v) => v in GOAL_ICONS),
  color: z.string().refine((v) => v in CATEGORY_COLORS),
});

const deadlineAfterStart = [
  (g: { started_on: string; deadline: string | null }) => g.deadline === null || g.deadline > g.started_on,
  { message: "invalidDeadline" },
] as const;

const goalSchema = goalFields.refine(...deadlineAfterStart);

export async function addGoal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = goalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const supabase = await createClient();
  const { error } = await supabase.from("savings_goals").insert(parsed.data);
  if (error) return failed("adding savings goal", error);

  refresh();
  return { ok: true };
}

const goalEditSchema = goalFields.extend({ goalId: z.uuid() }).refine(...deadlineAfterStart);

/** Changes a goal's name, target, start date, deadline, icon or color. Its saved money is untouched. */
export async function updateGoal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = goalEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { goalId, ...fields } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("savings_goals").update(fields).eq("id", goalId);
  if (error) return failed("updating savings goal", error);

  refresh();
  return { ok: true };
}

export async function setGoalArchived(id: string, archived: boolean): Promise<ActionState> {
  if (!z.uuid().safeParse(id).success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase.from("savings_goals").update({ archived }).eq("id", id);
  if (error) return failed("archiving savings goal", error);
  refresh();
  return { ok: true };
}

const entryFields = z.object({
  goalId: z.uuid(),
  direction: z.enum(["in", "out"]),
  amount: money,
  expectedInterest: optionalMoney,
  occurredOn: isoDate,
  maturesOn: z.union([isoDate, z.literal("")]).default("").transform((v) => v || null),
  note,
});

/** A deposit matures after the day it was made. */
const maturesAfterDeposit = [
  (e: { occurredOn: string; maturesOn: string | null }) => e.maturesOn === null || e.maturesOn > e.occurredOn,
  { message: "invalidMaturity" },
] as const;

const entrySchema = entryFields.refine(...maturesAfterDeposit);

/** Adds money to a goal ("in") or records money taken out of it ("out"). */
export async function addSavingsEntry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = entrySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { goalId, direction, amount, expectedInterest, occurredOn, maturesOn, note: entryNote } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("savings_entries").insert({
    goal_id: goalId,
    amount: direction === "in" ? amount : -amount,
    expected_interest: direction === "in" ? expectedInterest : 0,
    matures_on: direction === "in" ? maturesOn : null,
    occurred_on: occurredOn,
    note: entryNote,
  });
  if (error) return failed("adding savings entry", error);

  refresh();
  return { ok: true };
}

const entryEditSchema = entryFields.omit({ goalId: true }).extend({ entryId: z.uuid() }).refine(...maturesAfterDeposit);

/** Edits an entry. An entry paid by an expense updates that expense too, except the interest and maturity date (see update_savings_entry()). */
export async function updateSavingsEntry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = entryEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { entryId, direction, amount, expectedInterest, occurredOn, maturesOn, note: entryNote } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_savings_entry", {
    p_entry_id: entryId,
    p_amount: direction === "in" ? amount : -amount,
    p_occurred_on: occurredOn,
    p_note: entryNote,
    p_expected_interest: direction === "in" ? expectedInterest : 0,
    p_matures_on: direction === "in" ? maturesOn : null,
  });
  if (error) return failed("updating savings entry", error);

  refresh();
  return { ok: true };
}

export async function deleteSavingsEntry(id: string): Promise<ActionState> {
  if (!z.uuid().safeParse(id).success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase.from("savings_entries").delete().eq("id", id);
  if (error) return failed("deleting savings entry", error);
  refresh();
  return { ok: true };
}
