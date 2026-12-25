import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CalendarClock, ClipboardList, Lightbulb, PiggyBank, ReceiptText, Settings, TrendingUp } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { PageHeader } from "../page-header";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("help");
  return { title: t("title") };
}

// Icons and links by step key; the words come from the "help" messages.
const STEPS = [
  { key: "plan", icon: ClipboardList, href: "/dashboard/plan" },
  { key: "log", icon: ReceiptText, href: "/dashboard/transactions" },
  { key: "review", icon: Lightbulb, href: "/dashboard" },
  { key: "savings", icon: PiggyBank, href: "/dashboard/savings" },
  { key: "invest", icon: TrendingUp, href: "/dashboard/investments" },
  { key: "reminders", icon: CalendarClock, href: "/dashboard/reminders" },
  { key: "settings", icon: Settings, href: "/dashboard/settings" },
] as const;

export default async function HelpPage() {
  const t = await getTranslations("help");
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <ol className="grid grid-cols-1 gap-4 [&>*]:min-w-0 md:grid-cols-2">
        {STEPS.map(({ key, icon: Icon, href }, i) => (
          <li key={key}>
            <Card className="h-full">
              <CardHeader className="flex-row items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
                  <Icon className="size-5" />
                </span>
                <CardTitle>
                  {i + 1}. {t(`steps.${key}.title`)}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-sm leading-relaxed">
                {(t.raw(`steps.${key}.body`) as string[]).map((line) => (
                  <p key={line}>{line}</p>
                ))}
                <Link href={href} className="font-semibold text-primary hover:underline">
                  {t("open")} →
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>
      <Card className="p-5 text-sm leading-relaxed">
        <p className="font-semibold">{t("installTitle")}</p>
        <p className="text-muted-foreground">{t("installText")}</p>
      </Card>
    </>
  );
}
