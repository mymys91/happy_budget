"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import { addCategory, type ActionState } from "@/app/dashboard/actions";
import { FormMessage } from "@/components/budget/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormAction } from "@/lib/use-server-action";

import { CategoryStylePicker } from "./style-picker";

export function AddCategoryForm() {
  const t = useTranslations("categories");
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(addCategory, {});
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

      <CategoryStylePicker />

      <FormMessage state={state} success={t("added")} />

      <Button type="submit" disabled={isPending}>
        {isPending ? t("saving") : t("add")}
      </Button>
    </form>
  );
}
