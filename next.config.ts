import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a self-contained server (.next/standalone) so the container image is a
  // slim Node runtime with only the traced dependencies (ticket 06).
  output: "standalone",
  // better-sqlite3 is a native module; keep it external to the server bundle.
  serverExternalPackages: ["better-sqlite3"],
  // Dev only: let `next dev` serve its assets and HMR to a phone reaching it
  // over `tailscale serve` (https://denniss-pc.tailde7673.ts.net).
  allowedDevOrigins: ["denniss-pc.tailde7673.ts.net"],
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
