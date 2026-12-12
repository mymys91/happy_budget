"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CloudOff } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Shown when a page fails to load (for example the database is waking up). The real error is in the logs. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errorPages");

  useEffect(() => {
    console.error("[page error]", error.digest ?? "", error.message);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <span className="grid size-16 place-items-center rounded-3xl bg-destructive/10 text-destructive">
        <CloudOff className="size-8" />
      </span>
      <h1 className="text-2xl font-bold">{t("errorTitle")}</h1>
      <p className="text-muted-foreground">{t("errorText")}</p>
      {error.digest && <p className="text-xs text-muted-foreground">{t("code", { code: error.digest })}</p>}
      <div className="flex gap-2">
        <Button onClick={reset}>{t("retry")}</Button>
        <Button asChild variant="outline">
          <Link href="/">{t("home")}</Link>
        </Button>
      </div>
    </div>
  );
}
