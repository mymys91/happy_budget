"use client";

import { useEffect } from "react";

import { listenForInstallPrompt } from "./install-prompt";

/**
 * Mounted once in the root layout. Registers the service worker (public/sw.js)
 * and remembers the browser's install prompt for the Settings page.
 * Renders nothing.
 */
export function PwaSetup() {
  useEffect(() => {
    const stopListening = listenForInstallPrompt();

    // In `next dev` a service worker only gets in the way of hot reload, so production only.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
        console.error("Service worker registration failed", error);
      });
    }

    return stopListening;
  }, []);

  return null;
}
