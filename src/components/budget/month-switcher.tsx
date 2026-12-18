import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { MonthArrow } from "@/components/budget/month-arrow";
import { currentMonthKey, periodLastDay, periodRange, shiftMonth, type MonthKey } from "@/lib/budget/month";

/**
 * "‹ Tháng 11, 2026 ›" with links that keep the user on the same page.
 * When months start on payday, the dates are shown under the name ("19/11 – 18/12").
 */
export async function MonthSwitcher({ month, startDay, basePath }: { month: MonthKey; startDay: number; basePath: string }) {
  const t = await getTranslations("month");
  const format = await getFormatter();
  const label = format.dateTime(new Date(`${month}-01T00:00:00`), { month: "long", year: "numeric" });
  const isCurrent = month === currentMonthKey(new Date(), startDay);
  const dayMonth = (iso: string) => format.dateTime(new Date(`${iso}T00:00:00`), { day: "numeric", month: "numeric" });
  const dates = startDay === 1 ? null : `${dayMonth(periodRange(month, startDay).start)} – ${dayMonth(periodLastDay(month, startDay))}`;

  return (
    <div className="flex items-center gap-2">
      <MonthArrow href={`${basePath}?month=${shiftMonth(month, -1)}`} label={t("previous")} direction="previous" />
      <div className="min-w-36 text-center">
        <p className="font-bold capitalize">{label}</p>
        {dates && <p className="text-xs text-muted-foreground tabular-nums">{dates}</p>}
        {!isCurrent && (
          <Link href={basePath} className="text-xs font-semibold text-primary hover:underline">
            {t("backToCurrent")}
          </Link>
        )}
      </div>
      <MonthArrow href={`${basePath}?month=${shiftMonth(month, 1)}`} label={t("next")} direction="next" />
    </div>
  );
}
