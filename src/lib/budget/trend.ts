import { existsInMonth } from "./categories";
import { monthKeyOf, shiftMonth, type MonthKey } from "./month";
import type { Category } from "./types";

/** Month ranges people can pick on the spending trend chart. */
export const TREND_RANGES = [6, 12] as const;
export type TrendRange = (typeof TREND_RANGES)[number];

export function resolveTrendRange(value: unknown): TrendRange {
  return Number(value) === 12 ? 12 : 6;
}

/** A plan row with its month, as loaded for several months at once. */
export type TrendPlan = { category_id: string; amount: number; month: string /* YYYY-MM-01 */ };
/** The slice of a transaction the trend needs. */
export type TrendTransaction = { category_id: string; amount: number; occurred_on: string };

export type TrendPoint = {
  month: MonthKey;
  spent: number;
  /** Planned spending that month, or 0 when there was no plan. */
  planned: number;
};

export type SpendingTrend = {
  points: TrendPoint[];
  /** Average spending over the months that had any spending. */
  average: number;
  /** Change of the last month against the month before, e.g. 0.12 = +12%. Null when it can't be compared. */
  change: number | null;
  /** Expense categories with spending in the range, biggest first. Used for the category filter. */
  categories: Category[];
};

/** The months a trend shows, oldest first, ending with (and including) `last`. */
export function trendMonths(last: MonthKey, count: number): MonthKey[] {
  return Array.from({ length: count }, (_, i) => shiftMonth(last, i - count + 1));
}

/**
 * Monthly spending (and plan) for a run of budget months.
 * Only expense categories count, and a soft-deleted category only counts in the months before it was deleted.
 * With `categoryId`, only that category is counted.
 */
export function buildSpendingTrend({
  months,
  startDay,
  categories,
  plans,
  transactions,
  categoryId,
}: {
  months: MonthKey[];
  startDay: number;
  categories: Category[];
  plans: TrendPlan[];
  transactions: TrendTransaction[];
  categoryId?: string | null;
}): SpendingTrend {
  const expenseById = new Map(categories.filter((c) => c.kind === "expense").map((c) => [c.id, c]));
  /** Spending in a category that is gone in that month never counts (normally it was already removed). */
  const existsIn = (id: string, month: MonthKey) => {
    const category = expenseById.get(id);
    return !!category && existsInMonth(category, month);
  };
  const counts = (id: string, month: MonthKey) => existsIn(id, month) && (!categoryId || id === categoryId);

  const points = new Map<MonthKey, TrendPoint>(months.map((month) => [month, { month, spent: 0, planned: 0 }]));
  const spentByCategory = new Map<string, number>();

  for (const t of transactions) {
    const month = monthKeyOf(t.occurred_on, startDay);
    const point = points.get(month);
    if (!point || !existsIn(t.category_id, month)) continue;
    spentByCategory.set(t.category_id, (spentByCategory.get(t.category_id) ?? 0) + t.amount);
    if (counts(t.category_id, month)) point.spent += t.amount;
  }

  for (const p of plans) {
    const month = p.month.slice(0, 7) as MonthKey;
    const point = points.get(month);
    if (point && counts(p.category_id, month)) point.planned += p.amount;
  }

  const list = months.map((month) => points.get(month)!);
  const withSpending = list.filter((p) => p.spent > 0);
  const [previous, last] = list.slice(-2);

  return {
    points: list,
    average: withSpending.length ? Math.round(withSpending.reduce((sum, p) => sum + p.spent, 0) / withSpending.length) : 0,
    change: previous && last && previous.spent > 0 ? (last.spent - previous.spent) / previous.spent : null,
    categories: [...spentByCategory.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => expenseById.get(id)!),
  };
}

/**
 * A round top for the chart's scale, so gridlines land on friendly numbers:
 * 10.2 tr -> 12 tr, 17 tr -> 20 tr, 0 -> 1.
 */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * magnitude >= value)!;
  return step * magnitude;
}

