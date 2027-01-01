import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { FileDown, PartyPopper, TriangleAlert } from "lucide-react";

import { ConfirmActionButton } from "@/components/budget/confirm-action-button";
import { ProgressBar } from "@/components/budget/progress-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { categoryColor } from "@/lib/budget/categories";
import { formatVnd } from "@/lib/budget/money";
import { todayIso } from "@/lib/budget/month";
import { goalIcon } from "@/lib/savings/icons";
import { buildGoalProgress, type GoalProgress } from "@/lib/savings/progress";
import { loadSavings } from "@/lib/savings/queries";
import { cn } from "@/lib/utils";

import { PageHeader } from "../page-header";
import { setGoalArchived } from "./actions";
import { EditableGoalCard } from "./editable-goal-card";
import { SavingsEntryForm } from "./entry-form";
import { SavingsEntryRow } from "./entry-row";
import { GoalForm } from "./goal-form";
import { ImportGoals } from "./import-goals";
import { MergeGoalsForm } from "./merge-goals-form";
import { MilestoneList } from "./milestone-list";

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
  const totalInterest = active.reduce((sum, p) => sum + p.expectedInterest, 0);
  const totalNeeded = active.reduce((sum, p) => sum + p.remaining, 0);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")}>
        {active.length > 0 && (
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-left sm:text-right">
            <div>
              <p className="text-xs font-medium text-muted-foreground">{t("totalSaved")}</p>
              <p className="text-2xl font-bold tabular-nums text-secondary-foreground">{formatVnd(totalSaved)}</p>
              {totalInterest > 0 && <p className="text-xs text-muted-foreground">{t("includesInterest", { amount: formatVnd(totalInterest) })}</p>}
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">{t("totalNeeded")}</p>
              <p className="text-2xl font-bold tabular-nums text-primary">{formatVnd(totalNeeded)}</p>
            </div>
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
              <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">{t("archived", { count: archived.length })}</summary>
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

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("addTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <GoalForm />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("toolsTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {active.length > 1 && <MergeGoalsForm goals={active.map(({ goal: { id, name, target } }) => ({ id, name, target }))} />}
              {goals.length > 0 && (
                <Button asChild variant="secondary" size="sm">
                  <a href="/dashboard/savings/export" download>
                    <FileDown /> {t("export")}
                  </a>
                </Button>
              )}
              <ImportGoals existingNames={goals.map((goal) => goal.name)} />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

async function GoalCard({ progress: p, today }: { progress: GoalProgress; today: string }) {
  const t = await getTranslations("savings");
  const format = await getFormatter();
  const Icon = goalIcon(p.goal.icon);
  const formatDate = (iso: string) => format.dateTime(new Date(`${iso}T00:00:00`), { day: "numeric", month: "numeric", year: "numeric" });

  const heading = (
    <>
      <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", categoryColor(p.goal.color))}>
        <Icon className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <CardTitle className="break-words">{p.goal.name}</CardTitle>
        <CardDescription>
          {p.goal.deadline
            ? t("fromTo", { start: formatDate(p.goal.started_on), date: formatDate(p.goal.deadline) })
            : t("fromNoDeadline", { start: formatDate(p.goal.started_on) })}
        </CardDescription>
        {p.maturedCount > 0 && (
          <p className="mt-1 inline-flex items-center gap-1 rounded-xl bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
            <TriangleAlert className="size-3.5 shrink-0" />
            {t("maturedCount", { count: p.maturedCount })}
          </p>
        )}
      </div>
    </>
  );

  return (
    <EditableGoalCard
      goal={p.goal}
      heading={heading}
      actions={
        <ConfirmActionButton action={setGoalArchived.bind(null, p.goal.id, true)} label={t("archive")} confirmText={t("confirmArchive")} icon="archive" />
      }
    >
      <div className="flex flex-col gap-2">
        <dl className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-3 sm:gap-2">
          <GoalStat label={t("saved")} value={formatVnd(p.saved)} />
          <GoalStat label={t("target", { percent: Math.round(p.ratio * 100) })} value={formatVnd(p.goal.target)} />
          <GoalStat
            label={t("stillNeeded")}
            value={p.reached ? "0 ₫" : formatVnd(p.remaining)}
            className={p.reached ? "text-secondary-foreground" : "text-primary"}
          />
        </dl>
        {p.expectedInterest > 0 && (
          <p className="text-xs text-muted-foreground">{t("savedIncludesInterest", { amount: formatVnd(p.expectedInterest) })}</p>
        )}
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
            t("perMonth", {
              amount: formatVnd(p.perMonth),
              months: p.monthsLeft ?? 1,
              total: p.totalMonths ?? 1,
            })
          ) : null}
        </p>
      </div>

      {p.milestones.length > 0 && <MilestoneList milestones={p.milestones} />}

      <SavingsEntryForm goalId={p.goal.id} today={today} />

      {p.entries.length > 0 && (
        <details open={p.maturedCount > 0}>
          <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">{t("history", { count: p.entries.length })}</summary>
          <ul className="mt-2 flex flex-col divide-y divide-border">
            {p.entries.slice(0, 20).map((e) => (
              <SavingsEntryRow key={e.id} entry={e} today={today} />
            ))}
          </ul>
        </details>
      )}
    </EditableGoalCard>
  );
}

function GoalStat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    // A row on phones (label left, amount right), a small box from sm up.
    <div className="flex min-w-0 items-baseline justify-between gap-2 rounded-2xl bg-muted px-3 py-2 sm:block">
      <dt className="text-xs text-muted-foreground sm:truncate">{label}</dt>
      <dd className={cn("font-bold tabular-nums", className)}>{value}</dd>
    </div>
  );
}
