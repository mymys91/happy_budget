"use client";

import { useSyncExternalStore } from "react";

/**
 * Chrome/Edge/Samsung Internet fire `beforeinstallprompt` once, early in the page load,
 * often before the Settings page is on screen. We keep the event here so the
 * "Install app" button can use it later. Safari (iPhone) never fires it.
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function setPrompt(event: BeforeInstallPromptEvent | null) {
  deferredPrompt = event;
  listeners.forEach((listener) => listener());
}

/** Called once from <PwaSetup />. */
export function listenForInstallPrompt() {
  const onPrompt = (event: Event) => {
    event.preventDefault(); // keep the browser's own mini-bar away; we show our own button
    setPrompt(event as BeforeInstallPromptEvent);
  };
  const onInstalled = () => setPrompt(null);

  window.addEventListener("beforeinstallprompt", onPrompt);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

/** Shows the browser's install dialog. Returns true if the person installed the app. */
export async function showInstallPrompt(): Promise<boolean> {
  if (!deferredPrompt) return false;
  const event = deferredPrompt;
  await event.prompt();
  const { outcome } = await event.userChoice;
  setPrompt(null); // the event can only be used once
  return outcome === "accepted";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True when the browser is ready to show its install dialog. */
export function useCanPromptInstall() {
  return useSyncExternalStore(
    subscribe,
    () => deferredPrompt !== null,
    () => false,
  );
}
