import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { Reminder } from "./schedule";

/** The user's reminders, soonest due first. */
export async function loadReminders(): Promise<Reminder[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reminders")
    .select("id, name, icon, color, interval_count, interval_unit, next_due_on, last_done_on, amount, category_id, note")
    .order("next_due_on")
    .order("created_at");
  if (error) throw new Error(`[reminders] loading reminders failed: ${error.message}`);
  return data as Reminder[];
}

/**
 * Reminders due on or before `lastDay` (overdue ones included), for the overview card.
 * The overview must keep working if this fails (e.g. the reminders migration was not run yet),
 * so the error is logged and the card is simply left out.
 */
export async function loadDueSoon(lastDay: string): Promise<Reminder[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reminders")
    .select("id, name, icon, color, interval_count, interval_unit, next_due_on, last_done_on, amount, category_id, note")
    .lte("next_due_on", lastDay)
    .order("next_due_on")
    .limit(5);
  if (error) {
    console.error("[reminders] loading due-soon reminders failed", error);
    return [];
  }
  return data as Reminder[];
}
