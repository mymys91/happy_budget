"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link2, Pencil } from "lucide-react";

import { ConfirmActionButton } from "@/components/budget/confirm-action-button";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionState } from "@/lib/action-helpers";
import { formatVnd } from "@/lib/budget/money";
import type { SavingsEntry } from "@/lib/savings/progress";
import { cn } from "@/lib/utils";

import { deleteSavingsEntry, updateSavingsEntry } from "./actions";
import { ExpectedInterestField } from "./expected-interest-field";

/** One line of a goal's history, with an inline form to fix the amount, date or note. */
export function SavingsEntryRow({ entry }: { entry: SavingsEntry }) {
  const t = useTranslations("savings");
  const format = useFormatter();
  const [editing, setEditing] = useState(false);
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(updateSavingsEntry, {});
  const isIn = entry.amount > 0;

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
            <Input name="occurredOn" type="date" defaultValue={entry.occurred_on} required aria-label={t("entry.date")} />
          </div>
          {isIn && <ExpectedInterestField defaultValue={entry.expected_interest} />}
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

  return (
    <li className="flex items-center gap-2 py-2 text-sm">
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
        onClick={() => setEditing(true)}
        aria-label={t("editEntry")}
        title={t("editEntry")}
      >
        <Pencil />
      </Button>
      <ConfirmActionButton action={deleteSavingsEntry.bind(null, entry.id)} label={t("deleteEntry")} confirmText={t("confirmDeleteEntry")} icon="trash" />
    </li>
  );
}
