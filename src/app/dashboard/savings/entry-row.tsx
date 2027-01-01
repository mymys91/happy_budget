"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link2, Pencil, TriangleAlert } from "lucide-react";

import { ConfirmActionButton } from "@/components/budget/confirm-action-button";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionState } from "@/lib/action-helpers";
import { formatVnd } from "@/lib/budget/money";
import { daysPastMaturity, type SavingsEntry } from "@/lib/savings/progress";
import { useFormAction } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { deleteSavingsEntry, updateSavingsEntry } from "./actions";
import { ExpectedInterestField } from "./expected-interest-field";
import { MaturityField } from "./maturity-field";
import { RenewForm } from "./renew-form";

/** One line of a goal's history, with an inline form to fix it. A matured deposit gets a warning label that opens the renewal form. */
export function SavingsEntryRow({ entry, today }: { entry: SavingsEntry; today: string }) {
  const t = useTranslations("savings");
  const format = useFormatter();
  const [editing, setEditing] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const stopRenewing = useCallback(() => setRenewing(false), []);
  const [occurredOn, setOccurredOn] = useState(entry.occurred_on);
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(updateSavingsEntry, {});
  const isIn = entry.amount > 0;
  const daysPast = daysPastMaturity(entry, today);

  function startEditing() {
    setOccurredOn(entry.occurred_on);
    setEditing(true);
  }

  useEffect(() => {
    if (state.ok) setEditing(false);
  }, [state]);

  if (editing) {
    return (
      <li className="py-2">
        <form action={formAction} className="flex flex-col gap-2 rounded-2xl bg-muted p-3">
          <input type="hidden" name="entryId" value={entry.id} />
          <input type="hidden" name="direction" value={isIn ? "in" : "out"} />
          <div className="grid gap-2 sm:grid-cols-2">
            <MoneyInput name="amount" defaultValue={Math.abs(entry.amount)} required aria-label={t("entry.amount")} autoFocus />
            <Input name="occurredOn" type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} required aria-label={t("entry.date")} />
          </div>
          {isIn && (
            <div className="grid items-start gap-3 sm:grid-cols-2 sm:gap-2">
              <ExpectedInterestField defaultValue={entry.expected_interest} />
              <MaturityField defaultValue={entry.matures_on} depositedOn={occurredOn} />
            </div>
          )}
          <Input name="note" defaultValue={entry.note ?? ""} maxLength={200} placeholder={t("entry.notePlaceholder")} aria-label={t("entry.note")} />
          {entry.transaction_id && <p className="text-xs text-muted-foreground">{t("linkedEditNote")}</p>}
          <FormMessage state={state} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? t("entry.saving") : t("entry.submit")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
              {t("entry.cancel")}
            </Button>
          </div>
        </form>
      </li>
    );
  }

  if (renewing && entry.matures_on) {
    return (
      <li className="py-2">
        <RenewForm entry={entry} maturedOn={entry.matures_on} onDone={stopRenewing} />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 text-sm">
      <span className="w-12 shrink-0 text-xs text-muted-foreground">
        {format.dateTime(new Date(`${entry.occurred_on}T00:00:00`), { day: "numeric", month: "numeric" })}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-1 text-muted-foreground">
        {entry.transaction_id && <Link2 className="size-3.5 shrink-0" aria-label={t("linked")} />}
        <span className="truncate">{entry.note}</span>
      </span>
      <span className="text-right tabular-nums">
        <span className={cn("block font-semibold", isIn ? "text-secondary-foreground" : "text-destructive")}>
          {isIn ? "+" : "−"}
          {formatVnd(Math.abs(entry.amount))}
        </span>
        {entry.expected_interest > 0 && (
          <span className="block text-xs text-muted-foreground">{t("entryInterest", { amount: formatVnd(entry.expected_interest) })}</span>
        )}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0 text-muted-foreground"
        onClick={startEditing}
        aria-label={t("editEntry")}
        title={t("editEntry")}
      >
        <Pencil />
      </Button>
      <ConfirmActionButton action={deleteSavingsEntry.bind(null, entry.id)} label={t("deleteEntry")} confirmText={t("confirmDeleteEntry")} icon="trash" />
      {entry.matures_on && (
        // A line of its own, so it also fits on phones. Lines up with the note above.
        <div className="flex basis-full flex-wrap items-center gap-x-2 gap-y-1 pl-14 text-xs text-muted-foreground">
          <span>
            {t("maturesOn", {
              date: format.dateTime(new Date(`${entry.matures_on}T00:00:00`), { day: "numeric", month: "numeric", year: "numeric" }),
            })}
          </span>
          {daysPast > 0 && (
            <button
              type="button"
              onClick={() => setRenewing(true)}
              className="flex items-center gap-1 rounded-xl bg-destructive/10 px-2 py-1 text-left font-semibold text-destructive hover:bg-destructive/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <TriangleAlert className="size-3.5 shrink-0" />
              {t("matured", { days: daysPast })}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
