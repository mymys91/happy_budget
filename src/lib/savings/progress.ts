/** Rows as they come from Supabase. Money is whole VND. */
export type SavingsGoal = {
  id: string;
  name: string;
  target: number;
  deadline: string | null; // YYYY-MM-DD
  icon: string;
  color: string;
  archived: boolean;
};

export type SavingsEntry = {
  id: string;
  goal_id: string;
  amount: number; // positive = saved, negative = taken out
  /** Interest the user expects on this deposit. 0 for withdrawals. Never part of the linked expense. */
  expected_interest: number;
  occurred_on: string;
  note: string | null;
  /** Set when an expense in Income & expenses paid into the goal. */
  transaction_id: string | null;
};

export type GoalProgress = {
  goal: SavingsGoal;
  /** Deposits minus withdrawals, plus expected interest. */
  saved: number;
  /** The expected interest included in `saved`. */
  expectedInterest: number;
  remaining: number;
  /** saved / target, capped between 0 and 1. */
  ratio: number;
  reached: boolean;
  /** Whole months from today until the deadline (at least 1), or null without a deadline. */
  monthsLeft: number | null;
  /** How much to save each month to reach the target by the deadline, or null. */
  perMonth: number | null;
  /** True when the deadline has passed and the goal is not reached. */
  overdue: boolean;
  entries: SavingsEntry[];
};

export function buildGoalProgress(goal: SavingsGoal, entries: SavingsEntry[], today: string): GoalProgress {
  const own = entries.filter((e) => e.goal_id === goal.id);
  const expectedInterest = own.reduce((sum, e) => sum + e.expected_interest, 0);
  const saved = own.reduce((sum, e) => sum + e.amount, 0) + expectedInterest;
  const remaining = Math.max(goal.target - saved, 0);
  const reached = saved >= goal.target;

  let monthsLeft: number | null = null;
  let perMonth: number | null = null;
  let overdue = false;
  if (goal.deadline) {
    const months = monthsBetween(today, goal.deadline);
    overdue = goal.deadline < today && !reached;
    monthsLeft = Math.max(months, 1);
    perMonth = reached ? 0 : Math.ceil(remaining / monthsLeft);
  }

  return {
    goal,
    saved,
    expectedInterest,
    remaining,
    ratio: Math.min(Math.max(saved / goal.target, 0), 1),
    reached,
    monthsLeft,
    perMonth,
    overdue,
    entries: own,
  };
}

/** Calendar months from one date to another, counting a started month as a whole one. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm) + (td > fd ? 1 : 0);
}
