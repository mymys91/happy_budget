"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { failed, invalid, isoDate, money, note, optionalMoney, refresh, type ActionState } from "@/lib/action-helpers";
import { CATEGORY_COLORS } from "@/lib/budget/categories";
import { MAX_AMOUNT } from "@/lib/budget/money";
import { GOAL_ICONS } from "@/lib/savings/icons";
import { MAX_MILESTONES, milestonesTotal } from "@/lib/savings/milestones";
import type { ImportGoal } from "@/lib/savings/transfer";
import { createClient } from "@/lib/supabase/server";

/** Savings goals. Row Level Security and the database foreign keys keep every row the user's own. */

const vnd = z.int().min(0).max(MAX_AMOUNT);

const milestoneList = z
  .array(z.object({ name: z.string().trim().max(60), amount: vnd.positive("invalidAmount"), deadline: isoDate.nullable() }))
  .max(MAX_MILESTONES);

/** The form posts the milestones as JSON. */
const milestonesField = z
  .string()
  .transform((value, ctx): unknown => {
    try {
      return JSON.parse(value);
    } catch {
      ctx.addIssue({ code: "custom", message: "invalidInput" });
      return z.NEVER;
    }
  })
  .pipe(milestoneList);

const goalFields = z.object({
  name: z.string().trim().min(1).max(60),
  /** Not posted when the goal has milestones: then it is their sum (see withTarget). */
  target: optionalMoney,
  milestones: milestonesField,
  started_on: isoDate,
  deadline: z.union([isoDate, z.literal("")]).transform((v) => v || null),
  icon: z.string().refine((v) => v in GOAL_ICONS),
  color: z.string().refine((v) => v in CATEGORY_COLORS),
});

const deadlineAfterStart = [
  (g: { started_on: string; deadline: string | null }) => g.deadline === null || g.deadline > g.started_on,
  { message: "invalidDeadline" },
] as const;

const hasTarget = [
  (g: { target: number; milestones: unknown[] }) => g.target > 0 || g.milestones.length > 0,
  { message: "invalidAmount" },
] as const;

/** Keeps savings_goals.target equal to the sum of the milestones. */
function withTarget<Goal extends { target: number; milestones: { amount: number }[] }>(goal: Goal): Goal {
  return goal.milestones.length > 0 ? { ...goal, target: milestonesTotal(goal.milestones) } : goal;
}

const goalSchema = goalFields.refine(...deadlineAfterStart).refine(...hasTarget);

export async function addGoal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = goalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const supabase = await createClient();
  const { error } = await supabase.from("savings_goals").insert(withTarget(parsed.data));
  if (error) return failed("adding savings goal", error);

  refresh();
  return { ok: true };
}

const goalEditSchema = goalFields.extend({ goalId: z.uuid() }).refine(...deadlineAfterStart).refine(...hasTarget);

/** Changes a goal's name, target or milestones, start date, deadline, icon or color. Its saved money is untouched. */
export async function updateGoal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = goalEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { goalId, ...fields } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("savings_goals").update(withTarget(fields)).eq("id", goalId);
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

const renewSchema = z
  .object({
    entryId: z.uuid(),
    maturedOn: isoDate,
    interestReceived: optionalMoney,
    expectedInterest: optionalMoney,
    maturesOn: entryFields.shape.maturesOn,
    note,
  })
  .refine((r) => r.maturesOn === null || r.maturesOn > r.maturedOn, { message: "invalidMaturity" });

/** A deposit matured: saves the interest received as its own entry and starts the next term (see renew_savings_entry()). */
export async function renewSavingsEntry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = renewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { entryId, maturedOn, interestReceived, expectedInterest, maturesOn, note: entryNote } = parsed.data;
  const t = await getTranslations("savings.renew");
  const supabase = await createClient();
  const { error } = await supabase.rpc("renew_savings_entry", {
    p_entry_id: entryId,
    p_matured_on: maturedOn,
    p_interest_received: interestReceived,
    p_interest_note: (entryNote ? t("interestNoteFor", { note: entryNote }) : t("interestNote")).slice(0, 200),
    p_expected_interest: expectedInterest,
    p_matures_on: maturesOn,
  });
  if (error) return failed("renewing savings entry", error);

  refresh();
  return { ok: true };
}

const mergeSchema = z.object({ goalIds: z.array(z.uuid()).min(2), name: goalFields.shape.name });

/** Turns goals into the milestones of one new goal, in the order given (see merge_savings_goals()). */
export async function mergeGoals(goalIds: string[], name: string): Promise<ActionState> {
  const parsed = mergeSchema.safeParse({ goalIds, name });
  if (!parsed.success) return invalid(parsed.error.issues);

  const supabase = await createClient();
  const { error } = await supabase.rpc("merge_savings_goals", { p_goal_ids: parsed.data.goalIds, p_name: parsed.data.name });
  if (error) return failed("merging savings goals", error);

  refresh();
  return { ok: true };
}

const importEntry = z
  .object({
    amount: z.int().min(-MAX_AMOUNT).max(MAX_AMOUNT).refine((v) => v !== 0),
    expected_interest: vnd,
    occurred_on: isoDate,
    matures_on: isoDate.nullable(),
    note: z.string().max(200).nullable(),
  })
  .refine((e) => e.amount > 0 || (e.expected_interest === 0 && e.matures_on === null));

const importSchema = z
  .array(
    goalFields
      .omit({ milestones: true })
      .extend({
        target: vnd,
        deadline: isoDate.nullable(),
        archived: z.boolean(),
        milestones: milestoneList,
        entries: z.array(importEntry).max(5000),
      })
      .refine(...deadlineAfterStart)
      .refine(...hasTarget),
  )
  .min(1)
  .max(200);

/** Adds goals read from an Excel file by parseSavingsFile(), all or nothing. */
export async function importGoals(goals: ImportGoal[]): Promise<ActionState> {
  const parsed = importSchema.safeParse(goals);
  if (!parsed.success) return invalid(parsed.error.issues);

  const supabase = await createClient();
  const { error } = await supabase.rpc("import_savings_goals", { p_goals: parsed.data.map(withTarget) });
  if (error) return failed("importing savings goals", error);

  refresh();
  return { ok: true };
}
