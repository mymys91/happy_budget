"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDays } from "@/lib/reminders/schedule";

type MaturityFieldProps = {
  defaultValue?: string | null;
  /** The deposit date. The maturity date must be later. */
  depositedOn: string;
};

/** Optional maturity date of a deposit. Once it has passed, the deposit is flagged for an update. */
export function MaturityField({ defaultValue, depositedOn }: MaturityFieldProps) {
  const t = useTranslations("savings.entry");
  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t("maturesOn")}</Label>
      <Input
        id={id}
        name="maturesOn"
        type="date"
        defaultValue={defaultValue ?? ""}
        min={depositedOn ? addDays(depositedOn, 1) : undefined}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t("maturesOnHint")}
      </p>
    </div>
  );
}
