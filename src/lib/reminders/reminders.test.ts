import { describe, expect, it } from "vitest";

import { addInterval, calendarDays, dueDatesInRange, dueStatus, nextDueAfter, type Reminder } from "./schedule";

const reminder: Reminder = {
  id: "r",
  name: "Thay nhớt",
  icon: "bike",
  color: "sky",
  interval_count: 1,
  interval_unit: "month",
  next_due_on: "2027-01-31",
  last_done_on: null,
  amount: 120_000,
  category_id: null,
  note: null,
};

describe("reminder schedule", () => {
  it("adds days, weeks, months and years", () => {
    expect(addInterval("2026-12-18", 10, "day")).toBe("2026-12-28");
    expect(addInterval("2026-12-28", 2, "week")).toBe("2027-01-11");
    expect(addInterval("2026-12-18", 3, "month")).toBe("2027-03-18");
    expect(addInterval("2026-12-18", 1, "year")).toBe("2027-12-18");
  });

  it("clamps the day to the end of shorter months", () => {
    expect(addInterval("2027-01-31", 1, "month")).toBe("2027-02-28");
    expect(addInterval("2028-01-31", 1, "month")).toBe("2028-02-29");
    expect(addInterval("2028-02-29", 1, "year")).toBe("2029-02-28");
  });

  it("counts the next due date from the day it was done", () => {
    expect(nextDueAfter({ interval_count: 6, interval_unit: "month" }, "2026-12-20")).toBe("2027-06-20");
  });

  it("lists due dates in a range without drifting", () => {
    expect(dueDatesInRange(reminder, "2027-01-01", "2027-05-01")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(dueDatesInRange(reminder, "2026-12-01", "2027-01-01")).toEqual([]);
    expect(dueDatesInRange({ ...reminder, interval_unit: "week", next_due_on: "2027-01-01" }, "2027-01-01", "2027-01-20")).toEqual([
      "2027-01-01",
      "2027-01-08",
      "2027-01-15",
    ]);
  });

  it("tells overdue, today, soon and later apart", () => {
    expect(dueStatus({ next_due_on: "2026-12-15" }, "2026-12-18")).toEqual({ days: -3, status: "overdue" });
    expect(dueStatus({ next_due_on: "2026-12-18" }, "2026-12-18")).toEqual({ days: 0, status: "today" });
    expect(dueStatus({ next_due_on: "2026-12-25" }, "2026-12-18")).toEqual({ days: 7, status: "soon" });
    expect(dueStatus({ next_due_on: "2027-01-18" }, "2026-12-18")).toEqual({ days: 31, status: "later" });
  });

  it("builds a Monday-first month grid", () => {
    const days = calendarDays("2027-02");
    // 1 Feb 2027 is a Monday and February 2027 has 28 days: exactly 4 weeks.
    expect(days).toHaveLength(28);
    expect(days[0]).toEqual({ date: "2027-02-01", inMonth: true });
    const dec = calendarDays("2026-12");
    // 1 Dec 2026 is a Tuesday, so the grid starts on Monday 30 Nov.
    expect(dec[0]).toEqual({ date: "2026-11-30", inMonth: false });
    expect(dec.length % 7).toBe(0);
  });
});
