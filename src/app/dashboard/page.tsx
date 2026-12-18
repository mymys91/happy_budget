import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowDownCircle, ArrowUpCircle, CalendarClock, PartyPopper, Plus, Scale, Sparkles } from "lucide-react";

import { CategoryIcon } from "@/components/budget/category-badge";
import { CategoryLabel } from "@/components/budget/category-label";
import { MonthSwitcher } from "@/components/budget/month-switcher";
import { ProgressBar } from "@/components/budget/progress-bar";
import { SpendingTrendChart } from "@/components/budget/spending-trend-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { categoryColor } from "@/lib/budget/categories";
import { formatVnd } from "@/lib/budget/money";
import { resolveMonth, todayIso } from "@/lib/budget/month";
import { loadMonth, loadMonthStartDay, loadTrendData } from "@/lib/budget/queries";
import { buildMonthReport, type CategoryRow } from "@/lib/budget/report";
import { buildSpendingTrend, resolveTrendRange, trendMonths } from "@/lib/budget/trend";
import { reminderIcon } from "@/lib/reminders/icons";
import { loadDueSoon } from "@/lib/reminders/queries";
import { addDays, dueStatus, type Reminder } from "@/lib/reminders/schedule";
import { cn } from "@/lib/utils";

import { PageHeader } from "./page-header";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("overview");
  return { title: t("title") };
}

type SearchParams = { month?: string; trend?: string; cat?: string };

