import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { SavingsEntry, SavingsGoal } from "./progress";

export async function loadSavings(): Promise<{ goals: SavingsGoal[]; entries: SavingsEntry[] }> {
  const supabase = await createClient();
  const [goals, entries] = await Promise.all([
    supabase
      .from("savings_goals")
      .select("id, name, target, started_on, deadline, icon, color, archived, milestones")
      .order("archived")
      .order("created_at"),
    supabase
      .from("savings_entries")
      .select("id, goal_id, amount, expected_interest, occurred_on, matures_on, note, transaction_id")
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);
  if (goals.error) throw new Error(`[savings] loading goals failed: ${goals.error.message}`);
  if (entries.error) throw new Error(`[savings] loading entries failed: ${entries.error.message}`);
  return { goals: goals.data, entries: entries.data };
}
