import { useEffect, useEffectEvent } from "react";
import type { RefObject } from "react";

/** Calls back on a click or tap anywhere but in the element, while `on` is true. Scrolling is neither. */
export function useClickAway(ref: RefObject<Element | null>, on: boolean, away: () => void): void {
  const onAway = useEffectEvent(away);
  useEffect(() => {
    if (!on) return;
    const onClick = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) onAway();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [ref, on]);
}
