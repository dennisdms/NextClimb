import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { ascentsToCsv } from "@/domain/csv";
import { listAscents } from "@/repo/ascents";

// Always read fresh from the database; matches the Log page (src/app/page.tsx).
export const dynamic = "force-dynamic";

export function GET() {
  // listAscents returns newest-first; a CSV export reads better oldest-first.
  const ascents = [...listAscents(db)].reverse();
  const csv = ascentsToCsv(ascents);

  // Leading BOM so Excel auto-detects UTF-8 instead of mangling it.
  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="climbing-log.csv"',
    },
  });
}
