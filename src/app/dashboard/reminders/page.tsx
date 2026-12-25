import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MonthSwitcher } from "@/components/budget/month-switcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { activeOfKind } from "@/lib/budget/categories";
import { resolveMonth, todayIso } from "@/lib/budget/month";
import { loadCategories } from "@/lib/budget/queries";
import { loadReminders } from "@/lib/reminders/queries";

import { PageHeader } from "../page-header";
import { ReminderCalendar } from "./reminder-calendar";
import { ReminderForm } from "./reminder-form";
import { ReminderItem } from "./reminder-item";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("reminders");
  return { title: t("title") };
}

/** Recurring expenses (oil change, dental cleaning…) on a calendar, with a list to mark them done. */
export default async function RemindersPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  // The calendar shows plain calendar months, whatever the budget month start day is.
  const month = resolveMonth((await searchParams).month);
  const t = await getTranslations("reminders");
  const today = todayIso();
  const [reminders, categories] = await Promise.all([loadReminders(), loadCategories()]);
  const expenseCategories = activeOfKind(categories, "expense");

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")}>
        <MonthSwitcher month={month} startDay={1} basePath="/dashboard/reminders" />
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <ReminderCalendar month={month} reminders={reminders} today={today} />

          <Card>
            <CardHeader>
              <CardTitle>{t("listTitle", { count: reminders.length })}</CardTitle>
            </CardHeader>
            <CardContent>
              {reminders.length === 0 ? (
                <p className="rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border">
                  {reminders.map((r) => (
                    <ReminderItem key={r.id} reminder={r} categories={expenseCategories} today={today} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("addTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ReminderForm categories={expenseCategories} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
