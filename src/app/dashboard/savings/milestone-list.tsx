import { getFormatter, getTranslations } from "next-intl/server";
import { CircleCheck, CircleDashed, Flag } from "lucide-react";

import { ProgressBar } from "@/components/budget/progress-bar";
import { formatVnd } from "@/lib/budget/money";
import type { MilestoneProgress } from "@/lib/savings/milestones";
import { cn } from "@/lib/utils";

const ICONS = { done: CircleCheck, current: Flag, next: CircleDashed } as const;

/** A goal's milestones in order, each with the money that reached it. */
export async function MilestoneList({ milestones }: { milestones: MilestoneProgress[] }) {
  const t = await getTranslations("savings.milestones");
  const format = await getFormatter();

  return (
    <ol aria-label={t("title")} className="flex flex-col gap-2">
      {milestones.map((m, index) => {
        const Icon = ICONS[m.status];
        return (
          <li
            key={index}
            className={cn("flex gap-3 rounded-2xl border border-border px-3 py-2", m.status === "current" && "border-primary bg-primary/5")}
          >
            <Icon
              className={cn(
                "mt-0.5 size-5 shrink-0",
                m.status === "done" ? "text-secondary-foreground" : m.status === "current" ? "text-primary" : "text-muted-foreground",
              )}
              aria-label={t(`status.${m.status}`)}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                <span className="min-w-0 font-semibold break-words">{m.name || t("unnamed", { number: index + 1 })}</span>
                <span className="tabular-nums">
                  {formatVnd(m.filled)} <span className="text-muted-foreground">/ {formatVnd(m.amount)}</span>
                </span>
              </div>
              {m.status !== "next" && <ProgressBar ratio={m.filled / m.amount} status={m.status === "done" ? "ok" : m.overdue ? "over" : "warning"} />}
              <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                <span className={cn(m.overdue && "font-semibold text-destructive")}>
                  {m.deadline &&
                    t(m.overdue ? "overdueSince" : "byDate", {
                      date: format.dateTime(new Date(`${m.deadline}T00:00:00`), { day: "numeric", month: "numeric", year: "numeric" }),
                    })}
                </span>
                {m.status === "current" ? (
                  <span className="font-semibold text-primary">{t("stillNeeded", { amount: formatVnd(m.amount - m.filled) })}</span>
                ) : (
                  index > 0 && <span>{t("totalUpTo", { amount: formatVnd(m.totalNeeded) })}</span>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
