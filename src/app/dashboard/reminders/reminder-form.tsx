"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { useCategoryLabel } from "@/components/budget/category-badge";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import { CATEGORY_COLORS } from "@/lib/budget/categories";
import type { Category } from "@/lib/budget/types";
import { REMINDER_ICONS } from "@/lib/reminders/icons";
import { INTERVAL_UNITS, type Reminder } from "@/lib/reminders/schedule";
import { useFormAction } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { addReminder, updateReminder } from "./actions";

export const selectClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

type ReminderFormProps = {
  /** Expense categories the cost can be logged under. */
  categories: Category[];
  /** Edit this reminder. Without it the form adds a new one. */
  reminder?: Reminder;
  /** Called after a successful edit, and by the Cancel button (edit mode only). */
  onDone?: () => void;
};

/** Add or edit a recurring expense: name, how often, dates, usual cost, icon and color. */
export function ReminderForm({ categories, reminder, onDone }: ReminderFormProps) {
  const t = useTranslations("reminders.form");
  const label = useCategoryLabel();
  const editing = reminder !== undefined;
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(editing ? updateReminder : addReminder, {});
  const formRef = useRef<HTMLFormElement>(null);
  // Bumped after each add so the money field (which keeps its own state) clears too.
  const [resetKey, setResetKey] = useState(0);
  // Unique ids so several forms on one page don't clash.
  const id = (field: string) => `${reminder ? `reminder-${reminder.id}` : "reminder-new"}-${field}`;

  useEffect(() => {
    if (!state.ok) return;
    if (editing) {
      onDone?.();
    } else {
      formRef.current?.reset();
      setResetKey((k) => k + 1);
    }
  }, [state, editing, onDone]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      {reminder && <input type="hidden" name="reminderId" value={reminder.id} />}

      <div className="flex flex-col gap-2">
        <Label htmlFor={id("name")}>{t("name")}</Label>
        <Input id={id("name")} name="name" maxLength={60} required defaultValue={reminder?.name} placeholder={t("namePlaceholder")} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("every")}</legend>
        <div className="grid grid-cols-[5rem_1fr] gap-2">
          <Input
            name="intervalCount"
            type="number"
            min={1}
            max={120}
            required
            defaultValue={reminder?.interval_count ?? 1}
            aria-label={t("everyCount")}
            className="text-right tabular-nums"
          />
          <select name="intervalUnit" defaultValue={reminder?.interval_unit ?? "month"} aria-label={t("everyUnit")} className={selectClass}>
            {INTERVAL_UNITS.map((u) => (
              <option key={u} value={u}>
                {t(`units.${u}`)}
              </option>
            ))}
          </select>
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={id("last")}>{t("lastDoneOn")}</Label>
          <Input id={id("last")} name="lastDoneOn" type="date" defaultValue={reminder?.last_done_on ?? ""} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={id("next")}>{t("nextDueOn")}</Label>
          <Input id={id("next")} name="nextDueOn" type="date" defaultValue={reminder?.next_due_on ?? ""} />
        </div>
        <p className="col-span-full text-xs text-muted-foreground">{t("datesHint")}</p>
      </div>

      {/* items-end keeps both boxes level when the long label wraps on phones. */}
      <div className="grid grid-cols-2 items-end gap-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={id("amount")}>
            {t("amount")} <span className="font-normal text-muted-foreground">({t("optional")})</span>
          </Label>
          <MoneyInput key={resetKey} id={id("amount")} name="amount" defaultValue={reminder?.amount} placeholder="0" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={id("category")}>{t("category")}</Label>
          <select id={id("category")} name="categoryId" defaultValue={reminder?.category_id ?? ""} className={selectClass}>
            <option value="">{t("noCategory")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {label(c)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("icon")}</legend>
        <div className="grid grid-cols-9 gap-1.5">
          {Object.entries(REMINDER_ICONS).map(([key, Icon], i) => (
            <label key={key} className="cursor-pointer">
              <input
                type="radio"
                name="icon"
                value={key}
                defaultChecked={reminder ? reminder.icon === key : i === 0}
                className="peer sr-only"
                aria-label={key}
              />
              <span className="grid aspect-square place-items-center rounded-xl border border-transparent text-muted-foreground peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                <Icon className="size-4" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("color")}</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(CATEGORY_COLORS).map(([key, classes]) => (
            <label key={key} className="cursor-pointer">
              <input
                type="radio"
                name="color"
                value={key}
                defaultChecked={key === (reminder?.color ?? "sky")}
                className="peer sr-only"
                aria-label={key}
              />
              <span
                className={cn(
                  "block size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                  classes,
                )}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor={id("note")}>{t("note")}</Label>
        <Input id={id("note")} name="note" maxLength={200} defaultValue={reminder?.note ?? ""} placeholder={t("notePlaceholder")} />
      </div>

      <FormMessage state={state} success={editing ? undefined : t("added")} />
      <div className="flex gap-2">
        <Button type="submit" disabled={isPending} className={editing ? undefined : "w-full"}>
          {isPending ? t("saving") : editing ? t("save") : t("submit")}
        </Button>
        {editing && (
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}
