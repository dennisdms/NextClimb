import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rockclimbing Tracker",
  description: "Log indoor climbs and watch your progress over time.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
