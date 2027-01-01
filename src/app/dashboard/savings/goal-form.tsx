"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import { CATEGORY_COLORS } from "@/lib/budget/categories";
import { todayIso } from "@/lib/budget/month";
import { GOAL_ICONS } from "@/lib/savings/icons";
import { addDays } from "@/lib/reminders/schedule";
import type { SavingsGoal } from "@/lib/savings/progress";
import { useFormAction } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { addGoal, updateGoal } from "./actions";

type GoalFormProps = {
  /** Edit this goal. Without it the form adds a new goal. */
  goal?: SavingsGoal;
  /** Called after a successful edit, and by the Cancel button (edit mode only). */
  onDone?: () => void;
};

/** Add or edit a savings goal: name, target, start date, deadline, icon and color. */
export function GoalForm({ goal, onDone }: GoalFormProps) {
  const t = useTranslations("savings.goalForm");
  const editing = goal !== undefined;
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(editing ? updateGoal : addGoal, {});
  const formRef = useRef<HTMLFormElement>(null);
  // Bumped after each add so the money field (which keeps its own state) clears too.
  const [resetKey, setResetKey] = useState(0);
  const [startedOn, setStartedOn] = useState(goal?.started_on ?? todayIso());
  // Unique ids so several goal forms on one page don't clash.
  const idPrefix = goal ? `goal-${goal.id}` : "goal-new";

  useEffect(() => {
    if (!state.ok) return;
    if (editing) {
      onDone?.();
    } else {
      formRef.current?.reset();
      setResetKey((k) => k + 1);
      setStartedOn(todayIso());
    }
  }, [state, editing, onDone]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      {goal && <input type="hidden" name="goalId" value={goal.id} />}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-name`}>{t("name")}</Label>
        <Input
          id={`${idPrefix}-name`}
          name="name"
          maxLength={60}
          required
          defaultValue={goal?.name}
          placeholder={t("namePlaceholder")}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-target`}>{t("target")}</Label>
        <MoneyInput key={resetKey} id={`${idPrefix}-target`} name="target" defaultValue={goal?.target} placeholder="0" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-started`}>{t("startedOn")}</Label>
        <Input
          id={`${idPrefix}-started`}
          name="started_on"
          type="date"
          required
          value={startedOn}
          onChange={(e) => setStartedOn(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-deadline`}>{t("deadline")}</Label>
        <Input id={`${idPrefix}-deadline`} name="deadline" type="date" min={startedOn ? addDays(startedOn, 1) : undefined} defaultValue={goal?.deadline ?? ""} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("icon")}</legend>
        <div className="grid grid-cols-9 gap-1.5">
          {Object.entries(GOAL_ICONS).map(([key, Icon], i) => (
            <label key={key} className="cursor-pointer">
              <input
                type="radio"
                name="icon"
                value={key}
                defaultChecked={goal ? goal.icon === key : i === 0}
                className="peer sr-only"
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
                defaultChecked={key === (goal?.color ?? "mint")}
                className="peer sr-only"
                aria-label={key}
              />
              <span className={cn("block size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring", classes)} />
            </label>
          ))}
        </div>
      </fieldset>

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
