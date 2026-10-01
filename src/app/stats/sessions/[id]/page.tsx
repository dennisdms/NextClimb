import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { getSession } from "@/repo/sessions";
import { AscentList } from "../../../AscentList";
import { DeleteSessionButton } from "../../../SessionControls";
import { PastSessionStats } from "../../../SessionStats";
import { SessionHeading } from "./SessionHeading";

// Always read fresh from the database; this page reflects live data.
export const dynamic = "force-dynamic";

/**
 * One session in detail: when it was, its stats (the same as the Log page
 * shows live), and every climb (removable, with undo).
 */
export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = /^\d+$/.test(id) ? getSession(db, Number(id)) : null;
  // A missing session is most likely one just deleted from this very page, so
  // send the viewer back to the list rather than to a 404.
  if (!session) redirect("/stats");

  return (
    <>
      <section aria-labelledby="session-heading" className="card">
        <Link href="/stats" className="back-link">
          ‹ Stats
        </Link>
        <SessionHeading session={session} />
        <DeleteSessionButton session={session} climbs={session.ascents.length} />
      </section>
      <PastSessionStats ascents={session.ascents} />
      <section aria-labelledby="session-climbs" className="card">
        <h2 id="session-climbs" className="widget-title">
          Climbs
        </h2>
        <AscentList ascents={session.ascents} emptyMessage="No climbs in this session." />
      </section>
    </>
  );
}
