import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadCategories } from "@/lib/budget/queries";

import { PageHeader } from "../page-header";
import { AddCategoryForm } from "./add-category-form";
import { CategoryRow } from "./category-row";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("categories");
  return { title: t("title") };
}

export default async function CategoriesPage() {
  const t = await getTranslations("categories");
  const categories = await loadCategories();

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          {(["expense", "income"] as const).map((kind) => (
            <Card key={kind}>
              <CardHeader>
                <CardTitle>{t(kind)}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y divide-border">
                  {categories
                    .filter((c) => c.kind === kind && !c.deleted_from)
                    .sort((a, b) => Number(a.archived) - Number(b.archived) || a.sort_order - b.sort_order)
                    .map((c) => (
                      <CategoryRow key={c.id} category={c} />
                    ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{t("addTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <AddCategoryForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
