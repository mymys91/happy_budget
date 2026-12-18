/**
 * Date math for recurring reminders. Dates are "YYYY-MM-DD" strings in Vietnam time,
 * worked on as UTC dates so no time zone or daylight saving can shift a day.
 */

export const INTERVAL_UNITS = ["day", "week", "month", "year"] as const;
export type IntervalUnit = (typeof INTERVAL_UNITS)[number];

export type Reminder = {
  id: string;
  name: string;
  icon: string;
  color: string;
  interval_count: number;
  interval_unit: IntervalUnit;
  next_due_on: string;
  last_done_on: string | null;
  amount: number | null;
  category_id: string | null;
  note: string | null;
};

const DAY_MS = 86_400_000;

function toUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whole days from a to b (negative when b is earlier). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / DAY_MS);
}

export function addDays(iso: string, days: number): string {
  return toIso(new Date(toUtc(iso).getTime() + days * DAY_MS));
}

/**
 * Adds `count` units to a date. Months and years keep the day of month,
 * clamped to the month's last day: 31 Jan + 1 month = 28 Feb (29 in leap years).
 */
export function addInterval(iso: string, count: number, unit: IntervalUnit): string {
  if (unit === "day") return addDays(iso, count);
  if (unit === "week") return addDays(iso, count * 7);

  const [year, month, day] = iso.split("-").map(Number);
  const months = unit === "year" ? count * 12 : count;
  const index = year * 12 + (month - 1) + months;
  const newYear = Math.floor(index / 12);
  const newMonth = index % 12; // 0-based
  const lastDay = new Date(Date.UTC(newYear, newMonth + 1, 0)).getUTCDate();
  return toIso(new Date(Date.UTC(newYear, newMonth, Math.min(day, lastDay))));
}

/** The next due date after the reminder is done on `doneOn`. */
export function nextDueAfter(reminder: Pick<Reminder, "interval_count" | "interval_unit">, doneOn: string): string {
  return addInterval(doneOn, reminder.interval_count, reminder.interval_unit);
}

/**
 * Every due date of a reminder from its next due date on, that falls in [start, end).
 * Later ones are counted from the next due date (not chained), so 31 Jan monthly
 * gives 28 Feb, 31 Mar, 30 Apr… instead of drifting to the 28th.
 */
export function dueDatesInRange(reminder: Reminder, start: string, end: string): string[] {
  const dates: string[] = [];
  // Safety cap: a daily reminder fills at most a few hundred days of any calendar view.
  for (let n = 0; n < 1000; n++) {
    const date = addInterval(reminder.next_due_on, n * reminder.interval_count, reminder.interval_unit);
    if (date >= end) break;
    if (date >= start) dates.push(date);
  }
  return dates;
}

export type DueStatus = "overdue" | "today" | "soon" | "later";

/** How many days until the reminder is due (negative = overdue), and a status for its color. */
export function dueStatus(reminder: Pick<Reminder, "next_due_on">, today: string, soonDays = 7): { days: number; status: DueStatus } {
  const days = daysBetween(today, reminder.next_due_on);
  const status: DueStatus = days < 0 ? "overdue" : days === 0 ? "today" : days <= soonDays ? "soon" : "later";
  return { days, status };
}

/** The days shown in a month calendar: full weeks from Monday, covering the whole month. */
export function calendarDays(month: `${number}-${string}`): { date: string; inMonth: boolean }[] {
  const first = `${month}-01`;
  // getUTCDay: 0 = Sunday. Shift so Monday = 0.
  const lead = (toUtc(first).getUTCDay() + 6) % 7;
  const nextMonthFirst = addInterval(first, 1, "month");
  const daysInMonth = daysBetween(first, nextMonthFirst);
  const weeks = Math.ceil((lead + daysInMonth) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const date = addDays(first, i - lead);
    return { date, inMonth: date.startsWith(month) };
  });
}
