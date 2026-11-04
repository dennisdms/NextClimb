import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a self-contained server (.next/standalone) so the container image is a
  // slim Node runtime with only the traced dependencies (ticket 06).
  output: "standalone",
  // better-sqlite3 is a native module; keep it external to the server bundle.
  serverExternalPackages: ["better-sqlite3"],
  // CSV import posts the whole file to a server action; the 1 MB default caps
  // it at roughly 15k climbs.
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
  // Dev only: hosts other than localhost (e.g. a `tailscale serve` URL) that
  // `next dev` may serve its assets and HMR to. Without this, pages from such a
  // host render but never hydrate. Per machine, so it comes from the
  // environment (set it in the gitignored .env.local) rather than the repo.
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean),
  // The pyramid, progress, and volume views were merged into /stats; keep old
  // bookmarks and installed-PWA deep links working.
  async redirects() {
    return ["/pyramid", "/progress", "/volume"].map((source) => ({
      source,
      destination: "/stats",
      permanent: true,
    }));
  },
};

export default nextConfig;
