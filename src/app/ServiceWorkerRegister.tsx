"use client";

import { useEffect } from "react";

/**
 * Registers the app-shell service worker (ticket 05) once, after hydration.
 * Rendered in the root layout so every route installs it. Registration failures
 * are swallowed — the SW is a progressive enhancement (faster launch, installable
 * shell); the app works without it.
 *
 * Production only: the SW's cache-first `/_next/static` handler serves stale
 * chunks against a dev server that recompiles in place (unlike a hashed prod
 * build), which manifests as hydration mismatches that look like real bugs. In
 * dev we instead unregister any SW left over from a build previously served
 * from this origin and drop its caches, so a stale install from before this
 * fix doesn't keep intercepting fetches.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) registration.unregister();
      });
      caches.keys().then((keys) => {
        for (const key of keys) caches.delete(key);
      });
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore: the app is fully functional without the service worker.
    });
  }, []);
  return null;
}
