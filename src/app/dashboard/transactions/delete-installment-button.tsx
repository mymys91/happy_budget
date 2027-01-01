"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";

import { deleteInstallments } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { INSTALLMENT_DELETE_SCOPES } from "@/lib/budget/installments";
import { useActionTransition } from "@/lib/use-server-action";

/**
 * Delete button for one month of an installment expense: asks which months to delete.
 * The choices take a full row of their own, so the list row around it must be able to wrap.
 */
export function DeleteInstallmentButton({ id }: { id: string }) {
  const t = useTranslations("transactions.installmentDelete");
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useActionTransition();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("title")}
        aria-expanded={isOpen}
        disabled={isPending}
        className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
        onClick={() => setIsOpen((open) => !open)}
      >
        <Trash2 />
      </Button>

      {isOpen && (
        <div
          role="group"
          aria-label={t("title")}
          className="mt-2 flex w-full flex-wrap items-center gap-2 rounded-2xl bg-muted p-3"
        >
          <p className="w-full text-xs font-semibold text-muted-foreground">{t("title")}</p>
          {INSTALLMENT_DELETE_SCOPES.map((scope) => (
            <Button
              key={scope}
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              className="text-destructive"
              onClick={() =>
                startTransition(async () => {
                  await deleteInstallments(id, scope);
                  setIsOpen(false);
                })
              }
            >
              {t(scope)}
            </Button>
          ))}
          <Button type="button" variant="ghost" size="sm" disabled={isPending} onClick={() => setIsOpen(false)}>
            {t("cancel")}
          </Button>
        </div>
      )}
    </>
  );
}
