import type { Metadata, Viewport } from "next";
import { Archivo, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";
import { Nav } from "./Nav";
import { ServiceWorkerRegister } from "./ServiceWorkerRegister";

// Archivo is a wayfinding/signage grotesk — the gym-signage voice. Spline Sans
// Mono is reserved for route-tape labels and timestamps (data, not decoration).
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});
const mono = Spline_Sans_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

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
  themeColor: "#17191a",
  // Draw edge to edge so the safe-area insets in globals.css are populated;
  // the bottom tab bar pads itself clear of the iPhone home indicator.
  viewportFit: "cover",
};

// Direction contract — see new-work.md §5. Emitted as the first child of <body>
// so it survives the production build and stays greppable by its seed key.
const DIRECTION_CONTRACT = `
<!-- IMPECCABLE DIRECTION CONTRACT
THESIS: This is a climbing gym's own wall, not a fitness dashboard. It refuses the near-black + neon "performance" rut and the white-card tracker default.
OWN-WORLD: Matte dark concrete-gray ground with fine seam hairlines; raised concrete panels; a warm plywood accent; chalk-white Archivo signage type; monospace route-tape labels; three muted matte route-tape colors code the disciplines — amber Bouldering, teal Sport, slate Top-rope.
STORY: A climber at the wall taps in the grade they just topped in seconds; the coded color confirms the discipline; history and charts show the sends stacking up.
FIRST VIEWPORT: A dark concrete page; a "Log an ascent" route-card with a three-way tape-coded discipline control and a full-width primary button wearing the active tape color; the ruled ascent history below.
FORM: Gym Concrete + coded route-tape (user-pinned, dark register); grounded direction 3; seed key d13d417b.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md.
-->
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${archivo.variable} ${mono.variable}`}>
      <body>
        <script
          type="text/plain"
          id="impeccable-contract"
          // Non-rendering carrier for the audit contract above.
          dangerouslySetInnerHTML={{ __html: DIRECTION_CONTRACT }}
        />
        <div className="page">
          <header className="page-header">
            <h1 className="visually-hidden">Rockclimbing Tracker</h1>
            <Nav />
          </header>
          <main className="page-main">{children}</main>
        </div>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
