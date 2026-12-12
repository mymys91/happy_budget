import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { PartyPopper } from "lucide-react";

import { ConfirmActionButton } from "@/components/budget/confirm-action-button";
import { ProgressBar } from "@/components/budget/progress-bar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { categoryColor } from "@/lib/budget/categories";
import { formatVnd } from "@/lib/budget/money";
import { todayIso } from "@/lib/budget/month";
import { goalIcon } from "@/lib/savings/icons";
import { buildGoalProgress, type GoalProgress } from "@/lib/savings/progress";
import { loadSavings } from "@/lib/savings/queries";
import { cn } from "@/lib/utils";

import { PageHeader } from "../page-header";
import { deleteSavingsEntry, setGoalArchived } from "./actions";
import { AddGoalForm } from "./add-goal-form";
import { SavingsEntryForm } from "./entry-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("savings");
  return { title: t("title") };
}

export default async function SavingsPage() {
  const t = await getTranslations("savings");
  const today = todayIso();
  const { goals, entries } = await loadSavings();
  const progress = goals.map((goal) => buildGoalProgress(goal, entries, today));
  const active = progress.filter((p) => !p.goal.archived);
  const archived = progress.filter((p) => p.goal.archived);
  const totalSaved = active.reduce((sum, p) => sum + p.saved, 0);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")}>
        {active.length > 0 && (
          <div className="text-left sm:text-right">
            <p className="text-xs font-medium text-muted-foreground">{t("totalSaved")}</p>
            <p className="text-2xl font-bold tabular-nums text-secondary-foreground">{formatVnd(totalSaved)}</p>
          </div>
        )}
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-4">
          {active.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">{t("empty")}</Card>
          ) : (
            active.map((p) => <GoalCard key={p.goal.id} progress={p} today={today} />)
          )}

          {archived.length > 0 && (
            <details className="rounded-3xl border border-border bg-card p-4">
              <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">
                {t("archived", { count: archived.length })}
              </summary>
              <ul className="mt-3 flex flex-col divide-y divide-border">
                {archived.map((p) => (
                  <li key={p.goal.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="truncate">{p.goal.name}</span>
                    <span className="flex items-center gap-2 tabular-nums text-muted-foreground">
                      {formatVnd(p.saved)}
                      <ConfirmActionButton
                        action={setGoalArchived.bind(null, p.goal.id, false)}
                        label={t("restore")}
                        icon="restore"
                        className="hover:text-primary"
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("addTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <AddGoalForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

async function GoalCard({ progress: p, today }: { progress: GoalProgress; today: string }) {
  const t = await getTranslations("savings");
  const format = await getFormatter();
  const Icon = goalIcon(p.goal.icon);

  return (
    <Card>
      <CardHeader className="flex-row items-start gap-4">
        <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", categoryColor(p.goal.color))}>
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <CardTitle className="break-words">{p.goal.name}</CardTitle>
          <CardDescription>
            {p.goal.deadline
              ? t("byDate", { date: format.dateTime(new Date(`${p.goal.deadline}T00:00:00`), { day: "numeric", month: "numeric", year: "numeric" }) })
              : t("noDeadline")}
          </CardDescription>
        </div>
        <ConfirmActionButton
          action={setGoalArchived.bind(null, p.goal.id, true)}
          label={t("archive")}
          confirmText={t("confirmArchive")}
          icon="archive"
        />
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="text-lg font-bold tabular-nums">{formatVnd(p.saved)}</span>
            <span className="tabular-nums text-muted-foreground">
              {t("ofTarget", { target: formatVnd(p.goal.target), percent: Math.round(p.ratio * 100) })}
            </span>
          </div>
          <ProgressBar ratio={p.ratio} status={p.reached ? "ok" : p.overdue ? "over" : "warning"} />
          <p className={cn("text-sm", p.overdue ? "font-semibold text-destructive" : "text-muted-foreground")}>
            {p.reached ? (
              <span className="font-semibold text-secondary-foreground">
                <PartyPopper className="mr-1 inline size-4" />
                {t("reached")}
              </span>
            ) : p.overdue ? (
              t("overdue", { amount: formatVnd(p.remaining) })
            ) : p.perMonth !== null ? (
              t("perMonth", { amount: formatVnd(p.perMonth), months: p.monthsLeft ?? 1 })
            ) : (
              t("remaining", { amount: formatVnd(p.remaining) })
            )}
          </p>
        </div>

        <SavingsEntryForm goalId={p.goal.id} today={today} />

        {p.entries.length > 0 && (
          <details>
            <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
              {t("history", { count: p.entries.length })}
            </summary>
            <ul className="mt-2 flex flex-col divide-y divide-border">
              {p.entries.slice(0, 20).map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-20 shrink-0 text-xs text-muted-foreground">
                    {format.dateTime(new Date(`${e.occurred_on}T00:00:00`), { day: "numeric", month: "numeric" })}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{e.note}</span>
                  <span className={cn("font-semibold tabular-nums", e.amount > 0 ? "text-secondary-foreground" : "text-destructive")}>
                    {e.amount > 0 ? "+" : "−"}
                    {formatVnd(Math.abs(e.amount))}
                  </span>
                  <ConfirmActionButton
                    action={deleteSavingsEntry.bind(null, e.id)}
                    label={t("deleteEntry")}
                    confirmText={t("confirmDeleteEntry")}
                    icon="trash"
                  />
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
