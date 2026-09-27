"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { disciplineLabel } from "@/domain/discipline";
import type { StoredAscent } from "@/repo/ascents";
import { deleteAscent, logAscent } from "../actions";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

const noopSubscribe = () => () => {};

/**
 * False during SSR and hydration, true afterwards. Ascent times are formatted
 * only on the client: the server can't know the viewer's timezone (the
 * container runs in UTC), and even with the same zone, engines disagree on
 * the output ("Sep 24, 2026, 9:29 PM" in Node vs "... at 9:29 PM" in Safari),
 * which fails hydration.
 */
function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

// How long a deleted row offers "Undo" before it's gone for good.
const UNDO_WINDOW_MS = 5000;

// How far a touch swipe reveals the delete action, in pixels. Also used as
// the open/close threshold (past halfway snaps open, short of it snaps shut).
const SWIPE_REVEAL_PX = 88;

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
  // The row whose touch swipe is currently revealed. Only one row is open
  // at a time — opening another closes this one.
  const [openSwipeId, setOpenSwipeId] = useState<number | null>(null);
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
        setOpenSwipeId((prev) => (prev === ascent.id ? null : prev));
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
              <HistoryRow
                key={ascent.id}
                ascent={ascent}
                busy={busyIds.has(ascent.id)}
                isOpen={openSwipeId === ascent.id}
                onOpenChange={(open) =>
                  setOpenSwipeId(open ? ascent.id : null)
                }
                onDelete={handleDelete}
              />
            ),
          )}
        </ol>
      )}
    </>
  );
}

/**
 * A single history row. On mouse/trackpad it behaves exactly as before (an
 * inline "Remove" link, shown via CSS on `hover: hover` devices). On touch
 * it hides that link and instead lets the row be swiped left to reveal a
 * "Remove" action underneath — the same `onDelete` the link calls, just a
 * different affordance for a touch-only surface. Swiping right, tapping
 * elsewhere, or leaving the revealed action un-swiped closes it again
 * without deleting anything.
 */
function HistoryRow({
  ascent,
  busy,
  isOpen,
  onOpenChange,
  onDelete,
}: {
  ascent: StoredAscent;
  busy: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (ascent: StoredAscent) => void;
}) {
  const rowRef = useRef<HTMLLIElement>(null);
  const hydrated = useHydrated();
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    base: number;
    offset: number;
    axis: "none" | "x" | "y";
  } | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    setOffset(isOpen ? -SWIPE_REVEAL_PX : 0);
  }, [isOpen]);

  // Tapping anywhere outside a revealed row closes it without deleting —
  // the native "swipe list" convention.
  useEffect(() => {
    if (!isOpen) return;
    function handleOutside(event: PointerEvent) {
      if (rowRef.current && !rowRef.current.contains(event.target as Node)) {
        onOpenChange(false);
      }
    }
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [isOpen, onOpenChange]);

  function handlePointerDown(event: ReactPointerEvent<HTMLLIElement>) {
    if (event.pointerType !== "touch" || busy) return;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      base: isOpen ? -SWIPE_REVEAL_PX : 0,
      offset: isOpen ? -SWIPE_REVEAL_PX : 0,
      axis: "none",
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLLIElement>) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (state.axis === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) <= Math.abs(dy)) {
        // A vertical drag: hand the gesture back to the page and let it scroll.
        drag.current = null;
        return;
      }
      state.axis = "x";
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Some browsers won't grant capture for a pointer they consider
        // inactive; the drag still tracks fine as long as the finger stays
        // within the row.
      }
      setDragging(true);
    }
    event.preventDefault();
    state.offset = Math.min(0, Math.max(-SWIPE_REVEAL_PX, state.base + dx));
    setOffset(state.offset);
  }

  function endDrag(event: ReactPointerEvent<HTMLLIElement>) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (state.axis !== "x") return;
    const open = state.offset <= -SWIPE_REVEAL_PX / 2;
    setOffset(open ? -SWIPE_REVEAL_PX : 0);
    onOpenChange(open);
  }

  // Null until hydrated — see useHydrated. The label drops the time until then.
  const when = hydrated ? dateFormat.format(ascent.timestamp) : null;
  const ariaLabel = `Remove ${disciplineLabel(ascent.discipline)} ascent${when ? ` from ${when}` : ""}`;

  return (
    <li
      ref={rowRef}
      className="history-row"
      data-discipline={ascent.discipline}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onBlur={(event) => {
        if (!rowRef.current?.contains(event.relatedTarget as Node)) {
          onOpenChange(false);
        }
      }}
    >
      <div
        className={`history-row-surface${dragging ? " is-dragging" : ""}`}
        style={{ transform: `translateX(${offset}px)` }}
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
            {/* A no-break space holds the line height until the time renders. */}
            {when ?? "\u00a0"}
          </time>
        </span>
        <span className="history-grade">{ascent.grade}</span>
        <button
          type="button"
          className="history-delete"
          aria-label={ariaLabel}
          disabled={busy}
          onClick={() => onDelete(ascent)}
        >
          {busy ? "Removing…" : "Remove"}
        </button>
      </div>
      <button
        type="button"
        className="history-swipe-delete"
        style={{ width: SWIPE_REVEAL_PX }}
        aria-label={ariaLabel}
        disabled={busy}
        onFocus={() => onOpenChange(true)}
        onClick={() => onDelete(ascent)}
      >
        {busy ? "Removing…" : "Remove"}
      </button>
    </li>
  );
}
