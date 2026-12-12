"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import { CATEGORY_COLORS } from "@/lib/budget/categories";
import { GOAL_ICONS } from "@/lib/savings/icons";
import { cn } from "@/lib/utils";

import { addGoal } from "./actions";

export function AddGoalForm() {
  const t = useTranslations("savings.goalForm");
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(addGoal, {});
  const formRef = useRef<HTMLFormElement>(null);
  // Bumped after each save so the money field (which keeps its own state) clears too.
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setResetKey((k) => k + 1);
    }
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="goal-name">{t("name")}</Label>
        <Input id="goal-name" name="name" maxLength={60} required placeholder={t("namePlaceholder")} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="goal-target">{t("target")}</Label>
        <MoneyInput key={resetKey} id="goal-target" name="target" placeholder="0" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="goal-deadline">{t("deadline")}</Label>
        <Input id="goal-deadline" name="deadline" type="date" />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("icon")}</legend>
        <div className="grid grid-cols-9 gap-1.5">
          {Object.entries(GOAL_ICONS).map(([key, Icon], i) => (
            <label key={key} className="cursor-pointer">
              <input type="radio" name="icon" value={key} defaultChecked={i === 0} className="peer sr-only" />
              <span className="grid aspect-square place-items-center rounded-xl border border-transparent text-muted-foreground peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                <Icon className="size-4" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("color")}</legend>
        <div className="flex gap-2">
          {Object.entries(CATEGORY_COLORS).map(([key, classes]) => (
            <label key={key} className="cursor-pointer">
              <input type="radio" name="color" value={key} defaultChecked={key === "mint"} className="peer sr-only" aria-label={key} />
              <span className={cn("block size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring", classes)} />
            </label>
          ))}
        </div>
      </fieldset>

      <FormMessage state={state} success={t("added")} />
      <Button type="submit" disabled={isPending}>
        {isPending ? t("saving") : t("submit")}
      </Button>
    </form>
  );
}
