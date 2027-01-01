"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import type { LinkOptions } from "@/lib/budget/links";
import type { Category } from "@/lib/budget/types";
import { cn } from "@/lib/utils";

import { InstallmentForm } from "./installment-form";
import { TransactionForm } from "./transaction-form";

const TABS = ["expense", "installment", "income"] as const;

/** The "Add new" card: pick what to log, then fill in the matching form. */
export function EntryForm({
  income,
  expense,
  defaultDate,
  linkOptions,
}: {
  income: Category[];
  expense: Category[];
  defaultDate: string;
  linkOptions: LinkOptions;
}) {
  const t = useTranslations("transactions.form");
  const [tab, setTab] = useState<(typeof TABS)[number]>("expense");

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label={t("kind")} className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "cursor-pointer rounded-full py-2 text-sm font-semibold transition-colors",
              tab === value ? "bg-card shadow-sm" : "text-muted-foreground",
            )}
          >
            {t(value)}
          </button>
        ))}
      </div>

      {tab === "installment" ? (
        <InstallmentForm categories={expense} defaultDate={defaultDate} />
      ) : (
        <TransactionForm
          kind={tab}
          categories={tab === "income" ? income : expense}
          defaultDate={defaultDate}
          linkOptions={linkOptions}
        />
      )}
    </div>
  );
}
