/** Going back leads to the page as it was left: as far down, and with as much of it shown. */

import { useState } from "react";
import type { router as Router } from "../routes.tsx";

interface Entry {
  height?: number;
  state: Map<string, unknown>;
}

const entries = new Map<string, Entry>();
const entryOf = (key = "") => {
  const entry = entries.get(key) ?? { state: new Map<string, unknown>() };
  entries.set(key, entry);
  return entry;
};

/** Like `useState`, but still there when one comes back to this page. */
export function useHere<T>(name: string, first: T): [T, (value: T) => void] {
  // The browser is at another page already when this one goes.
  const [entry] = useState(() => entryOf(history.state?.__TSR_key));
  const [value, setValue] = useState(() => (entry.state.get(name) as T | undefined) ?? first);
  const set = (next: T) => {
    entry.state.set(name, next);
    setValue(next);
  };
  return [value, set];
}

/** Keeps a page as high as it was until its content is there, so that it can be scrolled to. */
export function keepPlaces(router: typeof Router): void {
  const { body } = document;
  router.subscribe("onBeforeNavigate", ({ fromLocation }) => {
    if (fromLocation) entryOf(fromLocation.state.__TSR_key).height = body.offsetHeight;
  });
  router.subscribe("onBeforeRouteMount", ({ toLocation, pathChanged }) => {
    const height = pathChanged && entries.get(toLocation.state.__TSR_key ?? "")?.height;
    if (!height) return;
    body.style.minHeight = `${height}px`;
    const until = performance.now() + 3000;
    const release = () => {
      if (document.querySelector("[data-skeleton]") && performance.now() < until) {
        requestAnimationFrame(release);
      } else body.style.minHeight = "";
    };
    // Not before the page has been put in place.
    setTimeout(release, 100);
  });
}
