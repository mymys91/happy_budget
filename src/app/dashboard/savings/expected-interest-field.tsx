"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";

import { MoneyInput } from "@/components/budget/money-input";
import { Label } from "@/components/ui/label";

/** Optional expected interest (VND) on a deposit. Counts toward the goal, never toward an expense. */
export function ExpectedInterestField({ defaultValue }: { defaultValue?: number }) {
  const t = useTranslations("savings.entry");
  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t("expectedInterest")}</Label>
      <MoneyInput id={id} name="expectedInterest" defaultValue={defaultValue} placeholder="0" aria-describedby={`${id}-hint`} />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t("expectedInterestHint")}
      </p>
    </div>
  );
}
