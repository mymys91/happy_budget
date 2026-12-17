import { describe, expect, it } from "vitest";

import { activeOfKind, existsInMonth, plannableOfKind } from "./categories";
import { encodeLink, parseLink } from "./links";
import { formatVnd, parseVndInput } from "./money";
import {
  currentMonthKey,
  defaultEntryDate,
  isMonthKey,
  isStartDay,
  monthKeyOf,
  monthStart,
  periodLastDay,
  periodRange,
  resolveMonth,
  shiftMonth,
} from "./month";
import { incomeShare } from "./plan";
import { buildMonthReport, categoryStatus } from "./report";
import { buildSpendingTrend, niceMax, trendMonths } from "./trend";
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
    expect(resolveMonth("nope", 1, new Date("2026-05-10T00:00:00Z"))).toBe("2026-05");
  });

  it("moves across years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("gives a half-open date range", () => {
    expect(periodRange("2026-12")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
    expect(monthStart("2026-12")).toBe("2026-12-01");
  });
});

describe("budget months that start on payday", () => {
  const dec12 = new Date("2026-12-12T05:00:00Z");
  const dec19 = new Date("2026-12-19T05:00:00Z");

  it("covers the start day to the day before it next month", () => {
    expect(periodRange("2026-12", 19)).toEqual({ start: "2026-12-19", end: "2027-01-19" });
    expect(periodLastDay("2026-12", 19)).toBe("2027-01-18");
    expect(periodLastDay("2026-02", 1)).toBe("2026-02-28");
  });

  it("stays in last month's budget month before payday", () => {
    expect(currentMonthKey(dec12, 19)).toBe("2026-11");
    expect(currentMonthKey(dec19, 19)).toBe("2026-12");
    expect(resolveMonth(undefined, 19, dec12)).toBe("2026-11");
  });

  it("finds the budget month of any date", () => {
    expect(monthKeyOf("2027-01-05", 19)).toBe("2026-12");
    expect(monthKeyOf("2026-12-19", 19)).toBe("2026-12");
    expect(monthKeyOf("2026-12-05")).toBe("2026-12");
  });

  it("defaults new entries to today, or to the start of another month", () => {
    expect(defaultEntryDate("2026-11", 19, dec12)).toBe("2026-12-12");
    expect(defaultEntryDate("2026-10", 19, dec12)).toBe("2026-10-19");
  });

  it("accepts start days 1 to 28 only", () => {
    expect([1, 19, 28].every(isStartDay)).toBe(true);
    expect([0, 29, 1.5, "5"].some(isStartDay)).toBe(false);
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

describe("expense links", () => {
  it("round-trips goals and investments", () => {
    expect(parseLink(encodeLink({ kind: "goal", goalId: "g1" }))).toEqual({ kind: "goal", goalId: "g1" });
    expect(parseLink(encodeLink({ kind: "invest", asset: "crypto", company: "BTC" }))).toEqual({ kind: "invest", asset: "crypto", company: "BTC" });
    expect(parseLink("invest:other:Quỹ: hưu trí")).toEqual({ kind: "invest", asset: "other", company: "Quỹ: hưu trí" });
  });

  it("treats empty as no link and rejects junk", () => {
    expect(parseLink("")).toBe("none");
    expect(parseLink("invest:bond:X")).toBeNull();
    expect(parseLink("goal:")).toBeNull();
    expect(parseLink("hello")).toBeNull();
  });
});

describe("spending trend", () => {
  const cat = (id: string, kind: Category["kind"], deleted_from: string | null = null): Category => ({
    id,
    kind,
    preset: null,
    name: id,
    icon: "circle",
    color: "gray",
    sort_order: 0,
    archived: false,
    deleted_from,
  });
  const categories = [cat("food", "expense"), cat("kids", "expense"), cat("old", "expense", "2026-11-01"), cat("salary", "income")];

  it("lists the months ending with the picked one", () => {
    expect(trendMonths("2027-02", 3)).toEqual(["2026-12", "2027-01", "2027-02"]);
  });

  it("sums expenses and plans per budget month, honoring the start day", () => {
    const trend = buildSpendingTrend({
      months: ["2026-10", "2026-11"],
      startDay: 10,
      categories,
      plans: [
        { category_id: "food", amount: 500, month: "2026-10-01" },
        { category_id: "food", amount: 600, month: "2026-11-01" },
      ],
      transactions: [
        { category_id: "food", amount: 100, occurred_on: "2026-10-10" },
        { category_id: "food", amount: 50, occurred_on: "2026-11-09" }, // still October (starts on the 10th)
        { category_id: "kids", amount: 300, occurred_on: "2026-11-15" },
        { category_id: "salary", amount: 9999, occurred_on: "2026-11-15" }, // income never counts
        { category_id: "food", amount: 70, occurred_on: "2026-09-30" }, // before the range
      ],
    });
    expect(trend.points).toEqual([
      { month: "2026-10", spent: 150, planned: 500 },
      { month: "2026-11", spent: 300, planned: 600 },
    ]);
    expect(trend.average).toBe(225);
    expect(trend.change).toBe(1);
    expect(trend.categories.map((c) => c.id)).toEqual(["kids", "food"]);
  });

  it("drops a deleted category from the month it was deleted", () => {
    const trend = buildSpendingTrend({
      months: ["2026-10", "2026-11"],
      startDay: 1,
      categories,
      plans: [],
      transactions: [
        { category_id: "old", amount: 100, occurred_on: "2026-10-05" },
        { category_id: "old", amount: 100, occurred_on: "2026-11-05" },
      ],
    });
    expect(trend.points.map((p) => p.spent)).toEqual([100, 0]);
    expect(trend.change).toBe(-1);
  });

  it("can show one category only", () => {
    const trend = buildSpendingTrend({
      months: ["2026-11"],
      startDay: 1,
      categories,
      plans: [
        { category_id: "food", amount: 500, month: "2026-11-01" },
        { category_id: "kids", amount: 200, month: "2026-11-01" },
      ],
      transactions: [
        { category_id: "food", amount: 100, occurred_on: "2026-11-05" },
        { category_id: "kids", amount: 300, occurred_on: "2026-11-05" },
      ],
      categoryId: "kids",
    });
    expect(trend.points).toEqual([{ month: "2026-11", spent: 300, planned: 200 }]);
    expect(trend.change).toBeNull();
    expect(trend.categories).toHaveLength(2);
  });

  it("rounds the chart top to a friendly number", () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(3_200_000)).toBe(4_000_000);
    expect(niceMax(10_150_000)).toBe(12_000_000);
    expect(niceMax(17_000_000)).toBe(20_000_000);
    expect(niceMax(5_000_000)).toBe(5_000_000);
  });
});

describe("CSV export", async () => {
  const { toCsv } = await import("@/lib/export/csv");

  it("adds a BOM, quotes only where needed and uses CRLF", () => {
    const csv = toCsv(["date", "note", "amount"], [["2026-12-12", 'Ăn "phở", trà đá', 50000], ["2026-12-13", null, 1]]);
    expect(csv).toBe('﻿date,note,amount\r\n2026-12-12,"Ăn ""phở"", trà đá",50000\r\n2026-12-13,,1\r\n');
  });
});
