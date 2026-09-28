"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Top-level navigation between the log, the history, and the stats page. The
 * chart views (tickets 02–04) all hang off the app shell established in ticket 01, so
 * the nav lives in the shared layout and marks the current route with
 * `aria-current`.
 */
const LINKS = [
  { href: "/", label: "Log" },
  { href: "/history", label: "History" },
  { href: "/stats", label: "Stats" },
] as const;

/** Exact match for Log; sub-routes (e.g. /history/12) keep their section lit. */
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
