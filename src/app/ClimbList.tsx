"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { type Discipline, disciplineLabel } from "@/domain/discipline";
import { outcomeLabel } from "@/domain/outcome";
import type { Session } from "@/domain/session";
import type { StoredClimb } from "@/repo/climbs";
import { deleteClimb, restoreClimb } from "./actions";
import { dateTimeFormat, timeFormat } from "./format";
import { OutcomeTile } from "./OutcomeIcon";
import { useHydrated } from "./useHydrated";

// How long a deleted row offers "Undo" before it's gone for good.
const UNDO_WINDOW_MS = 5000;

// How far a touch swipe reveals the delete action, in pixels. Also used as
// the open/close threshold (past halfway snaps open, short of it snaps shut).
const SWIPE_REVEAL_PX = 88;

/** A deleted climb awaiting possible undo, with its session as it was. */
type PendingDelete = { climb: StoredClimb; session: Session };

/**
 * Renders a list of climbs (one session's, on the Log and session detail
 * pages) and owns delete/undo. Deleting is not a soft delete: the server row
 * is removed immediately (its session stays, even if that leaves it empty;
 * only ending an empty active session discards it). "Undo" restores the climb under its original id, recreating
 * the session from the snapshot the delete returned if needed.
 *
 * Rows the server already deleted are kept visible here as a "Deleted · Undo"
 * placeholder for `UNDO_WINDOW_MS`, since the server's `climbs` prop stops
 * including them the moment the delete revalidates.
 */
