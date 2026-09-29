"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { climbPace } from "@/domain/session";
import type { StoredAscent } from "@/repo/ascents";
import type { StoredSession } from "@/repo/sessions";
import { deleteSession, endSession, startSession } from "./actions";
import { climbCount, formatElapsed, formatSessionSpan, sessionDateFormat } from "./format";
import { useHydrated } from "./useHydrated";

/**
 * Client-side session controls: start, end and delete. Each calls its server
 * action; the action revalidates, so the server-rendered page re-renders into
 * the new state (e.g. from "Start session" to the log form) on its own.
 */
function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) setError(result.error);
        else after?.();
      } catch {
        setError("Couldn't reach the server — check your connection and try again.");
      }
    });
  }
  return { pending, error, run };
}

function ActionError({ error }: { error: string | null }) {
  return error ? (
    <p className="form-error" role="alert">
      {error}
    </p>
  ) : null;
}

/** The front door when no session is in progress. */
export function StartSession() {
  const { pending, error, run } = useAction();
  return (
    <div className="session-start">
      <button
        type="button"
        className="btn-start-session"
        disabled={pending}
        aria-busy={pending}
        onClick={() => run(startSession)}
      >
        {/* A "play" mark — the counterpart to End session's stop square. */}
        <svg className="btn-start-session-mark" viewBox="0 0 12 14" aria-hidden="true">
          <path d="M2.2 1.1 11 6.1a1 1 0 0 1 0 1.8l-8.8 5A1.4 1.4 0 0 1 0 11.7V2.3a1.4 1.4 0 0 1 2.2-1.2Z" />
        </svg>
        {pending ? "Starting…" : "Start session"}
      </button>
      <ActionError error={error} />
    </div>
  );
}

/** The current time, re-read every second. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** A running clock ("42:13") for a span of `ms`. */
function Clock({ ms, className }: { ms: number; className?: string }) {
  return (
    <time className={className} dateTime={`PT${Math.max(0, Math.floor(ms / 1000))}S`}>
      {formatElapsed(ms)}
    </time>
  );
}

/**
 * Rest timing under the session meta line: how long since the last climb, and the
 * average time between climbs. Nothing before the first climb; the average
 * joins from the second.
 */
function ClimbPaceLine({ ascents, now }: { ascents: StoredAscent[]; now: number }) {
  const { lastAt, averageGapMs } = climbPace(ascents);
  if (lastAt === null) return null;
  return (
    <p className="session-meta session-pace">
      Since last <Clock ms={now - lastAt.getTime()} className="session-timer" />
      {averageGapMs !== null ? (
        <>
          {" · Avg gap "}
          <Clock ms={averageGapMs} />
        </>
      ) : null}
    </p>
  );
}

/** Heading of the session in progress, with the button that ends it. */
export function ActiveSessionBar({ session, ascents }: { session: StoredSession; ascents: StoredAscent[] }) {
  const hydrated = useHydrated();
  const now = useNow();
  const { pending, error, run } = useAction();
  const climbs = ascents.length;
  const empty = climbs === 0;
  return (
    <div className="session-bar">
      <div className="session-bar-text">
        <h2 className="session-title">Session in progress</h2>
        <p className="session-meta">
          {hydrated ? (
            <>
              <Clock ms={now - session.startedAt.getTime()} className="session-timer" />
              <span className="session-since">{` · ${formatSessionSpan(session.startedAt, null)}`}</span>
              {` · ${climbCount(climbs)}`}
            </>
          ) :" "}
        </p>
        {hydrated ? <ClimbPaceLine ascents={ascents} now={now} /> : null}
      </div>
      <button
        type="button"
        className="btn-end-session"
        disabled={pending}
        aria-busy={pending}
        onClick={() => {
          if (empty && !window.confirm("Discard this session? It has no climbs.")) return;
          run(() => endSession(session.id));
        }}
      >
        {/* A "stop" mark: the tape-dot's rounded square, in Warning Red. */}
        <svg className="btn-end-session-mark" viewBox="0 0 10 10" aria-hidden="true">
          <rect width="10" height="10" rx="2.5" />
        </svg>
        {pending ? (empty ? "Discarding…" : "Ending…") : empty ? "Discard session" : "End session"}
      </button>
      <ActionError error={error} />
    </div>
  );
}

/** Deletes a whole session (after confirmation) and returns to History. */
export function DeleteSessionButton({ session, climbs }: { session: StoredSession; climbs: number }) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  return (
    <div className="session-delete">
      <button
        type="button"
        className="btn-danger-link"
        disabled={pending}
        onClick={() => {
          const when = sessionDateFormat.format(session.startedAt);
          if (!window.confirm(`Delete the session from ${when} and its ${climbCount(climbs)}? This can't be undone.`)) return;
          run(() => deleteSession(session.id), () => router.push("/history"));
        }}
      >
        {pending ? "Deleting…" : "Delete session"}
      </button>
      <ActionError error={error} />
    </div>
  );
}