export default async function OverviewPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const startDay = await loadMonthStartDay();
  const month = resolveMonth(params.month, startDay);
  const trendRange = resolveTrendRange(params.trend);
  const months = trendMonths(month, trendRange);
  const t = await getTranslations("overview");
  const today = todayIso();
  const [{ categories, plans, transactions }, trendData, dueSoon] = await Promise.all([
    loadMonth(month, startDay),
    loadTrendData(months, startDay),
    loadDueSoon(addDays(today, 7)),
  ]);
  const report = buildMonthReport(categories, plans, transactions);
  const categoryId = categories.find((c) => c.id === params.cat)?.id ?? null;
  const trend = buildSpendingTrend({ months, startDay, categories, ...trendData, categoryId });
  const query = `?month=${month}`;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")}>
        <MonthSwitcher month={month} startDay={startDay} basePath="/dashboard" />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatCard label={t("income")} value={report.income} icon={ArrowDownCircle} tone="bg-secondary text-secondary-foreground" />
        <StatCard label={t("expense")} value={report.expense} icon={ArrowUpCircle} tone="bg-accent text-accent-foreground" />
        <StatCard
          label={t("balance")}
          value={report.balance}
          icon={Scale}
          tone={report.balance < 0 ? "bg-destructive/10 text-destructive" : "bg-primary/15 text-primary"}
          className="col-span-2 md:col-span-1"
        />
      </div>

      {dueSoon.length > 0 && <DueSoonCard reminders={dueSoon} today={today} />}

      {transactions.length === 0 && plans.length === 0 ? (
        <EmptyState query={query} />
      ) : (
        <>
          <ImproveCard rows={report.overspent} unplanned={report.unplannedSpending} balance={report.balance} hasPlan={plans.length > 0} query={query} />
          <PlanVsRealCard rows={report.rows} planned={report.planned} spent={report.expense} query={query} />
        </>
      )}

      <SpendingTrendChart trend={trend} month={month} range={trendRange} categoryId={categoryId} />
    </>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  className,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  className?: string;
}) {
  return (
    <Card className={cn("p-4", className)}>
      {/* Icon sits above the number on phones so long VND amounts never get cut off. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", tone)}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="text-base font-bold break-words tabular-nums sm:text-lg">{formatVnd(value)}</p>
        </div>
      </div>
    </Card>
  );
}

/** Recurring expenses due in the next 7 days or overdue, with a link to the calendar. */
async function DueSoonCard({ reminders, today }: { reminders: Reminder[]; today: string }) {
  const t = await getTranslations("reminders");
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <CardTitle className="flex items-center gap-2">
          <CalendarClock className="size-5 text-primary" />
          {t("dueSoonTitle")}
        </CardTitle>
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/reminders">{t("openCalendar")}</Link>
        </Button>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2">
          {reminders.map((r) => {
            const Icon = reminderIcon(r.icon);
            const { days, status } = dueStatus(r, today);
            return (
              <li key={r.id} className="flex items-center gap-3 text-sm">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl", categoryColor(r.color))}>
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                <span className={cn("shrink-0 text-xs font-semibold", status === "overdue" ? "text-destructive" : "text-muted-foreground")}>
                  {t(`status.${status}`, { days: Math.abs(days) })}
                </span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

async function EmptyState({ query }: { query: string }) {
  const t = await getTranslations("overview.empty");
  return (
    <Card className="items-center p-8 text-center">
      <Sparkles className="mx-auto mb-3 size-10 text-primary" />
      <h2 className="text-lg font-bold">{t("title")}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{t("text")}</p>
      <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild>
          <Link href={`/dashboard/plan${query}`}>{t("plan")}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/dashboard/transactions${query}`}>
            <Plus /> {t("add")}
          </Link>
        </Button>
      </div>
    </Card>
  );
}

/** "Where can I do better?" Lists overspending first, with a friendly tip for each. */
async function ImproveCard({
  rows,
  unplanned,
  balance,
  hasPlan,
  query,
}: {
  rows: CategoryRow[];
  unplanned: number;
  balance: number;
  hasPlan: boolean;
  query: string;
}) {
  const t = await getTranslations("overview.improve");
  const allGood = rows.length === 0 && unplanned === 0 && balance >= 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("subtitle")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {!hasPlan && (
          <Tip tone="info">
            {t("noPlanYet")}{" "}
            <Link href={`/dashboard/plan${query}`} className="font-semibold text-primary hover:underline">
              {t("makePlan")}
            </Link>
          </Tip>
        )}
        {rows.map((row) => (
          <Tip key={row.category.id} tone="over" category={row}>
            <CategoryLabel category={row.category} className="font-semibold" />
            {": "}
            {t("over", {
              amount: formatVnd(-row.remaining),
              percent: Math.round((row.ratio ?? 0) * 100),
            })}
          </Tip>
        ))}
        {unplanned > 0 && hasPlan && <Tip tone="warning">{t("unplanned", { amount: formatVnd(unplanned) })}</Tip>}
        {balance < 0 && <Tip tone="over">{t("negativeBalance", { amount: formatVnd(-balance) })}</Tip>}
        {allGood && hasPlan && (
          <Tip tone="good">
            <PartyPopper className="mr-1 inline size-4" />
            {t("allGood")}
          </Tip>
        )}
      </CardContent>
    </Card>
  );
}

function Tip({
  tone,
  category,
  children,
}: {
  tone: "over" | "warning" | "good" | "info";
  category?: CategoryRow;
  children: React.ReactNode;
}) {
  const styles = {
    over: "bg-destructive/10",
    warning: "bg-accent",
    good: "bg-secondary text-secondary-foreground",
    info: "bg-muted",
  }[tone];
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl p-3 text-sm", styles)}>
      {category && <CategoryIcon category={category.category} size="sm" />}
      <p>{children}</p>
    </div>
  );
}

async function PlanVsRealCard({ rows, planned, spent, query }: { rows: CategoryRow[]; planned: number; spent: number; query: string }) {
  const t = await getTranslations("overview.planVsReal");
  if (rows.length === 0) return null;

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("summary", { spent: formatVnd(spent), planned: formatVnd(planned) })}</CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/dashboard/plan${query}`}>{t("editPlan")}</Link>
        </Button>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-4">
          {rows.map((row) => (
            <li key={row.category.id} className="flex items-center gap-3">
              <CategoryIcon category={row.category} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <CategoryLabel category={row.category} className="truncate text-sm font-semibold" />
                <ProgressBar ratio={row.ratio} status={row.status} />
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
                  <span className={row.status === "over" ? "font-semibold text-destructive" : "text-muted-foreground"}>
                    {row.status === "noPlan"
                      ? t("noPlan")
                      : row.remaining >= 0
                        ? t("left", { amount: formatVnd(row.remaining) })
                        : t("overBy", { amount: formatVnd(-row.remaining) })}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatVnd(row.actual)}
                    {row.planned > 0 && <> / {formatVnd(row.planned)}</>}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
