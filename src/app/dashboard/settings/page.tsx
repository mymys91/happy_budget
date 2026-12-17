import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { LogOut } from "lucide-react";

import { signOut } from "@/app/(auth)/actions";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loadMonthStartDay } from "@/lib/budget/queries";
import { createClient } from "@/lib/supabase/server";

import { PageHeader } from "../page-header";
import { DeleteAccountForm, DisplayNameForm, ExportLinks, PasswordForm } from "./account-forms";
import { MonthStartForm } from "./month-start-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  const tNav = await getTranslations("nav");
  const supabase = await createClient();
  const [startDay, { data: profile }, { data: auth }] = await Promise.all([
    loadMonthStartDay(),
    supabase.from("profiles").select("display_name").maybeSingle(),
    supabase.auth.getUser(),
  ]);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="flex max-w-2xl flex-col gap-6">
        <Section title={t("monthStart.title")} description={t("monthStart.description")}>
          <MonthStartForm startDay={startDay} />
        </Section>

        <InstallAppCard />

        <Section title={t("profile.title")} description={t("profile.description", { email: auth.user?.email ?? "" })}>
          <DisplayNameForm displayName={profile?.display_name ?? ""} />
        </Section>

        <Section title={t("password.title")} description={t("password.description")}>
          <PasswordForm />
        </Section>

        <Section title={t("export.title")} description={t("export.description")}>
          <ExportLinks />
        </Section>

        <form action={signOut}>
          <Button type="submit" variant="outline" className="w-full sm:w-auto">
            <LogOut />
            {tNav("logout")}
          </Button>
        </form>

        <Section title={t("delete.title")} description={t("delete.description")} danger>
          <DeleteAccountForm />
        </Section>

        <p className="text-sm text-muted-foreground">
          <Link href="/privacy" className="font-semibold text-primary hover:underline">
            {t("privacyLink")}
          </Link>
        </p>
      </div>
    </>
  );
}

function Section({
  title,
  description,
  danger,
  children,
}: {
  title: string;
  description: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className={danger ? "border-destructive/40" : undefined}>
      <CardHeader>
        <CardTitle className={danger ? "text-destructive" : undefined}>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
