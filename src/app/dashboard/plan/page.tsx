import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Tags } from "lucide-react";

import { MonthSwitcher } from "@/components/budget/month-switcher";
import { Button } from "@/components/ui/button";
import { plannableOfKind } from "@/lib/budget/categories";
import { resolveMonth, shiftMonth } from "@/lib/budget/month";
import { loadCategories, loadMonthStartDay, loadPlans, loadTransactions } from "@/lib/budget/queries";

import { PageHeader } from "../page-header";
import { PlanForm } from "./plan-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("plan");
  return { title: t("title") };
}

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const startDay = await loadMonthStartDay();
  const month = resolveMonth((await searchParams).month, startDay);
  const previous = shiftMonth(month, -1);
  const t = await getTranslations("plan");

  const [categories, plans, previousPlans, previousTransactions] = await Promise.all([
    loadCategories(),
    loadPlans(month),
    loadPlans(previous),
    loadTransactions(previous, startDay),
  ]);

  const plannedIds = new Set(plans.map((p) => p.category_id));

  // Last month's real spending per category, shown as a hint next to each field.
  const lastSpent: Record<string, number> = {};
  for (const tx of previousTransactions) lastSpent[tx.category_id] = (lastSpent[tx.category_id] ?? 0) + tx.amount;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")}>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSwitcher month={month} startDay={startDay} basePath="/dashboard/plan" />
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/categories">
              <Tags /> {t("manageCategories")}
            </Link>
          </Button>
        </div>
      </PageHeader>
      <PlanForm
        key={month}
        month={month}
        income={plannableOfKind(categories, "income", month, plannedIds)}
        expense={plannableOfKind(categories, "expense", month, plannedIds)}
        planned={Object.fromEntries(plans.map((p) => [p.category_id, p.amount]))}
        lastSpent={lastSpent}
        canCopyPrevious={plans.length === 0 && previousPlans.length > 0}
      />
    </>
  );
}
