"use client";

import { useActionState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Copy } from "lucide-react";

import { copyPreviousPlan, savePlan, type ActionState } from "@/app/dashboard/actions";
import { CategoryIcon, useCategoryLabel } from "@/components/budget/category-badge";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatVnd } from "@/lib/budget/money";
import type { MonthKey } from "@/lib/budget/month";
import type { Category } from "@/lib/budget/types";

export function PlanForm({
  month,
  categories,
  planned,
  lastSpent,
  canCopyPrevious,
}: {
  month: MonthKey;
  categories: Category[];
  planned: Record<string, number>;
  lastSpent: Record<string, number>;
  canCopyPrevious: boolean;
}) {
  const t = useTranslations("plan");
  const label = useCategoryLabel();
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(savePlan, {});
  const [isCopying, startCopy] = useTransition();
  const total = Object.values(planned).reduce((sum, v) => sum + v, 0);

  return (
    <div className="flex flex-col gap-4">
      {canCopyPrevious && (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">{t("copyHint")}</p>
          <Button
            type="button"
            variant="secondary"
            disabled={isCopying}
            onClick={() => startCopy(async () => void (await copyPreviousPlan(month)))}
          >
            <Copy /> {t("copy")}
          </Button>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6">
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="month" value={month} />
            <ul className="flex flex-col divide-y divide-border">
              {categories.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <CategoryIcon category={c} />
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`plan-${c.id}`} className="block text-sm font-semibold break-words">
                      {label(c)}
                    </label>
                    {lastSpent[c.id] ? (
                      <p className="text-xs text-muted-foreground">{t("lastMonth", { amount: formatVnd(lastSpent[c.id]) })}</p>
                    ) : null}
                  </div>
                  <div className="w-32 shrink-0 sm:w-48">
                    <MoneyInput id={`plan-${c.id}`} name={`plan:${c.id}`} defaultValue={planned[c.id]} placeholder="0" />
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {t("total")} <span className="font-bold text-foreground tabular-nums">{formatVnd(total)}</span>
              </p>
              <div className="flex items-center gap-3">
                <FormMessage state={state} success={t("saved")} />
                <Button type="submit" size="lg" disabled={isPending}>
                  {isPending ? t("saving") : t("save")}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
