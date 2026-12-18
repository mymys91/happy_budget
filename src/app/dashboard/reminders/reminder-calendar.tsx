import { getFormatter, getTranslations } from "next-intl/server";
import { Check } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { categoryColor } from "@/lib/budget/categories";
import type { MonthKey } from "@/lib/budget/month";
import { reminderIcon } from "@/lib/reminders/icons";
import { addDays, calendarDays, dueDatesInRange, type Reminder } from "@/lib/reminders/schedule";
import { cn } from "@/lib/utils";

type DayEntry = { reminder: Reminder; kind: "due" | "done" };

/**
 * A month grid (Monday first) with each reminder on the days it is due,
 * and a small check on the day it was last done. Overdue days are red.
 */
export async function ReminderCalendar({ month, reminders, today }: { month: MonthKey; reminders: Reminder[]; today: string }) {
  const t = await getTranslations("reminders");
  const format = await getFormatter();
  const days = calendarDays(month);
  const start = days[0].date;
  const end = addDays(days[days.length - 1].date, 1);

  const byDay = new Map<string, DayEntry[]>();
  const add = (date: string, entry: DayEntry) => byDay.set(date, [...(byDay.get(date) ?? []), entry]);
  for (const reminder of reminders) {
    if (reminder.last_done_on && reminder.last_done_on >= start && reminder.last_done_on < end) add(reminder.last_done_on, { reminder, kind: "done" });
    for (const date of dueDatesInRange(reminder, start, end)) add(date, { reminder, kind: "due" });
  }

  // Weekday names from the first row, in the user's language (Monday first).
  const weekdays = days.slice(0, 7).map((d) => format.dateTime(new Date(`${d.date}T00:00:00`), { weekday: "short" }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("calendarTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground uppercase">
          {weekdays.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1">
          {days.map(({ date, inMonth }) => {
            const entries = byDay.get(date) ?? [];
            return (
              <li
                key={date}
                className={cn(
                  "flex min-h-16 flex-col gap-1 rounded-xl p-1 text-left sm:min-h-20",
                  inMonth ? "bg-muted/60" : "opacity-40",
                  date === today && "ring-2 ring-primary",
                )}
              >
                <span className={cn("text-xs font-semibold tabular-nums", date === today ? "text-primary" : "text-muted-foreground")}>
                  {Number(date.slice(8))}
                </span>
                {entries.map(({ reminder, kind }) => (
                  <CalendarChip
                    key={`${reminder.id}-${kind}`}
                    reminder={reminder}
                    kind={kind}
                    overdue={kind === "due" && date < today}
                    title={kind === "done" ? t("doneOnDay", { name: reminder.name }) : reminder.name}
                  />
                ))}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

/** Icon only on phones, icon and name from sm up. */
function CalendarChip({ reminder, kind, overdue, title }: { reminder: Reminder; kind: DayEntry["kind"]; overdue: boolean; title: string }) {
  const Icon = kind === "done" ? Check : reminderIcon(reminder.icon);
  return (
    <span
      title={title}
      className={cn(
        "flex min-w-0 items-center justify-center gap-1 rounded-md px-1 py-0.5 text-[10px] leading-tight font-semibold sm:justify-start",
        kind === "done" ? "bg-card text-muted-foreground" : overdue ? "bg-destructive/15 text-destructive" : categoryColor(reminder.color),
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span className="hidden truncate sm:inline">{reminder.name}</span>
      <span className="sr-only sm:hidden">{title}</span>
    </span>
  );
}
