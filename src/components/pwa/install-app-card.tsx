"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { showInstallPrompt, useCanPromptInstall } from "./install-prompt";

type Platform = "installed" | "ios" | "other";

function detectPlatform(): Platform {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    // Safari on iPhone uses this non-standard flag instead of the media query.
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";

  // iPadOS reports itself as a Mac, so also check for a touch screen.
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return isIos ? "ios" : "other";
}

/** Settings card that helps people put HappyBudget on their home screen. */
export function InstallAppCard() {
  const t = useTranslations("settings.install");
  const canPrompt = useCanPromptInstall();
  const [platform, setPlatform] = useState<Platform | null>(null);

  // The platform is only known in the browser, so decide after the first render.
  useEffect(() => setPlatform(detectPlatform()), []);

  if (platform === null) return null;

  async function install() {
    if (await showInstallPrompt()) setPlatform("installed");
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {platform === "installed" && <p className="rounded-2xl bg-muted p-4">{t("installed")}</p>}

        {platform !== "installed" && canPrompt && (
          <Button type="button" onClick={install} className="self-start">
            <Download />
            {t("button")}
          </Button>
        )}

        {platform === "ios" && (
          <ol className="list-decimal space-y-1 rounded-2xl bg-muted p-4 pl-8">
            <li>{t("ios.step1")}</li>
            <li>{t("ios.step2")}</li>
            <li>{t("ios.step3")}</li>
          </ol>
        )}

        {platform === "other" && !canPrompt && (
          <ol className="list-decimal space-y-1 rounded-2xl bg-muted p-4 pl-8">
            <li>{t("android.step1")}</li>
            <li>{t("android.step2")}</li>
            <li>{t("android.step3")}</li>
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
