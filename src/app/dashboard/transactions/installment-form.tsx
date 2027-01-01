"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";

import { addInstallments, type ActionState } from "@/app/dashboard/actions";
import { useCategoryLabel } from "@/components/budget/category-badge";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_INSTALLMENT_MONTHS, MIN_INSTALLMENT_MONTHS, splitInstallments } from "@/lib/budget/installments";
import { formatVnd } from "@/lib/budget/money";
import type { Category } from "@/lib/budget/types";
import { useFormAction } from "@/lib/use-server-action";

import { selectClass } from "./transaction-form";

const DEFAULT_MONTHS = "12";

/** Logs a purchase paid over several months: the total is split into one expense per month. */
export function InstallmentForm({ categories, defaultDate }: { categories: Category[]; defaultDate: string }) {
  const t = useTranslations("transactions.installmentForm");
  const common = useTranslations("transactions.form");
  const label = useCategoryLabel();
  const format = useFormatter();

  const [total, setTotal] = useState(0);
  const [months, setMonths] = useState(DEFAULT_MONTHS);
  const [startOn, setStartOn] = useState(defaultDate);
  const [savedMonths, setSavedMonths] = useState(0);
  // Bumped after each successful save to clear the total and note.
  const [resetKey, setResetKey] = useState(0);

  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(async (prev, formData) => {
    const result = await addInstallments(prev, formData);
    if (result.ok) setSavedMonths(Number(formData.get("months")));
    return result;
  }, {});

  useEffect(() => {
    if (state.ok) {
      setResetKey((k) => k + 1);
      setTotal(0);
    }
  }, [state]);

  // The same split the server saves, so the preview is exactly what gets logged.
  const split = startOn ? splitInstallments(total, Number(months), startOn) : null;
  const first = split?.[0];
  const last = split?.at(-1);
  const shortDate = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00`), { day: "numeric", month: "numeric", year: "numeric" });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="categoryId">{common("category")}</Label>
        <select id="categoryId" name="categoryId" required className={selectClass}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {label(c)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="total">{t("total")}</Label>
        <MoneyInput key={`total-${resetKey}`} id="total" name="total" placeholder="0" required onValueChange={setTotal} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="months">{t("months")}</Label>
        <Input
          id="months"
          name="months"
          type="number"
          inputMode="numeric"
          min={MIN_INSTALLMENT_MONTHS}
          max={MAX_INSTALLMENT_MONTHS}
          step={1}
          required
          value={months}
          onChange={(e) => setMonths(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="startOn">{t("startOn")}</Label>
        <Input id="startOn" name="startOn" type="date" required value={startOn} onChange={(e) => setStartOn(e.target.value)} />
      </div>

      {first && last && (
        <p className="rounded-2xl bg-muted p-3 text-sm">
          {t("preview", { amount: formatVnd(first.amount), start: shortDate(first.occurredOn), end: shortDate(last.occurredOn) })}
          {last.amount !== first.amount && ` ${t("previewLast", { amount: formatVnd(last.amount) })}`}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="note">{common("note")}</Label>
        <Input key={`note-${resetKey}`} id="note" name="note" maxLength={200} placeholder={t("notePlaceholder")} />
      </div>

      <FormMessage state={state} success={t("saved", { count: savedMonths })} />

      <Button type="submit" size="lg" disabled={isPending || categories.length === 0}>
        {isPending ? common("saving") : t("submit")}
      </Button>
    </form>
  );
}
