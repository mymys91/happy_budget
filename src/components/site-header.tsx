import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CircleHelp, LogOut, Settings } from "lucide-react";

import { signOut } from "@/app/(auth)/actions";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-2 px-3 min-[380px]:px-4">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageSwitcher />
          {user ? (
            <>
              <Button asChild variant="ghost" size="icon" aria-label={t("help")} title={t("help")}>
                <Link href="/dashboard/help">
                  <CircleHelp />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="icon" aria-label={t("settings")} title={t("settings")}>
                <Link href="/dashboard/settings">
                  <Settings />
                </Link>
              </Button>
              {/* Phones log out from the Settings page, so the header fits next to the logo. */}
              <form action={signOut} className="hidden sm:block">
                <Button type="submit" variant="ghost" size="sm">
                  <LogOut />
                  {t("logout")}
                </Button>
              </form>
            </>
          ) : (
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link href="/login">{t("login")}</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
