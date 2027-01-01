"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";

import { FormMessage } from "@/components/budget/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import { useFormAction } from "@/lib/use-server-action";

import { changePassword, deleteAccount, updateDisplayName, type PasswordState } from "./actions";

export function DisplayNameForm({ displayName }: { displayName: string }) {
  const t = useTranslations("settings.profile");
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(updateDisplayName, {});
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">{t("displayName")}</Label>
        <Input id="displayName" name="displayName" defaultValue={displayName} maxLength={60} required />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? t("saving") : t("save")}
        </Button>
        <FormMessage state={state} success={t("saved")} />
      </div>
    </form>
  );
}

export function PasswordForm() {
  const t = useTranslations("settings.password");
  const [state, formAction, isPending] = useFormAction<PasswordState, FormData>(changePassword, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t("new")}</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm">{t("confirm")}</Label>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? t("saving") : t("save")}
        </Button>
        {state.error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {t(`errors.${state.error}`)}
          </p>
        )}
        {state.ok && (
          <p role="status" className="text-sm font-medium text-secondary-foreground">
            {t("saved")}
          </p>
        )}
      </div>
    </form>
  );
}

const DATASETS = ["transactions", "plans", "savings", "investments"] as const;

export function ExportLinks() {
  const t = useTranslations("settings.export");
  return (
    <div className="flex flex-wrap gap-2">
      {DATASETS.map((d) => (
        <Button key={d} asChild variant="outline" size="sm">
          {/* A plain link: the browser downloads the CSV the route returns. */}
          <a href={`/dashboard/settings/export/${d}`} download>
            <Download /> {t(d)}
          </a>
        </Button>
      ))}
    </div>
  );
}

export function DeleteAccountForm() {
  const t = useTranslations("settings.delete");
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(deleteAccount, {});
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor="delete-confirm">{t("typeToConfirm")}</Label>
        <Input id="delete-confirm" name="confirm" autoComplete="off" required className="sm:max-w-60" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="destructive" disabled={isPending}>
          {isPending ? t("deleting") : t("submit")}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