export function ClimbList({
  climbs,
  emptyMessage,
  timeOnly = false,
  discipline,
}: {
  climbs: StoredClimb[];
  emptyMessage: string;
  /** Show each climb's time without its date, for a list that is all one day. */
  timeOnly?: boolean;
  /**
   * Show only this discipline's climbs. Filtered here rather than by the
   * caller so "Deleted · Undo" rows follow the same filter.
   */
  discipline?: Discipline;
}) {
  const [pendingDeletes, setPendingDeletes] = useState<Map<number, PendingDelete>>(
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
  // server's `climbs` prop (and so the deleted-placeholder branch below)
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

  function handleDelete(climb: StoredClimb) {
    if (busyIds.has(climb.id) || pendingDeletes.has(climb.id)) return;
    setErrorMessage(null);
    setBusy(climb.id, true);
    startTransition(async () => {
      try {
        const result = await deleteClimb(climb.id);
        if (!result.ok) {
          setErrorMessage(result.error);
          return;
        }
        setOpenSwipeId((prev) => (prev === climb.id ? null : prev));
        // Already gone on the server (e.g. deleted in another tab): nothing to undo.
        if (result.session === null) return;
        const pending = { climb, session: result.session };
        setPendingDeletes((prev) => new Map(prev).set(climb.id, pending));
        setFocusTargetId(climb.id);
        const timer = setTimeout(() => {
          setPendingDeletes((prev) => {
            const next = new Map(prev);
            next.delete(climb.id);
            return next;
          });
          timers.current.delete(climb.id);
        }, UNDO_WINDOW_MS);
        timers.current.set(climb.id, timer);
      } catch {
        setErrorMessage("Couldn't delete — check your connection and try again.");
      } finally {
        setBusy(climb.id, false);
      }
    });
  }

  function handleUndo({ climb, session }: PendingDelete) {
    if (busyIds.has(climb.id)) return;
    const timer = timers.current.get(climb.id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(climb.id);
    }
    setErrorMessage(null);
    setBusy(climb.id, true);
    startTransition(async () => {
      try {
        const result = await restoreClimb(climb, session);
        if (!result.ok) {
          setErrorMessage(result.error);
          return;
        }
        setPendingDeletes((prev) => {
          const next = new Map(prev);
          next.delete(climb.id);
          return next;
        });
      } catch {
        setErrorMessage("Couldn't restore — check your connection and try again.");
      } finally {
        setBusy(climb.id, false);
      }
    });
  }

  const shown = (climb: StoredClimb) => discipline === undefined || climb.discipline === discipline;
  const items = [
    ...climbs.filter(shown).map((climb) => ({ deleted: false as const, climb })),
    ...Array.from(pendingDeletes.values())
      .filter(({ climb }) => shown(climb) && !climbs.some((c) => c.id === climb.id))
      .map(({ climb }) => ({ deleted: true as const, climb })),
  ].sort((a, b) => {
    const byTime = b.climb.timestamp.getTime() - a.climb.timestamp.getTime();
    return byTime !== 0 ? byTime : b.climb.id - a.climb.id;
  });

  return (
    <>
      {errorMessage ? (
        <p className="history-error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="empty">{emptyMessage}</p>
      ) : (
        <ol className="history">
          {items.map(({ deleted, climb }) =>
            deleted ? (
              <li
                key={climb.id}
                className="history-row history-row-deleted"
                data-discipline={climb.discipline}
                data-outcome={climb.outcome}
              >
                <OutcomeTile outcome={climb.outcome} />
                <span className="history-deleted-msg">
                  Deleted
                  <button
                    type="button"
                    className="history-undo"
                    ref={(el) => {
                      if (el) undoRefs.current.set(climb.id, el);
                      else undoRefs.current.delete(climb.id);
                    }}
                    disabled={busyIds.has(climb.id)}
                    onClick={() => {
                      const pending = pendingDeletes.get(climb.id);
                      if (pending) handleUndo(pending);
                    }}
                  >
                    {busyIds.has(climb.id) ? "Restoring…" : "Undo"}
                  </button>
                </span>
              </li>
            ) : (
              <HistoryRow
                key={climb.id}
                climb={climb}
                timeOnly={timeOnly}
                busy={busyIds.has(climb.id)}
                isOpen={openSwipeId === climb.id}
                onOpenChange={(open) =>
                  setOpenSwipeId(open ? climb.id : null)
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
 * A single climb row. On mouse/trackpad it behaves exactly as before (an
 * inline "Remove" link, shown via CSS on `hover: hover` devices). On touch
 * it hides that link and instead lets the row be swiped left to reveal a
 * "Remove" action underneath — the same `onDelete` the link calls, just a
 * different affordance for a touch-only surface. Swiping right, tapping
 * elsewhere, or leaving the revealed action un-swiped closes it again
 * without deleting anything.
 */
function HistoryRow({
  climb,
  timeOnly,
  busy,
  isOpen,
  onOpenChange,
  onDelete,
}: {
  climb: StoredClimb;
  timeOnly: boolean;
  busy: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (climb: StoredClimb) => void;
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
  const when = hydrated ? (timeOnly ? timeFormat : dateTimeFormat).format(climb.timestamp) : null;
  const ariaLabel = `Remove ${disciplineLabel(climb.discipline)} ${outcomeLabel(climb.outcome).toLowerCase()}${when ? ` from ${when}` : ""}`;

  return (
    <li
      ref={rowRef}
      className="history-row"
      data-discipline={climb.discipline}
      data-outcome={climb.outcome}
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
        <OutcomeTile outcome={climb.outcome} />
        <span className="history-body">
          <span className="history-discipline">
            {disciplineLabel(climb.discipline)}
          </span>
          <span className="history-when">
            <time dateTime={climb.timestamp.toISOString()}>
              {/* A no-break space holds the line height until the time renders. */}
              {when ?? "\u00a0"}
            </time>
            {" · "}
            <span className="history-outcome">{outcomeLabel(climb.outcome)}</span>
          </span>
        </span>
        <span className="history-grade">{climb.grade}</span>
        <button
          type="button"
          className="history-delete"
          aria-label={ariaLabel}
          disabled={busy}
          onClick={() => onDelete(climb)}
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
        onClick={() => onDelete(climb)}
      >
        {busy ? "Removing…" : "Remove"}
      </button>
    </li>
  );
}
