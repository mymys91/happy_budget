"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChartPie, ClipboardList, PiggyBank, ReceiptText, TrendingUp } from "lucide-react";

import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/dashboard", key: "overview", icon: ChartPie },
  { href: "/dashboard/transactions", key: "transactions", icon: ReceiptText },
  { href: "/dashboard/plan", key: "plan", icon: ClipboardList },
  { href: "/dashboard/savings", key: "savings", icon: PiggyBank },
  { href: "/dashboard/investments", key: "investments", icon: TrendingUp },
] as const;

/** Pages without their own tab (to keep the phone bar to five items) light up their parent tab. */
const PARENT_TAB: Record<string, string> = {
  "/dashboard/categories": "/dashboard/plan",
  "/dashboard/reminders": "/dashboard/transactions",
};

/**
 * Tabs at the top on computers, a thumb-friendly bar at the bottom on phones.
 * Categories are reached from the Plan page, recurring reminders from Transactions.
 */

export function DashboardNav() {
  const t = useTranslations("dashboardNav");
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:static md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto grid max-w-5xl grid-cols-5 md:flex md:gap-2 md:px-4 md:pt-6">
        {ITEMS.map(({ href, key, icon: Icon }) => {
          const active =
            href === "/dashboard"
              ? pathname === href
              : pathname.startsWith(href) ||
                Object.entries(PARENT_TAB).some(([child, parent]) => parent === href && pathname.startsWith(child));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2 text-[11px] font-semibold transition-colors md:flex-row md:gap-2 md:rounded-full md:px-4 md:text-sm",
                  active
                    ? "text-primary md:bg-primary md:text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground md:hover:bg-muted",
                )}
              >
                <Icon className="size-5 md:size-4" />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
