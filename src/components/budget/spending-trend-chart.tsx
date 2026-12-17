import Link from "next/link";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { TriangleAlert } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatVnd, formatVndShort } from "@/lib/budget/money";
import type { MonthKey } from "@/lib/budget/month";
import { niceMax, TREND_RANGES, type SpendingTrend, type TrendPoint, type TrendRange } from "@/lib/budget/trend";
import { cn } from "@/lib/utils";

import { CategoryLabel } from "./category-label";

/**
 * Monthly spending as bars, with the plan as a dashed mark on each bar.
 * Plain HTML/CSS (no chart library, no client JavaScript): hover or tap a month to see its numbers,
 * and "Show as table" gives the same numbers for screen readers.
 */
export async function SpendingTrendChart({
  trend,
  month,
  range,
  categoryId,
}: {
  trend: SpendingTrend;
  /** The month picked on the overview page; it is the last bar. */
  month: MonthKey;
  range: TrendRange;
  categoryId: string | null;
}) {
  const t = await getTranslations("overview.trend");
  const format = await getFormatter();
  const locale = await getLocale();

  const href = (next: { range?: TrendRange; categoryId?: string | null }) => {
    const params = new URLSearchParams({ month, trend: String(next.range ?? range) });
    const cat = next.categoryId === undefined ? categoryId : next.categoryId;
    if (cat) params.set("cat", cat);
    return `/dashboard?${params}#trend`;
  };

  const top = niceMax(Math.max(...trend.points.flatMap((p) => [p.spent, p.planned])));
  const percentOfTop = (amount: number) => `${(amount / top) * 100}%`;
  const monthName = (key: MonthKey) => format.dateTime(new Date(`${key}-01T00:00:00`), { month: "long", year: "numeric" });
  /** "7/26" under each bar; phones show just "7" so 12 months still fit. */
  const shortMonth = (key: MonthKey) => (
    <>
      {Number(key.slice(5))}
      <span className="hidden sm:inline">/{key.slice(2, 4)}</span>
    </>
  );
  const hasData = trend.points.some((p) => p.spent > 0 || p.planned > 0);

  return (
    <Card id="trend" className="scroll-mt-24">
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>{t("title")}</CardTitle>
            <CardDescription>
              {hasData ? <Summary trend={trend} monthName={monthName(month)} /> : t("empty")}
            </CardDescription>
          </div>
          <div className="flex shrink-0 gap-1 self-start rounded-full bg-muted p-1" role="group" aria-label={t("rangeLabel")}>
            {TREND_RANGES.map((r) => (
              <Link
                key={r}
                href={href({ range: r })}
                scroll={false}
                aria-current={r === range ? "true" : undefined}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  r === range ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t("months", { count: r })}
              </Link>
            ))}
          </div>
        </div>

        {trend.categories.length > 0 && (
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={t("categoryLabel")}>
            <FilterChip href={href({ categoryId: null })} active={!categoryId}>
              {t("allCategories")}
            </FilterChip>
            {trend.categories.map((category) => (
              <FilterChip key={category.id} href={href({ categoryId: category.id })} active={category.id === categoryId}>
                <CategoryLabel category={category} />
              </FilterChip>
            ))}
          </div>
        )}
      </CardHeader>

      {hasData && (
        <CardContent className="flex flex-col gap-4">
          {/* The bars repeat the table below, so screen readers read the table instead. */}
          <div aria-hidden className="relative ml-10 h-52 border-b border-border">
            {[1, 0.5].map((share) => (
              <div key={share} className="absolute inset-x-0 border-t border-dashed border-border" style={{ bottom: `${share * 100}%` }}>
                <span className="absolute -left-10 -translate-y-1/2 text-[10px] text-muted-foreground tabular-nums">
                  {formatVndShort(top * share, locale)}
                </span>
              </div>
            ))}

            <div className="relative flex h-full items-end gap-1 sm:gap-2">
              {trend.points.map((point, index) => (
                <Bar
                  key={point.month}
                  point={point}
                  selected={point.month === month}
                  height={percentOfTop(point.spent)}
                  planAt={point.planned > 0 ? percentOfTop(point.planned) : null}
                  align={index < 2 ? "left" : index >= trend.points.length - 2 ? "right" : "center"}
                  label={monthName(point.month)}
                  texts={{
                    spent: t("spent", { amount: formatVnd(point.spent) }),
                    planned: point.planned > 0 ? t("planned", { amount: formatVnd(point.planned) }) : t("noPlan"),
                    over: point.planned > 0 && point.spent > point.planned ? t("over", { amount: formatVnd(point.spent - point.planned) }) : null,
                  }}
                />
              ))}
            </div>
          </div>
          <div aria-hidden className="ml-10 flex gap-1 sm:gap-2">
            {trend.points.map((point) => (
              <span
                key={point.month}
                className={cn(
                  "min-w-0 flex-1 text-center text-[10px] tabular-nums sm:text-xs",
                  point.month === month ? "font-bold text-foreground" : "text-muted-foreground",
                )}
              >
                {shortMonth(point.month)}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-[4px] bg-primary" /> {t("legendSpent")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-foreground" /> {t("legendPlan")}
            </span>
            <span className="flex items-center gap-1.5">
              <TriangleAlert className="size-3.5 text-destructive" /> {t("legendOver")}
            </span>
          </div>

          <details className="text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-primary">{t("showTable")}</summary>
            <table className="mt-2 w-full text-left text-xs tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 font-medium">{t("month")}</th>
                  <th className="py-1 text-right font-medium">{t("legendSpent")}</th>
                  <th className="py-1 text-right font-medium">{t("legendPlan")}</th>
                </tr>
              </thead>
              <tbody>
                {trend.points.map((point) => (
                  <tr key={point.month} className="border-t border-border">
                    <td className="py-1 capitalize">{monthName(point.month)}</td>
                    <td className={cn("py-1 text-right", point.planned > 0 && point.spent > point.planned && "font-semibold text-destructive")}>
                      {formatVnd(point.spent)}
                    </td>
                    <td className="py-1 text-right">{point.planned > 0 ? formatVnd(point.planned) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </CardContent>
      )}
    </Card>
  );
}

/** "Average 5.200.000 ₫ a month · December 2026 is up 12% on the month before" */
async function Summary({ trend, monthName }: { trend: SpendingTrend; monthName: string }) {
  const t = await getTranslations("overview.trend");
  return (
    <>
      {t("average", { amount: formatVnd(trend.average) })}
      {trend.change !== null && (
        <>
          {" · "}
          {trend.change === 0
            ? t("same", { month: monthName })
            : t(trend.change > 0 ? "up" : "down", { month: monthName, percent: Math.round(Math.abs(trend.change) * 100) })}
        </>
      )}
    </>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors",
        active ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </Link>
  );
}

/** One month: the bar, the dashed plan mark, and a tooltip shown on hover or tap (focus). */
function Bar({
  point,
  selected,
  height,
  planAt,
  align,
  label,
  texts,
}: {
  point: TrendPoint;
  selected: boolean;
  height: string;
  planAt: string | null;
  align: "left" | "center" | "right";
  label: string;
  texts: { spent: string; planned: string; over: string | null };
}) {
  return (
    <div tabIndex={0} className="group relative flex h-full flex-1 cursor-default flex-col justify-end outline-none">
      {/* Hit area is the whole column, so short bars are easy to tap. */}
      <div className="absolute inset-0 rounded-lg transition-colors group-hover:bg-muted/60 group-focus:bg-muted/60" />
      <div
        className={cn("relative mx-auto w-3/5 max-w-10 rounded-t-[4px]", selected ? "bg-primary" : "bg-primary/45")}
        style={{ height, minHeight: point.spent > 0 ? 2 : 0 }}
      />
      {planAt && (
        <div className="absolute inset-x-0 mx-auto w-4/5 max-w-14 border-t-2 border-dashed border-foreground" style={{ bottom: planAt }} />
      )}
      {texts.over && (
        <TriangleAlert
          className="absolute left-1/2 size-3.5 -translate-x-1/2 text-destructive"
          style={{ bottom: `calc(max(${height}, ${planAt}) + 4px)` }}
        />
      )}
      <div
        className={cn(
          "pointer-events-none absolute z-10 hidden w-max max-w-52 rounded-2xl border border-border bg-card p-3 text-xs shadow-lg group-hover:block group-focus:block",
          align === "left" && "left-0",
          align === "center" && "left-1/2 -translate-x-1/2",
          align === "right" && "right-0",
        )}
        style={{ bottom: `calc(${height} + 12px)` }}
      >
        <p className="mb-1 font-bold capitalize">{label}</p>
        <p className="tabular-nums">{texts.spent}</p>
        <p className="text-muted-foreground tabular-nums">{texts.planned}</p>
        {texts.over && <p className="font-semibold text-destructive tabular-nums">{texts.over}</p>}
      </div>
    </div>
  );
}
