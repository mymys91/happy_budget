"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

/**
 * Links to the privacy policy and terms on public pages.
 * Hidden inside the dashboard, where the phone navigation bar sits at the bottom;
 * Settings links to the privacy page there.
 */
export function SiteFooter() {
  const t = useTranslations("footer");
  const pathname = usePathname();
  if (pathname.startsWith("/dashboard")) return null;

  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground">
        <p>© {new Date().getFullYear()} HappyBudget</p>
        <nav className="flex gap-4">
          <Link href="/privacy" className="hover:text-foreground">
            {t("privacy")}
          </Link>
          <Link href="/terms" className="hover:text-foreground">
            {t("terms")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
