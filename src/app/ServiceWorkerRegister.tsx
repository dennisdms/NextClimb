"use client";

import { useEffect } from "react";

/**
 * Registers the app-shell service worker (ticket 05) once, after hydration.
 * Rendered in the root layout so every route installs it. Registration failures
 * are swallowed — the SW is a progressive enhancement (faster launch, installable
 * shell); the app works without it.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore: the app is fully functional without the service worker.
    });
  }, []);
  return null;
}
