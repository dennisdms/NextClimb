"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { climbPace } from "@/domain/session";
import type { StoredClimb } from "@/repo/climbs";
import type { StoredSession } from "@/repo/sessions";
import { deleteSession, endSession, startSession } from "./actions";
import { climbCount, formatElapsed, sessionDateFormat } from "./format";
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
        className="btn-chalk"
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

/**
 * Refresh once `endsAt` passes, so the server auto-ends the session (ADR-0007).
 * Also checks on returning to the foreground, where timers may not have fired.
 */
export function useAutoEnd(endsAt: Date | null) {
  const router = useRouter();
  const deadline = endsAt?.getTime() ?? null;
  useEffect(() => {
    if (deadline === null) return;
    const check = () => {
      if (Date.now() >= deadline) router.refresh();
    };
    // A second late, so the server agrees the deadline has passed.
    const id = window.setTimeout(check, Math.max(0, deadline - Date.now()) + 1000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [deadline, router]);
}

/** A running clock ("42:13") for a span of `ms`. */
function Clock({ ms, className }: { ms: number; className?: string }) {
  return (
    <time className={className} dateTime={`PT${Math.max(0, Math.floor(ms / 1000))}S`}>
      {formatElapsed(ms)}
    </time>
  );
}
/** A readout's value: the clock, or a dash while there is nothing to time yet. */
function ReadoutValue({ ms }: { ms: number | null }) {
  return ms === null ? <span className="readout-none">—</span> : <Clock ms={ms} />;
}

/**
 * The session's count and clocks: how many climbs so far, then the three
 * clocks read between climbs to time the next one — the session's running
 * total, the average gap between climbs, and the time since the last one.
 * Every readout is always present, so the first climbs fill them in without
 * moving anything.
 */
function SessionReadout({ session, climbs }: { session: StoredSession; climbs: StoredClimb[] }) {
  const hydrated = useHydrated();
  const ticking = useNow();
  const now = hydrated ? ticking : null;
  const { lastAt, averageGapMs } = climbPace(climbs);
  const restMs = now !== null && lastAt !== null ? now - lastAt.getTime() : null;
  return (
    <dl className="session-readout">
      <div className="readout readout-climbs">
        <dt>Climbs</dt>
        <dd>{climbs.length}</dd>
      </div>
      <div className="readout readout-session">
        <dt>Elapsed</dt>
        <dd>
          <ReadoutValue ms={now !== null ? now - session.startedAt.getTime() : null} />
        </dd>
      </div>
      <div className="readout">
        <dt>Avg rest</dt>
        <dd>
          <ReadoutValue ms={now !== null ? averageGapMs : null} />
        </dd>
      </div>
      <div className="readout">
        <dt>Rest</dt>
        <dd>
          <ReadoutValue ms={restMs} />
        </dd>
      </div>
    </dl>
  );
}

/**
 * Ends the session in progress and opens its summary, or discards it (after
 * confirmation) if it has no climbs.
 */
function EndSessionButton({ session, climbs }: { session: StoredSession; climbs: number }) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  const empty = climbs === 0;
  const verb = empty ? "Discard" : "End";
  return (
    <div className="session-end">
      <button
        type="button"
        className="btn-end-session"
        disabled={pending}
        aria-busy={pending}
        // The full name, for when narrow strips shorten or drop the visible label.
        aria-label={`${verb} session`}
        onClick={() => {
          if (empty && !window.confirm("Discard this session? It has no climbs.")) return;
          // An ended session opens its summary; a discarded one has none.
          run(() => endSession(session.id), empty ? undefined : () => router.replace(`/?done=${session.id}`));
        }}
      >
        {/* A "stop" mark: the tape-dot's rounded square, in Warning Red. */}
        <svg className="btn-end-session-mark" viewBox="0 0 10 10" aria-hidden="true">
          <rect width="10" height="10" rx="2.5" />
        </svg>
        <span className="btn-end-session-label">
          {pending ? (
            empty ? "Discarding…" : "Ending…"
          ) : (
            <>
              {verb}
              <span className="btn-end-session-noun"> session</span>
            </>
          )}
        </span>
      </button>
      <ActionError error={error} />
    </div>
  );
}

/**
 * The session in progress as a slim band heading the log card: its clocks
 * across the width, then the button that ends it at the right, under the
 * thumb of a right hand. No taller than the button.
 */
export function SessionStrip({ session, climbs }: { session: StoredSession; climbs: StoredClimb[] }) {
  return (
    <section aria-label="Session in progress" className="session-strip">
      <SessionReadout session={session} climbs={climbs} />
      <EndSessionButton session={session} climbs={climbs.length} />
    </section>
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
          run(() => deleteSession(session.id), () => router.push("/stats"));
        }}
      >
        {pending ? "Deleting…" : "Delete session"}
      </button>
      <ActionError error={error} />
    </div>
  );
}
