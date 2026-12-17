import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { activeOfKind } from "@/lib/budget/categories";
import { loadCategories, loadMonthStartDay } from "@/lib/budget/queries";

import { PageHeader } from "../../page-header";
import { StatementImport } from "./statement-import";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("statementImport");
  return { title: t("title") };
}

export default async function ImportStatementPage() {
  const t = await getTranslations("statementImport");
  const [categories, startDay] = await Promise.all([loadCategories(), loadMonthStartDay()]);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")}>
        <Button asChild variant="outline">
          <Link href="/dashboard/transactions">
            <ArrowLeft />
            {t("back")}
          </Link>
        </Button>
      </PageHeader>
      <StatementImport categories={activeOfKind(categories, "expense")} startDay={startDay} />
    </>
  );
}
