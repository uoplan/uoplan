/** How things come, go and change: short, and not at all for those who asked for less motion. */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";

/**
 * - `load`: what was a skeleton is now there.
 * - `swap`: part of the page is replaced.
 * - `degree` and `unfold`: a program was chosen, and its page is ready.
 * - `theme`: the other colours spread over the page.
 * - `open` and `close`: a panel comes or goes, and `dismiss`: a dialog goes.
 *
 * `ui/motion.css` has what each looks like; the router adds `page`.
 */
type Kind = "load" | "swap" | "degree" | "unfold" | "theme" | "open" | "close" | "dismiss";

/** Not in older browsers, and not in unit tests, which have no page. */
const CAN = globalThis.CSS?.supports("selector(:active-view-transition-type(a))") ?? false;
export const wantsLess = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Longer than any of them. */
const TOO_LONG = 1500;

/** Changes that join a transition which has not begun yet. */
let waiting: (() => void)[] | undefined;

/** Makes a change to the page with a transition from what was there. */
export function animate(kind: Kind, change: () => void): ViewTransition | undefined {
  if (waiting) {
    waiting.push(change);
    return undefined;
  }
  const busy = CAN && document.documentElement.matches(":active-view-transition");
  // A second transition would cut the first one short, so the change just happens.
  if (!CAN || busy || wantsLess() || document.hidden) {
    change();
    return undefined;
  }
  const changes = [change];
  waiting = changes;
  const update = () => {
    waiting = undefined;
    flushSync(() => {
      for (const make of changes) make();
    });
  };
  const transition = document.startViewTransition({ update, types: [kind] });
  // Fails when the page is hidden meanwhile; the change is made all the same.
  transition.ready.catch(() => {});
  // What is in transition cannot be clicked or scrolled, so it must not get stuck.
  const guard = setTimeout(() => transition.skipTransition(), TOO_LONG);
  void transition.finished.catch(() => {}).then(() => clearTimeout(guard));
  return transition;
}

/**
 * What is in transition is a picture, and a click on it reaches nothing, or what is behind
 * it. The transition then ends at once, and the click goes to what was under it.
 */
function catchLostClick(event: MouseEvent): void {
  const { target, clientX: x, clientY: y } = event;
  const root = document.documentElement;
  const { activeViewTransition } = document as { activeViewTransition?: ViewTransition | null };
  if (!activeViewTransition || !event.isTrusted || !(target instanceof Element)) return;
  const isUnder = (element: Element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return x >= left && x <= right && y >= top && y <= bottom;
  };
  // The first of them lies over the others.
  const picture = ["dialog[open]", "#side", "#shade"]
    .flatMap((name) => [...document.querySelectorAll(name)])
    .find(isUnder);
  const isLost = target === root || (picture && (target === picture || !picture.contains(target)));
  if (!isLost) return;
  event.stopImmediatePropagation();
  // The colours can be turned around while they spread.
  if (root.matches(":active-view-transition-type(theme)")) {
    const buttons = "button[data-theme-button], [data-theme-button] button";
    const button = [...document.querySelectorAll<HTMLElement>(buttons)].find(isUnder);
    if (button) {
      button.click();
      return;
    }
  }
  activeViewTransition.skipTransition();
  void activeViewTransition.finished.then(() => {
    const under = document
      .elementFromPoint(x, y)
      ?.closest("a, button, input, summary, label, #shade");
    if (!(under instanceof HTMLElement)) return;
    under.focus();
    under.click();
  });
}
globalThis.addEventListener?.("click", catchLostClick, { capture: true });

/** Makes a change together with the transition that is about to begin, if there is one. */
export function alongside(change: () => void): void {
  if (waiting) waiting.push(change);
  else change();
}

/** Like `useState`, for what replaces or unfolds a part of the page. */
export function useSwap<T>(first: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(first);
  const swap = useCallback((next: T) => animate("swap", () => setValue(() => next)), []);
  return [value, swap];
}

/** Lets an element grow or shrink to the height it has now. */
function grow(element: HTMLElement, from: number): void {
  const frames = [from, element.offsetHeight].map((height) => ({
    height: `${height}px`,
    // In a flexible column it would be squeezed to its new height at once.
    minHeight: `${height}px`,
    overflow: "clip",
  }));
  element.animate(frames, { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
}

/** For an element whose height changes with a value that may come later than the click for it. */
export function useGrowth<T extends HTMLElement>(value: unknown): RefObject<T | null> {
  const box = useRef<T>(null);
  const last = useRef(0);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    for (const running of element.getAnimations()) running.cancel();
    const { offsetHeight } = element;
    if (last.current > 0 && last.current !== offsetHeight && !wantsLess()) {
      grow(element, last.current);
    }
    last.current = offsetHeight;
  }, [value]);
  return box;
}

/**
 * Makes a change that gives an element another height, and grows or shrinks it.
 * Before the page is drawn it is as high as it was, so it need not scroll up at once.
 */
export function resize(element: HTMLElement | null, change: () => void): void {
  if (!element || wantsLess()) {
    change();
    return;
  }
  const from = element.offsetHeight;
  const scroller = element.closest("#side") ?? document.scrollingElement!;
  const at = scroller.scrollTop;
  // One that still runs would hold the new height back.
  for (const running of element.getAnimations()) running.cancel();
  flushSync(change);
  grow(element, from);
  scroller.scrollTo({ top: at, behavior: "instant" });
}

/** What was there before anyone could see its skeleton. */
export const AT_ONCE = 50;

/** For how long what is there waits for the rest. */
const TOGETHER = 400;

/** Until all of these are there, or have failed, but not for long. */
export const together = (parts: readonly Promise<unknown>[]): Promise<unknown> =>
  Promise.race([
    Promise.allSettled(parts),
    new Promise((resolve) => {
      setTimeout(resolve, TOGETHER);
    }),
  ]);

let loading = 0;
let arrived: (() => void)[] = [];
let patience: ReturnType<typeof setTimeout> | undefined;

function showArrived(): void {
  clearTimeout(patience);
  patience = undefined;
  if (arrived.length === 0) return;
  // In the middle of another transition it would jump into place.
  const { activeViewTransition } = document as { activeViewTransition?: ViewTransition | null };
  if (activeViewTransition) {
    void activeViewTransition.finished.catch(() => {}).then(showArrived);
    return;
  }
  const changes = arrived;
  arrived = [];
  animate("load", () => {
    for (const change of changes) change();
  });
}

/**
 * Call it when something begins to load, and what it returns to show that. What takes the
 * place of skeletons does so together, or each part would push the others around.
 */
export function awaitArrival(): (change: () => void) => void {
  const start = performance.now();
  loading += 1;
  return (change) => {
    loading -= 1;
    if (performance.now() - start < AT_ONCE || !document.querySelector("[data-skeleton]")) {
      change();
    } else {
      arrived.push(change);
      patience ??= setTimeout(showArrived, TOGETHER);
    }
    if (loading === 0) showArrived();
  };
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
