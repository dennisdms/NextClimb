"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { disciplineLabel } from "@/domain/discipline";
import type { StoredAscent } from "@/repo/ascents";
import { deleteAscent, logAscent } from "./actions";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

// How long a deleted row offers "Undo" before it's gone for good.
const UNDO_WINDOW_MS = 5000;

/**
 * Renders the history list and owns delete/undo. Deleting is not a soft
 * delete: the server row is removed immediately. "Undo" works by re-logging
 * the same ascent (a fresh id) via the same action the form uses — there's no
 * separate restore path, since a re-inserted ascent is indistinguishable from
 * a freshly logged one.
 *
 * Rows the server already deleted are kept visible here as a "Deleted · Undo"
 * placeholder for `UNDO_WINDOW_MS`, since the server's `ascents` prop stops
 * including them the moment the delete revalidates.
 */
export function HistoryList({ ascents }: { ascents: StoredAscent[] }) {
  const [pendingDeletes, setPendingDeletes] = useState<Map<number, StoredAscent>>(
    new Map(),
  );
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [focusTargetId, setFocusTargetId] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const undoRefs = useRef(new Map<number, HTMLButtonElement>());

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      for (const timer of activeTimers.values()) clearTimeout(timer);
    };
  }, []);

  // Move focus to the just-deleted row's Undo button, once it exists. The
  // ref isn't necessarily there on the first render after the delete: the
  // server's `ascents` prop (and so the deleted-placeholder branch below)
  // only catches up once the action's revalidation lands, which can be a
  // render later. Keep retrying on every render until the button shows up.
  useEffect(() => {
    if (focusTargetId === null) return;
    const button = undoRefs.current.get(focusTargetId);
    if (!button) return;
    button.focus();
    setFocusTargetId(null);
  });

  function setBusy(id: number, busy: boolean) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function handleDelete(ascent: StoredAscent) {
    if (busyIds.has(ascent.id) || pendingDeletes.has(ascent.id)) return;
    setErrorMessage(null);
    setBusy(ascent.id, true);
    startTransition(async () => {
      try {
        const result = await deleteAscent(ascent.id);
        if (!result.ok) {
          setErrorMessage(result.error);
          return;
        }
        setPendingDeletes((prev) => new Map(prev).set(ascent.id, ascent));
        setFocusTargetId(ascent.id);
        const timer = setTimeout(() => {
          setPendingDeletes((prev) => {
            const next = new Map(prev);
            next.delete(ascent.id);
            return next;
          });
          timers.current.delete(ascent.id);
        }, UNDO_WINDOW_MS);
        timers.current.set(ascent.id, timer);
      } catch {
        setErrorMessage("Couldn't delete — check your connection and try again.");
      } finally {
        setBusy(ascent.id, false);
      }
    });
  }

  function handleUndo(ascent: StoredAscent) {
    if (busyIds.has(ascent.id)) return;
    const timer = timers.current.get(ascent.id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(ascent.id);
    }
    setErrorMessage(null);
    setBusy(ascent.id, true);
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("discipline", ascent.discipline);
        formData.set("grade", ascent.grade);
        formData.set("timestamp", ascent.timestamp.toISOString());
        const result = await logAscent(formData);
        if (!result.ok) {
          setErrorMessage(result.error);
          return;
        }
        setPendingDeletes((prev) => {
          const next = new Map(prev);
          next.delete(ascent.id);
          return next;
        });
      } catch {
        setErrorMessage("Couldn't restore — check your connection and try again.");
      } finally {
        setBusy(ascent.id, false);
      }
    });
  }

  const items = [
    ...ascents.map((ascent) => ({ deleted: false as const, ascent })),
    ...Array.from(pendingDeletes.values())
      .filter((ascent) => !ascents.some((a) => a.id === ascent.id))
      .map((ascent) => ({ deleted: true as const, ascent })),
  ].sort((a, b) => {
    const byTime = b.ascent.timestamp.getTime() - a.ascent.timestamp.getTime();
    return byTime !== 0 ? byTime : b.ascent.id - a.ascent.id;
  });

  return (
    <>
      {errorMessage ? (
        <p className="history-error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="empty">No ascents yet — log your first one above.</p>
      ) : (
        <ol className="history">
          {items.map(({ deleted, ascent }) =>
            deleted ? (
              <li
                key={ascent.id}
                className="history-row history-row-deleted"
                data-discipline={ascent.discipline}
              >
                <span className="history-tape" aria-hidden="true" />
                <span className="history-deleted-msg">
                  Deleted
                  <button
                    type="button"
                    className="history-undo"
                    ref={(el) => {
                      if (el) undoRefs.current.set(ascent.id, el);
                      else undoRefs.current.delete(ascent.id);
                    }}
                    disabled={busyIds.has(ascent.id)}
                    onClick={() => handleUndo(ascent)}
                  >
                    {busyIds.has(ascent.id) ? "Restoring…" : "Undo"}
                  </button>
                </span>
              </li>
            ) : (
              <li
                key={ascent.id}
                className="history-row"
                data-discipline={ascent.discipline}
              >
                <span className="history-tape" aria-hidden="true" />
                <span className="history-body">
                  <span className="history-discipline">
                    {disciplineLabel(ascent.discipline)}
                  </span>
                  <time
                    dateTime={ascent.timestamp.toISOString()}
                    className="history-when"
                  >
                    {dateFormat.format(ascent.timestamp)}
                  </time>
                </span>
                <span className="history-grade">{ascent.grade}</span>
                <button
                  type="button"
                  className="history-delete"
                  aria-label={`Remove ${disciplineLabel(ascent.discipline)} ascent from ${dateFormat.format(ascent.timestamp)}`}
                  disabled={busyIds.has(ascent.id)}
                  onClick={() => handleDelete(ascent)}
                >
                  {busyIds.has(ascent.id) ? "Removing…" : "Remove"}
                </button>
              </li>
            ),
          )}
        </ol>
      )}
    </>
  );
}
