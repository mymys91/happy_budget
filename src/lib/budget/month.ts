/**
 * A budget month is written "YYYY-MM" in URLs (e.g. ?month=2026-11)
 * and stored as its first day "YYYY-MM-01" in the database.
 */

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export type MonthKey = `${number}-${string}`;

export function isMonthKey(value: unknown): value is MonthKey {
  return typeof value === "string" && MONTH_PATTERN.test(value);
}

/** Current month in Vietnam time, so the month flips at midnight in Vietnam, not UTC. */
export function currentMonthKey(now: Date = new Date()): MonthKey {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")!.value;
  const month = parts.find((p) => p.type === "month")!.value;
  return `${year}-${month}` as MonthKey;
}

/** Today's date "YYYY-MM-DD" in Vietnam time. */
export function todayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
}

export function resolveMonth(value: unknown, now?: Date): MonthKey {
  return isMonthKey(value) ? value : currentMonthKey(now);
}

export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) + delta;
  const newYear = Math.floor(index / 12);
  const newMonth = (index % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, "0")}` as MonthKey;
}

/** First day of the month and first day of the next month, for "date >= start and date < end" queries. */
export function monthRange(month: MonthKey): { start: string; end: string } {
  return { start: `${month}-01`, end: `${shiftMonth(month, 1)}-01` };
}
