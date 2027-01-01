"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check, Pencil } from "lucide-react";

import { useCategoryLabel } from "@/components/budget/category-badge";
import { ConfirmActionButton } from "@/components/budget/confirm-action-button";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import { categoryColor } from "@/lib/budget/categories";
import { formatVnd } from "@/lib/budget/money";
import type { Category } from "@/lib/budget/types";
import { reminderIcon } from "@/lib/reminders/icons";
import { dueStatus, nextDueAfter, type DueStatus, type Reminder } from "@/lib/reminders/schedule";
import { useFormAction } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { completeReminder, deleteReminder } from "./actions";
import { ReminderForm, selectClass } from "./reminder-form";

const STATUS_STYLES: Record<DueStatus, string> = {
  overdue: "bg-destructive/10 text-destructive",
  today: "bg-accent text-accent-foreground",
  soon: "bg-accent text-accent-foreground",
  later: "bg-muted text-muted-foreground",
};

/** One reminder: what, how often, when it is due, with Done / Edit / Delete. */
export function ReminderItem({ reminder, categories, today }: { reminder: Reminder; categories: Category[]; today: string }) {
  const t = useTranslations("reminders");
  const format = useFormatter();
  const [mode, setMode] = useState<"view" | "done" | "edit">("view");
  const backToView = useCallback(() => setMode("view"), []);
  const Icon = reminderIcon(reminder.icon);
  const { days, status } = dueStatus(reminder, today);
  const date = (iso: string) => format.dateTime(new Date(`${iso}T00:00:00`), { day: "numeric", month: "numeric", year: "numeric" });

  if (mode === "edit") {
    return (
      <li className="py-4">
        <ReminderForm categories={categories} reminder={reminder} onDone={backToView} />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", categoryColor(reminder.color))}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{reminder.name}</p>
          <p className="text-xs text-muted-foreground">
            {t(`every.${reminder.interval_unit}`, { count: reminder.interval_count })}
            {reminder.amount !== null && <> · {formatVnd(reminder.amount)}</>}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className={cn("rounded-full px-2 py-0.5 font-semibold", STATUS_STYLES[status])}>
              {t(`status.${status}`, { days: Math.abs(days) })}
            </span>
            <span className="text-muted-foreground">{t("dueOn", { date: date(reminder.next_due_on) })}</span>
            {reminder.last_done_on && <span className="text-muted-foreground">· {t("lastDone", { date: date(reminder.last_done_on) })}</span>}
          </p>
          {reminder.note && <p className="mt-1 text-xs text-muted-foreground italic">{reminder.note}</p>}
        </div>
        <div className="flex shrink-0 items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            onClick={() => setMode("edit")}
            aria-label={t("edit")}
            title={t("edit")}
          >
            <Pencil />
          </Button>
          <ConfirmActionButton action={deleteReminder.bind(null, reminder.id)} label={t("delete")} confirmText={t("confirmDelete")} icon="trash" />
        </div>
      </div>

      {mode === "done" ? (
        <DoneForm reminder={reminder} categories={categories} today={today} onDone={backToView} />
      ) : (
        <Button type="button" variant={status === "later" ? "outline" : "secondary"} size="sm" className="self-start" onClick={() => setMode("done")}>
          <Check /> {t("done")}
        </Button>
      )}
    </li>
  );
}

/** Asks the day it was done and, optionally, logs the cost as an expense. */
function DoneForm({ reminder, categories, today, onDone }: { reminder: Reminder; categories: Category[]; today: string; onDone: () => void }) {
  const t = useTranslations("reminders.doneForm");
  const format = useFormatter();
  const label = useCategoryLabel();
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(completeReminder, {});
  const [doneOn, setDoneOn] = useState(today);
  const [logExpense, setLogExpense] = useState(reminder.amount !== null && reminder.category_id !== null);
  const idPrefix = `done-${reminder.id}`;
  const next = /^\d{4}-\d{2}-\d{2}$/.test(doneOn) ? nextDueAfter(reminder, doneOn) : null;

  useEffect(() => {
    if (state.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-2xl bg-muted p-3">
      <p className="text-sm font-semibold">{t("title")}</p>
      <input type="hidden" name="reminderId" value={reminder.id} />
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-date`}>{t("date")}</Label>
        <Input id={`${idPrefix}-date`} name="doneOn" type="date" required value={doneOn} onChange={(e) => setDoneOn(e.target.value)} />
        {next && (
          <p className="text-xs text-muted-foreground">
            {t("next", { date: format.dateTime(new Date(`${next}T00:00:00`), { day: "numeric", month: "numeric", year: "numeric" }) })}
          </p>
        )}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="logExpense"
          checked={logExpense}
          onChange={(e) => setLogExpense(e.target.checked)}
          className="size-4 accent-primary"
        />
        {t("logExpense")}
      </label>

      {logExpense && (
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-amount`}>{t("amount")}</Label>
            <MoneyInput id={`${idPrefix}-amount`} name="amount" defaultValue={reminder.amount} placeholder="0" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-category`}>{t("category")}</Label>
            <select id={`${idPrefix}-category`} name="categoryId" required defaultValue={reminder.category_id ?? ""} className={selectClass}>
              <option value="" disabled>
                —
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {label(c)}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <FormMessage state={state} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? t("saving") : t("submit")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
