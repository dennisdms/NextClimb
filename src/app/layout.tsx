import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "./Nav";
import { ServiceWorkerRegister } from "./ServiceWorkerRegister";

export const metadata: Metadata = {
  title: "Rockclimbing Tracker",
  description: "Log indoor climbs and watch your progress over time.",
  // Lets iOS Safari install the app and launch it without browser chrome.
  appleWebApp: {
    capable: true,
    title: "Climbs",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f1115",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="page">
          <header className="page-header">
            <h1>Rockclimbing Tracker</h1>
            <p className="subtitle">Log your ascents and watch your progress.</p>
            <Nav />
          </header>
          <main className="page-main">{children}</main>
        </div>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
