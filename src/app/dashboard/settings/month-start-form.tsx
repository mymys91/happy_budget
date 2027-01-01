"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { saveMonthStartDay, type ActionState } from "@/app/dashboard/actions";
import { FormMessage } from "@/components/budget/form-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MAX_START_DAY, MIN_START_DAY } from "@/lib/budget/month";
import { useFormAction } from "@/lib/use-server-action";

const DAYS = Array.from({ length: MAX_START_DAY - MIN_START_DAY + 1 }, (_, i) => MIN_START_DAY + i);

export function MonthStartForm({ startDay }: { startDay: number }) {
  const t = useTranslations("settings.monthStart");
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(saveMonthStartDay, {});
  const [day, setDay] = useState(startDay);
  const lastDay = day === 1 ? null : day - 1;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="monthStartDay">{t("label")}</Label>
        <select
          id="monthStartDay"
          name="monthStartDay"
          value={day}
          onChange={(e) => setDay(Number(e.target.value))}
          className="h-11 w-40 rounded-xl border border-border bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
        >
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {t("day", { day: d })}
            </option>
          ))}
        </select>
      </div>

      <p className="rounded-2xl bg-muted p-4 text-sm">
        {lastDay === null ? t("exampleCalendar") : t("example", { start: day, end: lastDay })}
      </p>
      <p className="text-xs text-muted-foreground">{t("note")}</p>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? t("saving") : t("save")}
        </Button>
        <FormMessage state={state} success={t("saved")} />
      </div>
    </form>
  );
}
