import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { sessionsToCsv } from "@/domain/csv";
import { listSessionsForExport } from "@/repo/sessions";

// Always read fresh from the database; matches the Log page (src/app/page.tsx).
export const dynamic = "force-dynamic";

export function GET() {
  // Oldest-first sessions and ascents; the same file re-imports via Import CSV.
  const csv = sessionsToCsv(listSessionsForExport(db));

  // Leading BOM so Excel auto-detects UTF-8 instead of mangling it.
  return new NextResponse(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="climbing-log.csv"',
    },
  });
}
