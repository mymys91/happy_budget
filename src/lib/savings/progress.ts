import { daysBetween } from "@/lib/reminders/schedule";

import { fillMilestones, type Milestone, type MilestoneProgress } from "./milestones";

/** Rows as they come from Supabase. Money is whole VND. */
export type SavingsGoal = {
  id: string;
  name: string;
  target: number;
  started_on: string; // YYYY-MM-DD
  deadline: string | null; // YYYY-MM-DD
  icon: string;
  color: string;
  archived: boolean;
  /** Empty for a plain goal. Otherwise target is the sum of their amounts. */
  milestones: Milestone[];
};

export type SavingsEntry = {
  id: string;
  goal_id: string;
  amount: number; // positive = saved, negative = taken out
  /** Interest the user expects on this deposit. 0 for withdrawals. Never part of the linked expense. */
  expected_interest: number;
  occurred_on: string;
  /** When the deposit matures (YYYY-MM-DD), if the user set it. */
  matures_on: string | null;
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
  /** Months in the whole plan, from the start date to the deadline (at least 1), or null without a deadline. */
  totalMonths: number | null;
  /** Months of the plan still ahead, the current one included (at least 1), or null without a deadline. */
  monthsLeft: number | null;
  /** How much to save each month to reach the target by the deadline, or null. */
  perMonth: number | null;
  /** True when the deadline has passed and the goal is not reached. */
  overdue: boolean;
  /** The goal's milestones with the money that reached each one. */
  milestones: MilestoneProgress[];
  /** Deposits past their maturity date, waiting for the user to update them. */
  maturedCount: number;
  /** Matured deposits first, otherwise in the order given. */
  entries: SavingsEntry[];
};

/** Whole days since the deposit matured. 0 when it matures today or later, or has no maturity date. */
export function daysPastMaturity(entry: Pick<SavingsEntry, "matures_on">, today: string): number {
  return entry.matures_on ? Math.max(daysBetween(entry.matures_on, today), 0) : 0;
}

export function buildGoalProgress(goal: SavingsGoal, entries: SavingsEntry[], today: string): GoalProgress {
  const own = entries.filter((e) => e.goal_id === goal.id);
  const expectedInterest = own.reduce((sum, e) => sum + e.expected_interest, 0);
  const saved = own.reduce((sum, e) => sum + e.amount, 0) + expectedInterest;
  const remaining = Math.max(goal.target - saved, 0);
  const reached = saved >= goal.target;

  const matured = own.filter((e) => daysPastMaturity(e, today) > 0);
  const others = own.filter((e) => daysPastMaturity(e, today) === 0);

  let totalMonths: number | null = null;
  let monthsLeft: number | null = null;
  let perMonth: number | null = null;
  let overdue = false;
  if (goal.deadline) {
    overdue = goal.deadline < today && !reached;
    totalMonths = Math.max(monthsBetween(goal.started_on, goal.deadline), 1);
    monthsLeft = Math.max(totalMonths - fullMonthsPassed(goal.started_on, today), 1);
    perMonth = reached ? 0 : Math.ceil(remaining / monthsLeft);
  }

  return {
    goal,
    saved,
    expectedInterest,
    remaining,
    ratio: Math.min(Math.max(saved / goal.target, 0), 1),
    reached,
    totalMonths,
    monthsLeft,
    perMonth,
    overdue,
    milestones: fillMilestones(goal.milestones, saved, today),
    maturedCount: matured.length,
    entries: [...matured, ...others],
  };
}

/** Calendar months from one date to another, counting a started month as a whole one. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm) + (td > fd ? 1 : 0);
}

/** Complete months since a start date. 0 while the first month is running or before the start. */
export function fullMonthsPassed(startedOn: string, today: string): number {
  const [sy, sm, sd] = startedOn.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return Math.max((ty - sy) * 12 + (tm - sm) - (td < sd ? 1 : 0), 0);
}
