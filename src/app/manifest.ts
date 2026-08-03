import type { MetadataRoute } from "next";

/**
 * Web app manifest (ticket 05) — Next serves this at `/manifest.webmanifest` and
 * links it automatically. `standalone` display plus the icon set is what lets
 * iOS Safari offer "Add to Home Screen" and launch without browser chrome. The
 * app is online-only (reachable over the tailnet); the manifest declares no
 * offline behaviour — that is the service worker's concern, and it does not
 * queue writes.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rockclimbing Tracker",
    short_name: "Climbs",
    description: "Log indoor climbs and watch your progress over time.",
    start_url: "/",
    display: "standalone",
    background_color: "#0f1115",
    theme_color: "#0f1115",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
