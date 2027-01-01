"use client";

import { useEffect, useId } from "react";
import { useTranslations } from "next-intl";

import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import type { SavingsEntry } from "@/lib/savings/progress";
import { useFormAction } from "@/lib/use-server-action";

import { renewSavingsEntry } from "./actions";
import { ExpectedInterestField } from "./expected-interest-field";
import { MaturityField } from "./maturity-field";

/** For a matured deposit: keep the interest received and start the next term, if there is one. */
export function RenewForm({ entry, maturedOn, onDone }: { entry: SavingsEntry; maturedOn: string; onDone: () => void }) {
  const t = useTranslations("savings");
  const id = useId();
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(renewSavingsEntry, {});

  useEffect(() => {
    if (state.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-2xl bg-muted p-3">
      <input type="hidden" name="entryId" value={entry.id} />
      <input type="hidden" name="maturedOn" value={maturedOn} />
      <input type="hidden" name="note" value={entry.note ?? ""} />
      <p className="text-sm font-semibold">{t("renew.title")}</p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{t("renew.interestReceived")}</Label>
        <MoneyInput id={id} name="interestReceived" defaultValue={entry.expected_interest} placeholder="0" aria-describedby={`${id}-hint`} autoFocus />
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {t("renew.interestReceivedHint")}
        </p>
      </div>
      <p className="text-sm font-semibold">{t("renew.nextTerm")}</p>
      <div className="grid items-start gap-3 sm:grid-cols-2 sm:gap-2">
        <ExpectedInterestField />
        <MaturityField depositedOn={maturedOn} />
      </div>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? t("entry.saving") : t("entry.submit")}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          {t("entry.cancel")}
        </Button>
      </div>
    </form>
  );
}
