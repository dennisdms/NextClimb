"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";

/** Mouse movement below this counts as a click, not a drag. */
const CLICK_SLOP_PX = 5;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A horizontal wheel picker: the values sit on a strip that scrolls under a
 * fixed center band, and whichever value is centered is the pick. `items` run
 * weakest/easiest first, so the harder grade lies to the right.
 *
 * The strip is a native scroll-snap container, so a touch swipe gets the
 * platform's own momentum and snapping. A mouse drags it too, gliding to the
 * nearest value on release. Values scale and fade with their distance from
 * the center as the strip moves. The chevrons, a tap on a value, and (focused)
 * the arrow, Page, Home and End keys glide to a value. Exposed to assistive
 * tech as a spinbutton named by `label`.
 */
export function GradeWheel<T extends string>({
  items,
  value,
  onChange,
  render,
  label,
  upLabel,
  downLabel,
  textFor = (item) => item,
}: {
  items: readonly T[];
  value: T;
  onChange: (next: T) => void;
  render: (item: T) => ReactNode;
  label: string;
  upLabel: string;
  downLabel: string;
  textFor?: (item: T) => string;
}) {
  const index = Math.max(0, items.indexOf(value));
  const last = items.length - 1;

  const strip = useRef<HTMLDivElement>(null);
  // The index the strip is centered on, as last reported to the parent; lets
  // a value change from outside (a new discipline) be told apart from ours.
  const centered = useRef(index);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const itemsRef = useRef(items);
  itemsRef.current = items;

  /** Width of one slot; every slot is the same width. The computed layout
   * width: unrounded (the rem-based slot is fractional at some root font
   * sizes) and, unlike a bounding box, blind to the item's scale transform. */
  const slotWidth = useCallback(() => {
    const first = strip.current?.querySelector<HTMLElement>(".wheel-item");
    return (first && Number.parseFloat(getComputedStyle(first).width)) || 1;
  }, []);

  /** Scale and fade each value by its distance from the center. */
  const paint = useCallback(() => {
    const el = strip.current;
    if (!el) return;
    const pos = el.scrollLeft / slotWidth();
    el.querySelectorAll<HTMLElement>(".wheel-item").forEach((item, i) => {
      item.style.setProperty("--d", String(Math.min(Math.abs(i - pos), 3)));
    });
  }, [slotWidth]);

  const scrollToIndex = useCallback(
    (i: number, smooth: boolean) => {
      const el = strip.current;
      if (!el) return;
      el.scrollTo({
        left: i * slotWidth(),
        behavior: smooth && !prefersReducedMotion() ? "smooth" : "instant",
      });
    },
    [slotWidth],
  );

  // Where a glide is heading. Quick repeated taps step on from here, not from
  // the value still passing the center, so two fast taps move two values.
  const target = useRef<number | null>(null);
  const base = () => target.current ?? index;

  function goTo(next: number) {
    const clamped = Math.min(last, Math.max(0, next));
    target.current = clamped;
    scrollToIndex(clamped, true);
  }

  // Follow the strip: report the centered value as it passes, and repaint.
  const frame = useRef(0);
  function onScroll() {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = strip.current;
      if (!el) return;
      paint();
      // The glide has arrived.
      if (target.current !== null && Math.abs(el.scrollLeft - target.current * slotWidth()) < 1) {
        target.current = null;
      }
      const list = itemsRef.current;
      const i = Math.min(list.length - 1, Math.max(0, Math.round(el.scrollLeft / slotWidth())));
      if (i !== centered.current) {
        centered.current = i;
        onChangeRef.current(list[i]);
      }
    });
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // Once the strip comes to rest, any glide is over, wherever it stopped
  // (where supported; arriving at the target clears it too).
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const settle = () => {
      target.current = null;
    };
    el.addEventListener("scrollend", settle);
    return () => el.removeEventListener("scrollend", settle);
  }, []);

  const shownItems = useRef<readonly T[] | null>(null);
  // A value set from outside (first render, a new discipline's scale) jumps
  // the strip there without animating.
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el) return;
    // Only an outside change moves the strip: our own scrolling has already
    // put `centered` level with `index`, and mid-glide must not be disturbed.
    const fresh = shownItems.current !== items;
    shownItems.current = items;
    if (fresh || index !== centered.current) {
      centered.current = index;
      target.current = null;
      scrollToIndex(index, false);
    }
    paint();
  }, [index, items, paint, scrollToIndex]);

  // Mouse dragging: touch already scrolls natively. Snapping is suspended
  // while the strip follows the pointer, then it glides to the nearest value.
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    // A hand on the strip takes over from any glide in flight.
    target.current = null;
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = e.currentTarget;
    drag.current = { x: e.clientX, left: el.scrollLeft, moved: false };
    suppressClick.current = false;
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < CLICK_SLOP_PX) return;
    const el = e.currentTarget;
    if (!d.moved) {
      d.moved = true;
      el.setPointerCapture(e.pointerId);
      el.classList.add("wheel-strip--dragging");
    }
    el.scrollLeft = d.left - dx;
  }
  function endDrag(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    suppressClick.current = true;
    const el = e.currentTarget;
    el.classList.remove("wheel-strip--dragging");
    scrollToIndex(Math.round(el.scrollLeft / slotWidth()), true);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowRight: base() + 1,
      ArrowUp: base() + 1,
      ArrowLeft: base() - 1,
      ArrowDown: base() - 1,
      PageUp: base() + 3,
      PageDown: base() - 3,
      Home: 0,
      End: last,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    goTo(moves[e.key]);
  }

  return (
    <div className="stepper">
      <button
        type="button"
        className="stepper-arrow"
        aria-label={downLabel}
        tabIndex={-1}
        disabled={index === 0}
        onClick={() => goTo(base() - 1)}
      >
        <Chevron path="M15 5l-7 7 7 7" />
      </button>
      <div className="wheel">
        <div className="wheel-band" aria-hidden="true" />
        <div
          ref={strip}
          className="wheel-strip"
          role="spinbutton"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={index}
          aria-valuetext={textFor(value)}
          onScroll={onScroll}
          // A mouse wheel or trackpad takes over from a glide, like a hand.
          onWheel={() => {
            target.current = null;
          }}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <div className="wheel-spacer" aria-hidden="true" />
          {items.map((item, i) => (
            <div
              key={item}
              className="wheel-item"
              aria-hidden="true"
              data-selected={i === index || undefined}
              onClick={() => {
                if (suppressClick.current) {
                  suppressClick.current = false;
                  return;
                }
                goTo(i);
              }}
            >
              {render(item)}
            </div>
          ))}
          <div className="wheel-spacer" aria-hidden="true" />
        </div>
      </div>
      <button
        type="button"
        className="stepper-arrow"
        aria-label={upLabel}
        tabIndex={-1}
        disabled={index === last}
        onClick={() => goTo(base() + 1)}
      >
        <Chevron path="M9 5l7 7-7 7" />
      </button>
    </div>
  );
}

function Chevron({ path }: { path: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
