import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InstallAppCard } from "@/components/pwa/install-app-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loadMonthStartDay } from "@/lib/budget/queries";

import { PageHeader } from "../page-header";
import { MonthStartForm } from "./month-start-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  const startDay = await loadMonthStartDay();

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t("monthStart.title")}</CardTitle>
          <CardDescription>{t("monthStart.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <MonthStartForm startDay={startDay} />
        </CardContent>
      </Card>
      <InstallAppCard />
    </>
  );
}
