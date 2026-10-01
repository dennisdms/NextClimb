"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Top-level navigation between the log, the stats page (charts and session
 * history), and settings. The nav lives in the shared layout and marks the
 * current route with `aria-current`.
 */
const LINKS = [
  { href: "/", label: "Log" },
  { href: "/stats", label: "Stats" },
  { href: "/settings", label: "Settings" },
] as const;

/** Exact match for Log; sub-routes (e.g. /stats/sessions/12) keep their section lit. */
function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Nav() {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="Views">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="nav-link"
          aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
