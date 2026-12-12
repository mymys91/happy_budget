"use client";

import { useTranslations } from "next-intl";

import type { ActionState } from "@/app/dashboard/actions";

/** Shows the result of a server action in the user's language. */
export function FormMessage({ state, success }: { state: ActionState; success?: string }) {
  const t = useTranslations("budgetErrors");
  if (state.error) {
    return (
      <p role="alert" className="text-sm font-medium text-destructive">
        {t(state.error)}
      </p>
    );
  }
  if (state.ok && success) {
    return (
      <p role="status" className="text-sm font-medium text-secondary-foreground">
        {success}
      </p>
    );
  }
  return null;
}
