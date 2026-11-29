"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { addTransaction, type ActionState } from "@/app/dashboard/actions";
import { useCategoryLabel } from "@/components/budget/category-badge";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Category, CategoryKind } from "@/lib/budget/types";
import { cn } from "@/lib/utils";

export function TransactionForm({
  income,
  expense,
  defaultDate,
}: {
  income: Category[];
  expense: Category[];
  defaultDate: string;
}) {
  const t = useTranslations("transactions.form");
  const label = useCategoryLabel();
  const [kind, setKind] = useState<CategoryKind>("expense");
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(addTransaction, {});
  // Bumped after each successful save to clear the amount and note but keep kind, category and date.
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    if (state.ok) setResetKey((k) => k + 1);
  }, [state]);

  const options = kind === "income" ? income : expense;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div role="radiogroup" aria-label={t("kind")} className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
        {(["expense", "income"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={cn(
              "cursor-pointer rounded-full py-2 text-sm font-semibold transition-colors",
              kind === k ? "bg-card shadow-sm" : "text-muted-foreground",
            )}
          >
            {t(k)}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="categoryId">{t("category")}</Label>
        <select
          key={kind}
          id="categoryId"
          name="categoryId"
          required
          className="h-11 w-full rounded-xl border border-border bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
        >
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {label(c)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">{t("amount")}</Label>
        <MoneyInput key={`amount-${resetKey}`} id="amount" name="amount" placeholder="0" required />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="occurredOn">{t("date")}</Label>
        <Input id="occurredOn" name="occurredOn" type="date" defaultValue={defaultDate} required />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="note">{t("note")}</Label>
        <Input key={`note-${resetKey}`} id="note" name="note" maxLength={200} placeholder={t("notePlaceholder")} />
      </div>

      <FormMessage state={state} success={t("saved")} />

      <Button type="submit" size="lg" disabled={isPending || options.length === 0}>
        {isPending ? t("saving") : t("submit")}
      </Button>
    </form>
  );
}
