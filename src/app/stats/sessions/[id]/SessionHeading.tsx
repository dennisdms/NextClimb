"use client";

import type { StoredSession } from "@/repo/sessions";
import { formatSessionSpan, sessionDateFormat } from "../../../format";
import { useHydrated } from "../../../useHydrated";

/** The session's date as the page heading, with its time span beneath. */
export function SessionHeading({ session }: { session: StoredSession }) {
  const hydrated = useHydrated();
  return (
    <div className="session-heading">
      <h2 id="session-heading" className="session-title">
        {hydrated ? sessionDateFormat.format(session.startedAt) : "Session"}
        {session.endedAt === null ? <span className="session-live">In progress</span> : null}
      </h2>
      <p className="session-meta">
        {hydrated ? formatSessionSpan(session.startedAt, session.endedAt) : " "}
      </p>
    </div>
  );
}
