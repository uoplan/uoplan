/** How things come, go and change: short, and not at all for those who asked for less motion. */

import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";

/**
 * - `load`: what was a skeleton is now there.
 * - `swap`: part of the page is replaced.
 * - `open` and `close`: a panel or a dialog comes or goes.
 *
 * `ui/motion.css` has what each looks like; the router adds `page`.
 */
type Kind = "load" | "swap" | "open" | "close";

/** Not in older browsers, and not in unit tests, which have no page. */
const CAN = globalThis.CSS?.supports("selector(:active-view-transition-type(a))") ?? false;
const wantsLess = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Changes that join a transition which has not begun yet. */
let waiting: (() => void)[] | undefined;

/** Makes a change to the page with a transition from what was there. */
export function animate(kind: Kind, change: () => void): void {
  if (waiting) {
    waiting.push(change);
    return;
  }
  const busy = CAN && document.documentElement.matches(":active-view-transition");
  // A second transition would cut the first one short, so the change just happens.
  if (!CAN || busy || wantsLess() || document.hidden) {
    change();
    return;
  }
  const changes = [change];
  waiting = changes;
  const update = () => {
    waiting = undefined;
    flushSync(() => {
      for (const make of changes) make();
    });
  };
  const { ready } = document.startViewTransition({ update, types: [kind] });
  // Fails when the page is hidden meanwhile; the change is made all the same.
  ready.catch(() => {});
}

/** Like `useState`, for what replaces or unfolds a part of the page. */
export function useSwap<T>(first: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(first);
  const swap = useCallback((next: T) => animate("swap", () => setValue(() => next)), []);
  return [value, swap];
}

/** Shows something that was loaded, fading over from its skeleton if there is one. */
export function arrive(change: () => void): void {
  if (document.querySelector("[data-skeleton]")) animate("load", change);
  else change();
}

export interface Shown<T> {
  key: string;
  item: T;
  /** Gone from the list, and on its way out. */
  leaving: boolean;
}

/** As long as the transitions of what leaves. */
const LEAVE = 220;

/** The items, and for a moment those that were just taken away, so that they can fade out. */
export function useLeaving<T>(items: readonly T[], keyOf: (item: T) => string): Shown<T>[] {
  const now = items.map((item) => ({ key: keyOf(item), item, leaving: false }));
  const [shown, setShown] = useState<Shown<T>[]>(now);
  const next = [...now];
  for (const [i, old] of shown.entries()) {
    if (!now.some(({ key }) => key === old.key)) next.splice(i, 0, { ...old, leaving: true });
  }
  const isSame =
    next.length === shown.length &&
    next.every(
      ({ key, item, leaving }, i) =>
        shown[i].key === key && shown[i].leaving === leaving && Object.is(shown[i].item, item),
    );
  if (!isSame) setShown(next);
  const gone = next.flatMap(({ key, leaving }) => (leaving ? [key] : [])).join();
  useEffect(() => {
    if (!gone) return;
    const timer = setTimeout(() => setShown((list) => list.filter((s) => !s.leaving)), LEAVE);
    return () => clearTimeout(timer);
  }, [gone]);
  return next;
}
