import type { Category, MonthlyPlan, Transaction } from "./types";

/** At or above this share of the plan, a category is "almost at the limit". */
export const WARNING_RATIO = 0.8;

export type CategoryStatus = "noPlan" | "ok" | "warning" | "over";

export type CategoryRow = {
  category: Category;
  planned: number;
  actual: number;
  /** planned - actual. Negative means overspent. */
  remaining: number;
  /** actual / planned, or null when nothing was planned. */
  ratio: number | null;
  status: CategoryStatus;
};

export type MonthReport = {
  income: number;
  expense: number;
  planned: number;
  /** income - expense */
  balance: number;
  /** Expense categories that have a plan or spending, worst first. */
  rows: CategoryRow[];
  /** Overspent categories, biggest overspend first. */
  overspent: CategoryRow[];
  /** Spending in categories that had no plan at all. */
  unplannedSpending: number;
};

export function categoryStatus(planned: number, actual: number): CategoryStatus {
  if (planned <= 0) return actual > 0 ? "noPlan" : "ok";
  if (actual > planned) return "over";
  if (actual >= planned * WARNING_RATIO) return "warning";
  return "ok";
}

const STATUS_ORDER: Record<CategoryStatus, number> = { over: 0, noPlan: 1, warning: 2, ok: 3 };

/** Turns one month of raw rows into the numbers shown on the overview page. */
export function buildMonthReport(
  categories: Category[],
  plans: MonthlyPlan[],
  transactions: Pick<Transaction, "category_id" | "amount">[],
): MonthReport {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const plannedBy = sumBy(plans, (p) => p.category_id);
  const actualBy = sumBy(transactions, (t) => t.category_id);

  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    const kind = byId.get(t.category_id)?.kind;
    if (kind === "income") income += t.amount;
    else if (kind === "expense") expense += t.amount;
  }

  const rows: CategoryRow[] = categories
    .filter((c) => c.kind === "expense")
    .map((category) => {
      const planned = plannedBy.get(category.id) ?? 0;
      const actual = actualBy.get(category.id) ?? 0;
      return {
        category,
        planned,
        actual,
        remaining: planned - actual,
        ratio: planned > 0 ? actual / planned : null,
        status: categoryStatus(planned, actual),
      };
    })
    .filter((row) => row.planned > 0 || row.actual > 0)
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.remaining - b.remaining);

  return {
    income,
    expense,
    planned: rows.reduce((sum, r) => sum + r.planned, 0),
    balance: income - expense,
    rows,
    overspent: rows.filter((r) => r.status === "over").sort((a, b) => a.remaining - b.remaining),
    unplannedSpending: rows.filter((r) => r.status === "noPlan").reduce((sum, r) => sum + r.actual, 0),
  };
}

function sumBy<T extends { amount: number }>(items: T[], key: (item: T) => string): Map<string, number> {
  const totals = new Map<string, number>();
  for (const item of items) totals.set(key(item), (totals.get(key(item)) ?? 0) + item.amount);
  return totals;
}
