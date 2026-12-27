import { useEffect, useEffectEvent } from "react";
import type { FocusEvent, RefObject } from "react";
import { hasMouse } from "./media.ts";

/** Calls back on a click or tap anywhere but in the element, while `on` is true. Scrolling is neither. */
export function useClickAway(ref: RefObject<Element | null>, on: boolean, away: () => void): void {
  const onAway = useEffectEvent(away);
  useEffect(() => {
    if (!on) return;
    const start = performance.now();
    const onClick = (event: MouseEvent) => {
      // The click that turned it on.
      if (event.timeStamp < start) return;
      if (!ref.current?.contains(event.target as Node)) onAway();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [ref, on]);
}

/**
 * Calls back when someone goes on to something else; use what it returns as `onBlur`.
 * Without a mouse, a field that only loses the focus does not count: Firefox on iPhones puts
 * the keyboard away as soon as a finger moves, and the list must still be there for the tap.
 * Nor does the page around it, which a tap on anything without a focus of its own gives it to.
 */
export function useLeave(
  ref: RefObject<Element | null>,
  on: boolean,
  leave: () => void,
): (event: FocusEvent) => void {
  useClickAway(ref, on && !hasMouse, leave);
  return ({ relatedTarget }) => {
    const box = ref.current;
    const next = relatedTarget as Node | null;
    if (box?.contains(next)) return;
    if (hasMouse || (next && !next.contains(box))) leave();
  };
}
