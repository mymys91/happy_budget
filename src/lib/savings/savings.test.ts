import { describe, expect, it } from "vitest";

import { buildGoalProgress, daysPastMaturity, fullMonthsPassed, monthsBetween, type SavingsGoal } from "./progress";

const goal: SavingsGoal = { id: "g", name: "Du lịch", target: 12_000_000, started_on: "2026-12-12", deadline: "2027-06-30", icon: "plane", color: "sky", archived: false, milestones: [] };

describe("savings progress", () => {
  it("counts months, a started month as a whole one", () => {
    expect(monthsBetween("2026-12-12", "2027-06-30")).toBe(7);
    expect(monthsBetween("2026-12-12", "2026-12-12")).toBe(0);
  });

  it("adds deposits and withdrawals and plans the monthly amount", () => {
    const p = buildGoalProgress(
      goal,
      [
        { id: "1", goal_id: "g", amount: 5_000_000, expected_interest: 0, occurred_on: "2026-11-01", matures_on: null, note: null, transaction_id: null },
        { id: "2", goal_id: "g", amount: -1_000_000, expected_interest: 0, occurred_on: "2026-11-20", matures_on: null, note: null, transaction_id: null },
        { id: "3", goal_id: "other", amount: 9_000_000, expected_interest: 0, occurred_on: "2026-11-20", matures_on: null, note: null, transaction_id: null },
      ],
      "2026-12-12",
    );
    expect(p.saved).toBe(4_000_000);
    expect(p.remaining).toBe(8_000_000);
    expect(p.ratio).toBeCloseTo(1 / 3);
    expect(p.monthsLeft).toBe(7);
    expect(p.perMonth).toBe(1_142_858);
    expect(p.entries).toHaveLength(2);
  });

  it("counts expected interest as saved money", () => {
    const p = buildGoalProgress(
      goal,
      [
        { id: "1", goal_id: "g", amount: 10_000_000, expected_interest: 500_000, occurred_on: "2026-11-01", matures_on: null, note: null, transaction_id: "t" },
        { id: "2", goal_id: "g", amount: -1_000_000, expected_interest: 0, occurred_on: "2026-11-20", matures_on: null, note: null, transaction_id: null },
        { id: "3", goal_id: "other", amount: 1_000_000, expected_interest: 90_000, occurred_on: "2026-11-20", matures_on: null, note: null, transaction_id: null },
      ],
      "2026-12-12",
    );
    expect(p.expectedInterest).toBe(500_000);
    expect(p.saved).toBe(9_500_000);
    expect(p.remaining).toBe(2_500_000);
  });

  it("counts the plan from the start date", () => {
    const plan = { ...goal, started_on: "2026-12-01", deadline: "2027-12-31" };
    const on = (today: string) => buildGoalProgress(plan, [], today);
    expect(on("2026-12-31")).toMatchObject({ totalMonths: 13, monthsLeft: 13 });
    expect(on("2027-01-01")).toMatchObject({ totalMonths: 13, monthsLeft: 12, perMonth: 1_000_000 });
    // Not started yet: the months before the start do not count.
    expect(buildGoalProgress({ ...plan, started_on: "2027-07-01" }, [], "2027-01-01")).toMatchObject({ totalMonths: 6, monthsLeft: 6 });
    expect(fullMonthsPassed("2026-12-15", "2027-01-14")).toBe(0);
    expect(fullMonthsPassed("2026-12-15", "2027-01-15")).toBe(1);
  });

  it("marks reached and overdue goals", () => {
    const reached = buildGoalProgress(goal, [{ id: "1", goal_id: "g", amount: 13_000_000, expected_interest: 0, occurred_on: "2026-11-01", matures_on: null, note: null, transaction_id: null }], "2026-12-12");
    expect(reached.reached).toBe(true);
    expect(reached.ratio).toBe(1);
    expect(reached.perMonth).toBe(0);

    const late = buildGoalProgress({ ...goal, deadline: "2026-10-01" }, [], "2026-12-12");
    expect(late.overdue).toBe(true);
    expect(late.monthsLeft).toBe(1);
  });

  it("flags a deposit only after its maturity date and lists it first", () => {
    const base = { goal_id: "g", amount: 1_000_000, expected_interest: 0, occurred_on: "2026-06-01", note: null, transaction_id: null };
    const p = buildGoalProgress(
      goal,
      [
        { ...base, id: "no-term", matures_on: null },
        { ...base, id: "today", matures_on: "2026-12-12" },
        { ...base, id: "past", matures_on: "2026-12-11" },
      ],
      "2026-12-12",
    );
    expect(p.maturedCount).toBe(1);
    expect(p.entries.map((e) => e.id)).toEqual(["past", "no-term", "today"]);
    expect(daysPastMaturity({ matures_on: "2026-11-30" }, "2026-12-12")).toBe(12);
  });
});
