/**
 * A budget month is written "YYYY-MM" in URLs (e.g. ?month=2026-11)
 * and stored as its first day "YYYY-MM-01" in the database (monthly_plans.month).
 *
 * People can start their budget month on payday (profiles.month_start_day, 1-28).
 * With start day 19, month "2026-12" covers 19 Dec to 18 Jan. Start day 1 = calendar months.
 */

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export type MonthKey = `${number}-${string}`;

export function isMonthKey(value: unknown): value is MonthKey {
  return typeof value === "string" && MONTH_PATTERN.test(value);
}

export const MIN_START_DAY = 1;
export const MAX_START_DAY = 28;

export function isStartDay(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= MIN_START_DAY && (value as number) <= MAX_START_DAY;
}

/** Today's date "YYYY-MM-DD" in Vietnam time. */
export function todayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
}

/**
 * The budget month today belongs to, in Vietnam time.
 * Before the start day we are still in last month's budget month.
 */
export function currentMonthKey(now: Date = new Date(), startDay = 1): MonthKey {
  const [year, month, day] = todayIso(now).split("-").map(Number);
  const key = `${year}-${String(month).padStart(2, "0")}` as MonthKey;
  return day < startDay ? shiftMonth(key, -1) : key;
}

export function resolveMonth(value: unknown, startDay = 1, now?: Date): MonthKey {
  return isMonthKey(value) ? value : currentMonthKey(now, startDay);
}

export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) + delta;
  const newYear = Math.floor(index / 12);
  const newMonth = (index % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, "0")}` as MonthKey;
}

/** How a month is stored in the database: its first calendar day "YYYY-MM-01". */
export function monthStart(month: MonthKey): string {
  return `${month}-01`;
}

/** Dates that belong to a budget month, for "date >= start and date < end" queries. */
export function periodRange(month: MonthKey, startDay = 1): { start: string; end: string } {
  const day = String(startDay).padStart(2, "0");
  return { start: `${month}-${day}`, end: `${shiftMonth(month, 1)}-${day}` };
}

/** Last day that still belongs to the month, for display ("19/12 – 18/1"). */
export function periodLastDay(month: MonthKey, startDay = 1): string {
  const end = new Date(`${periodRange(month, startDay).end}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() - 1);
  return end.toISOString().slice(0, 10);
}

/** Default date for a new entry: today in the current month, otherwise the month's first day. */
export function defaultEntryDate(month: MonthKey, startDay = 1, now: Date = new Date()): string {
  return month === currentMonthKey(now, startDay) ? todayIso(now) : periodRange(month, startDay).start;
}

/** The budget month a date "YYYY-MM-DD" belongs to. With start day 19, 5 Jan belongs to December. */
export function monthKeyOf(date: string, startDay = 1): MonthKey {
  const key = date.slice(0, 7) as MonthKey;
  return Number(date.slice(8, 10)) < startDay ? shiftMonth(key, -1) : key;
}
