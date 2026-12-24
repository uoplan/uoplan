/** Dragging with a mouse, or with a finger after a long press. */

import type { PointerEvent as ReactPointerEvent } from "react";

interface Handlers {
  /** Pressed and let go without moving. */
  click?: () => void;
  start: () => void;
  /** `x` and `y` are how far the pointer has come. */
  move: (event: PointerEvent, x: number, y: number) => void;
  /** `dropped` is false when the drag was given up. */
  end: (dropped: boolean) => void;
}

/** A mouse has to move this far before a click becomes a drag. */
const FAR = 6;
const LONG_PRESS = 280;

export function startDrag(down: ReactPointerEvent, { click, start, move, end }: Handlers): void {
  if (down.button !== 0) return;
  const { clientX, clientY, pointerId, pointerType } = down;
  const touch = pointerType !== "mouse";
  let active = false;
  const begin = () => {
    active = true;
    if (touch) navigator.vibrate?.(10);
    start();
  };
  const timer = touch ? setTimeout(begin, LONG_PRESS) : undefined;

  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    const x = event.clientX - clientX;
    const y = event.clientY - clientY;
    if (!active) {
      if (Math.hypot(x, y) < FAR) return;
      // A finger that moves at once is scrolling.
      if (touch) return stop(false);
      begin();
    }
    move(event, x, y);
  };
  const onUp = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (!active) click?.();
    stop(true);
  };
  const onCancel = (event: PointerEvent) => {
    if (event.pointerId === pointerId) stop(false);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") stop(false);
  };
  const holdStill = (event: Event) => {
    if (active) event.preventDefault();
  };
  function stop(dropped: boolean) {
    clearTimeout(timer);
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerup", onUp);
    removeEventListener("pointercancel", onCancel);
    removeEventListener("keydown", onKey);
    removeEventListener("touchmove", holdStill);
    if (active) end(dropped);
  }
  addEventListener("pointermove", onMove);
  addEventListener("pointerup", onUp);
  addEventListener("pointercancel", onCancel);
  addEventListener("keydown", onKey);
  // Keeps the page from scrolling along once the drag has begun.
  addEventListener("touchmove", holdStill, { passive: false });
}
