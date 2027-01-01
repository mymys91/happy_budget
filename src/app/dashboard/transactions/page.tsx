import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { CalendarClock, CalendarRange, FileUp, Link2 } from "lucide-react";

import { CategoryIcon } from "@/components/budget/category-badge";
import { CategoryLabel } from "@/components/budget/category-label";
import { MonthSwitcher } from "@/components/budget/month-switcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { activeOfKind } from "@/lib/budget/categories";
import { formatVnd } from "@/lib/budget/money";
import { defaultEntryDate, resolveMonth } from "@/lib/budget/month";
import { loadLinkOptions, loadTransactionLinks, type TransactionLink } from "@/lib/budget/link-queries";
import { loadMonth, loadMonthStartDay } from "@/lib/budget/queries";
import { companyLabel } from "@/lib/invest/sources";
import type { Transaction } from "@/lib/budget/types";
import { cn } from "@/lib/utils";

import { PageHeader } from "../page-header";
import { DeleteTransactionButton } from "./delete-button";
import { DeleteInstallmentButton } from "./delete-installment-button";
import { EntryForm } from "./entry-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("transactions");
  return { title: t("title") };
}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const startDay = await loadMonthStartDay();
  const month = resolveMonth((await searchParams).month, startDay);
  const t = await getTranslations("transactions");
  const format = await getFormatter();
  const [{ categories, transactions }, linkOptions] = await Promise.all([loadMonth(month, startDay), loadLinkOptions()]);
  const links = await loadTransactionLinks(transactions.map((tx) => tx.id));
  const assets = await getTranslations("investments.assets");
  const linkLabel = (link: TransactionLink) =>
    link.kind === "goal" ? link.name : `${assets(link.asset)} · ${companyLabel(link.company)}`;
  const byId = new Map(categories.map((c) => [c.id, c]));

  // New entries default to today, or to the month's first day when looking at another month.
  const defaultDate = defaultEntryDate(month, startDay);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")}>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard/reminders">
              <CalendarClock />
              {t("remindersLink")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/transactions/import">
              <FileUp />
              {t("importLink")}
            </Link>
          </Button>
          <MonthSwitcher month={month} startDay={startDay} basePath="/dashboard/transactions" />
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[360px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("addTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <EntryForm
              key={month}
              income={activeOfKind(categories, "income")}
              expense={activeOfKind(categories, "expense")}
              defaultDate={defaultDate}
              linkOptions={linkOptions}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("listTitle", { count: transactions.length })}</CardTitle>
          </CardHeader>
          <CardContent>
            {transactions.length === 0 ? (
              <p className="rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
            ) : (
              <div className="flex flex-col gap-5">
                {groupByDate(transactions).map(([date, items]) => (
                  <section key={date}>
                    <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                      {format.dateTime(new Date(`${date}T00:00:00`), { weekday: "long", day: "numeric", month: "numeric" })}
                    </h3>
                    <ul className="flex flex-col divide-y divide-border">
                      {items.map((tx) => {
                        const category = byId.get(tx.category_id);
                        if (!category) return null;
                        const isIncome = category.kind === "income";
                        return (
                          <li key={tx.id} className="flex flex-wrap items-center gap-x-3 py-2.5">
                            <CategoryIcon category={category} />
                            <div className="min-w-0 flex-1">
                              <CategoryLabel category={category} className="block truncate text-sm font-semibold" />
                              {tx.note && <p className="truncate text-xs text-muted-foreground">{tx.note}</p>}
                              {tx.installment_id && (
                                <p className="flex items-center gap-1 truncate text-xs font-medium text-primary">
                                  <CalendarRange className="size-3.5 shrink-0" />
                                  {t("installmentOf", { no: tx.installment_no!, count: tx.installment_count! })}
                                </p>
                              )}
                              {links.has(tx.id) && (
                                <p className="flex items-center gap-1 truncate text-xs font-medium text-primary">
                                  <Link2 className="size-3.5 shrink-0" />
                                  {t("linkedTo", { target: linkLabel(links.get(tx.id)!) })}
                                </p>
                              )}
                            </div>
                            <span className={cn("shrink-0 text-sm font-bold tabular-nums", isIncome ? "text-secondary-foreground" : "text-foreground")}>
                              {isIncome ? "+" : "−"}
                              {formatVnd(tx.amount)}
                            </span>
                            {tx.installment_id ? <DeleteInstallmentButton id={tx.id} /> : <DeleteTransactionButton id={tx.id} />}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

/** Transactions arrive newest first; keep that order and group by day. */
function groupByDate(transactions: Transaction[]): [string, Transaction[]][] {
  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions) groups.set(tx.occurred_on, [...(groups.get(tx.occurred_on) ?? []), tx]);
  return [...groups.entries()];
}
