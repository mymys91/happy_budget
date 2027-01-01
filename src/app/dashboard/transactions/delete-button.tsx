"use client";

import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";

import { deleteTransaction } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { useActionTransition } from "@/lib/use-server-action";

export function DeleteTransactionButton({ id }: { id: string }) {
  const t = useTranslations("transactions");
  const [isPending, startTransition] = useActionTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("delete")}
      disabled={isPending}
      className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
      onClick={() => {
        if (!window.confirm(t("confirmDelete"))) return;
        startTransition(async () => {
          await deleteTransaction(id);
        });
      }}
    >
      <Trash2 />
    </Button>
  );
}
