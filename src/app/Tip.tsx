"use client";

import { type MouseEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";

/**
 * The app's one tooltip, used in place of the browser's plain `title` so a tip
 * can carry outcome icons (DESIGN.md, Outcome Marks): the pyramid's rows, the
 * session grade chips, and — as the Recharts tooltip content — the charts.
 *
 * `TipBox` is the box itself. `useTip` opens a box beside an anchor element: on
 * hover for a mouse, on focus when `focusable`, and on tap for touch when
 * `tappable` (touch has no hover to leave; tapping anywhere else closes it). A
 * tap that opens or closes a tip is swallowed, so an anchor inside a link (the
 * session grade chips) shows its tip instead of following the link.
 */
export function TipBox({
  label,
  children,
  className = "",
  hidden = false,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  /** Hide the box from screen readers when its anchor already says the same. */
  hidden?: boolean;
}) {
  return (
    <div className={`chart-tip ${className}`.trim()} aria-hidden={hidden || undefined}>
      <p className="chart-tip-label">{label}</p>
      {children}
    </div>
  );
}

/**
 * Open/close state and event handlers for an element that shows a `TipBox`.
 * Spread `anchorProps` onto the anchor (it must be `position: relative`), and
 * render `<FloatingTip>` inside it while `open`.
 */
export function useTip<T extends HTMLElement>({
  focusable = false,
  tappable = false,
}: { focusable?: boolean; tappable?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<T>(null);
  // The pointer behind the latest tap or click; a keyboard "click" counts as mouse.
  const lastPointer = useRef("mouse");

  // A tip opened by a tap closes on the next tap anywhere outside its anchor.
  useEffect(() => {
    if (!open || !tappable) return;
    const close = (event: globalThis.PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open, tappable]);

  const anchorProps = {
    ref,
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === "mouse") setOpen(true);
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType === "mouse") setOpen(false);
    },
    ...(tappable
      ? {
          onPointerUp: (event: PointerEvent) => {
            lastPointer.current = event.pointerType;
            if (event.pointerType !== "mouse") setOpen((o) => !o);
          },
          onClick: (event: MouseEvent) => {
            // The click that follows a tap; a mouse click passes through.
            if (lastPointer.current !== "mouse") {
              event.preventDefault();
              event.stopPropagation();
            }
            lastPointer.current = "mouse";
          },
        }
      : {}),
    ...(focusable ? { tabIndex: 0, onFocus: () => setOpen(true), onBlur: () => setOpen(false) } : {}),
  };
  return { open, anchorProps };
}

/**
 * A `TipBox` floating above its anchor (below it with `below`), centered on it
 * or, with `alignEnd`, flush with its right edge so a tip on an anchor at the
 * right of the screen stays on screen.
 */
export function FloatingTip({
  below = false,
  alignEnd = false,
  ...box
}: Parameters<typeof TipBox>[0] & { below?: boolean; alignEnd?: boolean }) {
  const modifiers = `${below ? " floating-tip--below" : ""}${alignEnd ? " floating-tip--end" : ""}`;
  return <TipBox {...box} className={`floating-tip${modifiers}`} />;
}
