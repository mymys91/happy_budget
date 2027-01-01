"use client";

import { useState } from "react";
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
import { incomeShare } from "@/lib/budget/plan";
import type { Category } from "@/lib/budget/types";
import { useActionTransition, useFormAction } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

const sum = (ids: Category[], amounts: Record<string, number>) => ids.reduce((total, c) => total + (amounts[c.id] ?? 0), 0);

export function PlanForm({
  month,
  income,
  expense,
  planned,
  lastSpent,
  canCopyPrevious,
}: {
  month: MonthKey;
  income: Category[];
  expense: Category[];
  planned: Record<string, number>;
  lastSpent: Record<string, number>;
  canCopyPrevious: boolean;
}) {
  const t = useTranslations("plan");
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(savePlan, {});
  const [isCopying, startCopy] = useActionTransition();
  // Live amounts while typing, so totals and "% of income" update before saving.
  const [amounts, setAmounts] = useState<Record<string, number>>(planned);
  const setAmount = (id: string) => (amount: number) => setAmounts((prev) => ({ ...prev, [id]: amount }));

  const incomeTotal = sum(income, amounts);
  const expenseTotal = sum(expense, amounts);
  const left = incomeTotal - expenseTotal;
  const expenseShare = incomeShare(expenseTotal, incomeTotal);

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

      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="month" value={month} />

        <PlanSection title={t("incomeTitle")} total={incomeTotal}>
          {income.map((c) => (
            <PlanRow key={c.id} category={c} defaultValue={planned[c.id]} onValueChange={setAmount(c.id)} />
          ))}
        </PlanSection>

        <PlanSection title={t("expenseTitle")} total={expenseTotal}>
          {expense.map((c) => {
            const share = incomeShare(amounts[c.id] ?? 0, incomeTotal);
            return (
              <PlanRow
                key={c.id}
                category={c}
                defaultValue={planned[c.id]}
                onValueChange={setAmount(c.id)}
                hint={[
                  lastSpent[c.id] ? t("lastMonth", { amount: formatVnd(lastSpent[c.id]) }) : null,
                  share ? t("ofIncome", { percent: share }) : null,
                ]}
              />
            );
          })}
        </PlanSection>

        <Card>
          <CardContent className="flex flex-col gap-4 pt-6">
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <Summary label={t("plannedIncome")} value={formatVnd(incomeTotal)} />
              <Summary
                label={t("plannedExpense")}
                value={formatVnd(expenseTotal)}
                note={expenseShare !== null ? t("ofIncome", { percent: expenseShare }) : undefined}
              />
              <Summary
                label={t("leftOver")}
                value={formatVnd(left)}
                className={cn(left < 0 ? "text-destructive" : "text-[#24624a]")}
                note={left < 0 && incomeTotal > 0 ? t("overIncome") : undefined}
              />
            </dl>
            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <FormMessage state={state} success={t("saved")} />
              <Button type="submit" size="lg" disabled={isPending}>
                {isPending ? t("saving") : t("save")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}

function PlanSection({ title, total, children }: { title: string; total: number; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-bold">{title}</h2>
          <span className="text-sm font-semibold tabular-nums text-muted-foreground">{formatVnd(total)}</span>
        </div>
        <ul className="mt-2 flex flex-col divide-y divide-border">{children}</ul>
      </CardContent>
    </Card>
  );
}

function PlanRow({
  category,
  defaultValue,
  onValueChange,
  hint = [],
}: {
  category: Category;
  defaultValue?: number;
  onValueChange: (amount: number) => void;
  hint?: (string | null)[];
}) {
  const label = useCategoryLabel();
  const lines = hint.filter(Boolean);
  return (
    <li className="flex items-center gap-3 py-3">
      <CategoryIcon category={category} />
      <div className="min-w-0 flex-1">
        <label htmlFor={`plan-${category.id}`} className="block text-sm font-semibold break-words">
          {label(category)}
        </label>
        {lines.map((line) => (
          <p key={line} className="text-xs text-muted-foreground">
            {line}
          </p>
        ))}
      </div>
      <div className="w-40 shrink-0 sm:w-48">
        <MoneyInput
          id={`plan-${category.id}`}
          name={`plan:${category.id}`}
          defaultValue={defaultValue}
          onValueChange={onValueChange}
          placeholder="0"
        />
      </div>
    </li>
  );
}

function Summary({ label, value, note, className }: { label: string; value: string; note?: string; className?: string }) {
  return (
    <div className="rounded-2xl bg-muted px-4 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("text-lg font-bold tabular-nums", className)}>{value}</dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}
