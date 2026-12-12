"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import { addCategory, type ActionState } from "@/app/dashboard/actions";
import { FormMessage } from "@/components/budget/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORY_COLORS, CATEGORY_ICONS } from "@/lib/budget/categories";
import { cn } from "@/lib/utils";

export function AddCategoryForm() {
  const t = useTranslations("categories");
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(addCategory, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      <fieldset className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
        <legend className="sr-only">{t("kind")}</legend>
        {(["expense", "income"] as const).map((kind) => (
          <label key={kind} className="cursor-pointer">
            <input type="radio" name="kind" value={kind} defaultChecked={kind === "expense"} className="peer sr-only" />
            <span className="block rounded-full py-2 text-center text-sm font-semibold text-muted-foreground transition-colors peer-checked:bg-card peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
              {t(kind)}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="name">{t("name")}</Label>
        <Input id="name" name="name" maxLength={60} required placeholder={t("namePlaceholder")} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("icon")}</legend>
        <div className="grid grid-cols-8 gap-1.5">
          {Object.entries(CATEGORY_ICONS).map(([key, Icon], i) => (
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
          {Object.entries(CATEGORY_COLORS).map(([key, classes], i) => (
            <label key={key} className="cursor-pointer">
              <input type="radio" name="color" value={key} defaultChecked={i === 0} className="peer sr-only" aria-label={key} />
              <span className={cn("block size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring", classes)} />
            </label>
          ))}
        </div>
      </fieldset>

      <FormMessage state={state} success={t("added")} />

      <Button type="submit" disabled={isPending}>
        {isPending ? t("saving") : t("add")}
      </Button>
    </form>
  );
}
