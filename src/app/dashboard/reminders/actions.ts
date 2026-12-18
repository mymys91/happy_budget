"use server";

import { z } from "zod";

import { failed, invalid, isoDate, money, note, refresh, type ActionState } from "@/lib/action-helpers";
import { CATEGORY_COLORS } from "@/lib/budget/categories";
import { todayIso } from "@/lib/budget/month";
import { REMINDER_ICONS } from "@/lib/reminders/icons";
import { INTERVAL_UNITS, addInterval, nextDueAfter, type Reminder } from "@/lib/reminders/schedule";
import { createClient } from "@/lib/supabase/server";

/** Recurring expense reminders. Row Level Security keeps every row the user's own. */

const optionalDate = z.union([isoDate, z.literal("")]).transform((v) => v || null);
const optionalMoney = z.union([z.literal(""), money]).transform((v) => (v === "" ? null : v));
const optionalCategory = z.union([z.uuid(), z.literal("")]).transform((v) => v || null);

const reminderSchema = z.object({
  name: z.string().trim().min(1).max(60),
  intervalCount: z.coerce.number().int().min(1).max(120),
  intervalUnit: z.enum(INTERVAL_UNITS),
  lastDoneOn: optionalDate,
  nextDueOn: optionalDate,
  amount: optionalMoney,
  categoryId: optionalCategory,
  icon: z.string().refine((v) => v in REMINDER_ICONS),
  color: z.string().refine((v) => v in CATEGORY_COLORS),
  note,
});

/**
 * Form fields -> table columns. When no next date is typed it is worked out:
 * last done + interval, or today when the reminder was never done.
 */
function toRow(data: z.infer<typeof reminderSchema>) {
  const nextDueOn =
    data.nextDueOn ?? (data.lastDoneOn ? addInterval(data.lastDoneOn, data.intervalCount, data.intervalUnit) : todayIso());
  return {
    name: data.name,
    interval_count: data.intervalCount,
    interval_unit: data.intervalUnit,
    last_done_on: data.lastDoneOn,
    next_due_on: nextDueOn,
    amount: data.amount,
    category_id: data.categoryId,
    icon: data.icon,
    color: data.color,
    note: data.note,
  };
}

export async function addReminder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = reminderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const supabase = await createClient();
  const { error } = await supabase.from("reminders").insert(toRow(parsed.data));
  if (error) return failed("adding reminder", error);

  refresh();
  return { ok: true };
}

export async function updateReminder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = reminderSchema.extend({ reminderId: z.uuid() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const supabase = await createClient();
  const { error } = await supabase.from("reminders").update(toRow(parsed.data)).eq("id", parsed.data.reminderId);
  if (error) return failed("updating reminder", error);

  refresh();
  return { ok: true };
}

export async function deleteReminder(id: string): Promise<ActionState> {
  if (!z.uuid().safeParse(id).success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase.from("reminders").delete().eq("id", id);
  if (error) return failed("deleting reminder", error);
  refresh();
  return { ok: true };
}

const completeSchema = z
  .object({
    reminderId: z.uuid(),
    doneOn: isoDate,
    logExpense: z.literal("on").optional(),
    amount: optionalMoney,
    categoryId: optionalCategory,
  })
  // Logging the expense needs both an amount and a category.
  .refine((d) => !d.logExpense || (d.amount !== null && d.categoryId !== null), { message: "invalidAmount" });

/** "Done": moves the reminder to its next date and, if asked, logs the expense in Thu chi. */
export async function completeReminder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = completeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const d = parsed.data;
  const supabase = await createClient();
  const { data: reminder, error: readError } = await supabase
    .from("reminders")
    .select("name, interval_count, interval_unit")
    .eq("id", d.reminderId)
    .single();
  if (readError) return failed("reading reminder", readError);

  const { error } = await supabase.rpc("complete_reminder", {
    p_reminder_id: d.reminderId,
    p_done_on: d.doneOn,
    p_next_due_on: nextDueAfter(reminder as Pick<Reminder, "interval_count" | "interval_unit">, d.doneOn),
    p_amount: d.logExpense ? d.amount : null,
    p_category_id: d.logExpense ? d.categoryId : null,
    // The expense note says what it was for, e.g. "Thay nhớt xe".
    p_note: d.logExpense ? reminder.name : null,
  });
  if (error) return failed("completing reminder", error);

  refresh();
  return { ok: true };
}
