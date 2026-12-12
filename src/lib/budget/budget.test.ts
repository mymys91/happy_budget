import { describe, expect, it } from "vitest";

import { activeOfKind, existsInMonth, plannableOfKind } from "./categories";
import { formatVnd, parseVndInput } from "./money";
import { currentMonthKey, isMonthKey, monthRange, resolveMonth, shiftMonth } from "./month";
import { incomeShare } from "./plan";
import { buildMonthReport, categoryStatus } from "./report";
import type { Category } from "./types";

describe("month helpers", () => {
  it("validates month keys", () => {
    expect(isMonthKey("2026-11")).toBe(true);
    expect(isMonthKey("2026-13")).toBe(false);
    expect(isMonthKey("2026-1")).toBe(false);
  });

  it("uses Vietnam time for the current month", () => {
    // 2026-11-30 18:00 UTC is already 1 December in Vietnam.
    expect(currentMonthKey(new Date("2026-11-30T18:00:00Z"))).toBe("2026-12");
  });

  it("falls back to the current month for bad input", () => {
    expect(resolveMonth("nope", new Date("2026-05-10T00:00:00Z"))).toBe("2026-05");
  });

  it("moves across years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("gives a half-open date range", () => {
    expect(monthRange("2026-12")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
  });
});

describe("money helpers", () => {
  it.each([
    ["1.500.000", 1500000],
    ["1,500,000", 1500000],
    ["250000 đ", 250000],
  ])("parses %j", (input, expected) => {
    expect(parseVndInput(input)).toBe(expected);
  });

  it("rejects empty or huge values", () => {
    expect(parseVndInput("abc")).toBeNull();
    expect(parseVndInput("9".repeat(20))).toBeNull();
  });

  it("formats VND without decimals", () => {
    expect(formatVnd(1500000).replace(/\s/g, " ")).toBe("1.500.000 ₫");
  });
});

function category(id: string, kind: Category["kind"]): Category {
  return { id, kind, preset: id, name: null, icon: "circle", color: "rose", sort_order: 0, archived: false, deleted_from: null };
}

describe("buildMonthReport", () => {
  const categories = [category("salary", "income"), category("food", "expense"), category("kids", "expense"), category("fun", "expense"), category("health", "expense")];

  const report = buildMonthReport(
    categories,
    [
      { category_id: "food", amount: 3_000_000 },
      { category_id: "kids", amount: 2_000_000 },
      { category_id: "health", amount: 1_000_000 },
    ],
    [
      { id: "1", category_id: "salary", amount: 20_000_000, occurred_on: "2026-11-01", note: null },
      { id: "2", category_id: "food", amount: 2_000_000, occurred_on: "2026-11-02", note: null },
      { id: "3", category_id: "food", amount: 1_500_000, occurred_on: "2026-11-03", note: null },
      { id: "4", category_id: "kids", amount: 1_700_000, occurred_on: "2026-11-04", note: null },
      { id: "5", category_id: "fun", amount: 400_000, occurred_on: "2026-11-05", note: null },
    ],
  );

  it("adds up income, expense and plan", () => {
    expect(report.income).toBe(20_000_000);
    expect(report.expense).toBe(5_600_000);
    expect(report.balance).toBe(14_400_000);
    expect(report.planned).toBe(6_000_000);
  });

  it("finds the overspent category", () => {
    expect(report.overspent.map((r) => r.category.id)).toEqual(["food"]);
    expect(report.overspent[0].remaining).toBe(-500_000);
  });

  it("sorts worst first and flags spending without a plan", () => {
    expect(report.rows.map((r) => [r.category.id, r.status])).toEqual([
      ["food", "over"],
      ["fun", "noPlan"],
      ["kids", "warning"],
      ["health", "ok"],
    ]);
    expect(report.unplannedSpending).toBe(400_000);
  });

  it("classifies status thresholds", () => {
    expect(categoryStatus(100, 79)).toBe("ok");
    expect(categoryStatus(100, 80)).toBe("warning");
    expect(categoryStatus(100, 100)).toBe("warning");
    expect(categoryStatus(100, 101)).toBe("over");
    expect(categoryStatus(0, 0)).toBe("ok");
  });
});

describe("deleted and hidden categories", () => {
  const food = category("food", "expense");
  const pets = { ...category("pets", "expense"), deleted_from: "2026-12-01" };
  const old = { ...category("old", "expense"), archived: true };
  const all = [food, pets, old];

  it("keeps a deleted category in the months before it was deleted", () => {
    expect(existsInMonth(pets, "2026-11")).toBe(true);
    expect(existsInMonth(pets, "2026-12")).toBe(false);
    expect(existsInMonth(pets, "2027-01")).toBe(false);
  });

  it("never offers deleted or hidden categories for new entries", () => {
    expect(activeOfKind(all, "expense").map((c) => c.id)).toEqual(["food"]);
  });

  it("shows past plans of deleted or hidden categories on the plan page", () => {
    const planned = new Set(["pets", "old"]);
    expect(plannableOfKind(all, "expense", "2026-11", planned).map((c) => c.id)).toEqual(["food", "pets", "old"]);
    expect(plannableOfKind(all, "expense", "2026-12", planned).map((c) => c.id)).toEqual(["food", "old"]);
    expect(plannableOfKind(all, "expense", "2026-11", new Set()).map((c) => c.id)).toEqual(["food"]);
  });
});

describe("incomeShare", () => {
  it("gives the percent of planned income with one decimal", () => {
    expect(incomeShare(3_000_000, 20_000_000)).toBe(15);
    expect(incomeShare(1_000_000, 30_000_000)).toBe(3.3);
  });

  it("is null when no income is planned", () => {
    expect(incomeShare(1_000_000, 0)).toBeNull();
  });
});
