/** One step of a goal, stored in savings_goals.milestones in order. The goal's target is their sum. */
export type Milestone = {
  /** Empty = shown as "Milestone 1", "Milestone 2"… */
  name: string;
  /** What this step adds on top of the ones before it, in whole VND. */
  amount: number;
  deadline: string | null; // YYYY-MM-DD
};

export const MAX_MILESTONES = 50;

export type MilestoneProgress = Milestone & {
  /** Money that reached this step, between 0 and amount. */
  filled: number;
  /** Total the goal must hold to finish this step: this amount plus all earlier ones. */
  totalNeeded: number;
  status: "done" | "current" | "next";
  overdue: boolean;
};

/** Pours the goal's money into its milestones in order: what one step does not need flows into the next. */
export function fillMilestones(milestones: Milestone[], saved: number, today: string): MilestoneProgress[] {
  let before = 0;
  let currentFound = false;
  return milestones.map((m) => {
    const filled = Math.min(Math.max(saved - before, 0), m.amount);
    before += m.amount;
    const done = filled >= m.amount;
    const status = done ? "done" : currentFound ? "next" : "current";
    if (!done) currentFound = true;
    return { ...m, filled, totalNeeded: before, status, overdue: !done && m.deadline !== null && m.deadline < today };
  });
}

export function milestonesTotal(milestones: Pick<Milestone, "amount">[]): number {
  return milestones.reduce((sum, m) => sum + m.amount, 0);
}
