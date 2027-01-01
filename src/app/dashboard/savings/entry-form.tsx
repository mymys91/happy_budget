"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Minus, Plus } from "lucide-react";

import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionState } from "@/lib/action-helpers";
import { useFormAction } from "@/lib/use-server-action";

import { addSavingsEntry } from "./actions";
import { ExpectedInterestField } from "./expected-interest-field";
import { MaturityField } from "./maturity-field";

/** Collapsed to two buttons; opens a small form to put money in or take it out. */
export function SavingsEntryForm({ goalId, today }: { goalId: string; today: string }) {
  const t = useTranslations("savings.entry");
  const [direction, setDirection] = useState<"in" | "out" | null>(null);
  const [occurredOn, setOccurredOn] = useState(today);
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(addSavingsEntry, {});

  useEffect(() => {
    if (!state.ok) return;
    setDirection(null);
    setOccurredOn(today);
  }, [state, today]);

  if (!direction) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setDirection("in")}>
            <Plus /> {t("in")}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setDirection("out")}>
            <Minus /> {t("out")}
          </Button>
        </div>
        <FormMessage state={state} success={t("saved")} />
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-2xl bg-muted p-3">
      <input type="hidden" name="goalId" value={goalId} />
      <input type="hidden" name="direction" value={direction} />
      <p className="text-sm font-semibold">{direction === "in" ? t("inTitle") : t("outTitle")}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <MoneyInput name="amount" placeholder="0" required aria-label={t("amount")} autoFocus />
        <Input name="occurredOn" type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} required aria-label={t("date")} />
      </div>
      {direction === "in" && (
        <div className="grid items-start gap-3 sm:grid-cols-2 sm:gap-2">
          <ExpectedInterestField />
          <MaturityField depositedOn={occurredOn} />
        </div>
      )}
      <Input name="note" maxLength={200} placeholder={t("notePlaceholder")} aria-label={t("note")} />
      <FormMessage state={state} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? t("saving") : t("submit")}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setDirection(null)}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
