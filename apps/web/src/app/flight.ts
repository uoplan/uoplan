/** A course that goes from a list to the timetable beside it, and the list that closes up. */

import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { wantsLess } from "./motion.ts";

const FLY = 440;
const MOVE = { duration: 300, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };

/** A picture of a row, in a list of its own so that it looks the same. */
function picture(row: HTMLElement): HTMLElement {
  const list = row.parentElement!.cloneNode() as HTMLElement;
  list.append(row.cloneNode(true));
  list.style.cssText = `position: absolute; top: 0; left: 0; width: ${row.offsetWidth}px`;
  return list;
}

/** Puts pictures over the page, where they reach nothing and nobody reads them. */
function ghostAt({ left, top, width, height }: DOMRect, ...pictures: HTMLElement[]): HTMLElement {
  const ghost = document.createElement("div");
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.cssText = `position: fixed; z-index: 30; left: ${left}px; top: ${top}px;
    width: ${width}px; height: ${height}px; overflow: clip; border-radius: 18px;
    background: var(--panel); pointer-events: none`;
  ghost.append(...pictures);
  document.body.append(ghost);
  return ghost;
}

/** The new row in the timetable, if there is one beside the list. */
function landing(code: string): HTMLElement | null {
  const row = document.querySelector<HTMLElement>(`#chosen [data-code="${CSS.escape(code)}"]`);
  return row?.offsetParent ? row : null;
}

/** Adds a course, whose row then goes to the timetable, or just goes if that is not here. */
export function flyToTimetable(code: string, row: HTMLElement | null, add: () => void): void {
  if (!row || wantsLess()) {
    add();
    return;
  }
  const from = row.getBoundingClientRect();
  const before = picture(row);
  flushSync(add);

  const target = landing(code);
  if (!target) {
    // Search results stay in their list.
    if (row.isConnected) return;
    const ghost = ghostAt(from, before);
    ghost.animate(
      { opacity: 0, transform: "scale(0.96)" },
      { duration: 180, fill: "forwards" },
    ).onfinish = () => ghost.remove();
    return;
  }

  // Its own way to appear would have it start from nothing, and its place is needed now.
  target.style.transition = "none";
  const side = target.closest("#chosen")!;
  side.scrollTop += Math.max(
    0,
    target.getBoundingClientRect().bottom - side.getBoundingClientRect().bottom,
  );
  const to = target.getBoundingClientRect();
  const after = picture(target);
  after.style.width = "100%";
  target.style.removeProperty("transition");
  target.animate(
    [
      { height: "0", marginTop: "-6px" },
      { height: `${to.height}px`, marginTop: "0" },
    ],
    MOVE,
  );
  target.firstElementChild?.animate({ opacity: [0, 0] }, FLY);

  const ghost = ghostAt(from, before, after);
  before.animate({ opacity: [1, 0, 0], offset: [0, 0.5, 1] }, FLY);
  after.animate({ opacity: [0, 0, 1, 1], offset: [0, 0.2, 0.6, 1] }, FLY);
  ghost.animate(
    {
      transform: ["none", `translate(${to.left - from.left}px, ${to.top - from.top}px)`],
      width: [`${from.width}px`, `${to.width}px`],
      height: [`${from.height}px`, `${to.height}px`],
      borderRadius: ["18px", "10px"],
      boxShadow: ["0 0 0 rgb(0 0 0 / 0%)", "0 10px 28px rgb(0 0 0 / 22%)", "0 0 0 rgb(0 0 0 / 0%)"],
    },
    { duration: FLY, easing: "cubic-bezier(0.4, 0, 0.1, 1)" },
  ).onfinish = () => ghost.remove();
}

/** A new row comes out from behind the one above it, narrower and tilted back at first. */
function unstack(row: HTMLElement, from: number | undefined, zIndex: number): void {
  const options = { ...MOVE, duration: 460, id: "moving" };
  if (from === undefined) {
    row.animate({ opacity: [0, 1] }, options);
    return;
  }
  row.animate(
    {
      zIndex: [zIndex, zIndex],
      transformOrigin: ["top", "top"],
      transform: [
        `perspective(900px) translateY(${from}px) scale(0.88) rotateX(-50deg)`,
        "perspective(900px) translateY(0) scale(1) rotateX(0)",
      ],
    },
    options,
  );
}

/** For a list whose rows move to their new places, together with what is under the list. */
export function useMovingRows(moves: boolean): RefObject<HTMLUListElement | null> {
  const list = useRef<HTMLUListElement>(null);
  const last = useRef<{ tops: Map<Element, number>; height: number }>(undefined);
  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul || !moves) return;
    const rows = [...ul.children] as HTMLElement[];
    const tops = new Map(rows.map((row) => [row as Element, row.offsetTop - ul.offsetTop]));
    const old = last.current;
    const isSame =
      old?.tops.size === tops.size && rows.every((row) => old.tops.get(row) === tops.get(row));
    if (isSame) return;
    // Those that still move go on from where they are.
    const running = ul.getAnimations({ subtree: true }).filter(({ id }) => id === "moving");
    const shownHeight = running.length > 0 ? ul.offsetHeight : old?.height;
    const shifts = rows.map((row) =>
      Number.parseFloat(getComputedStyle(row).translate.split(" ")[1]),
    );
    for (const animation of running) animation.cancel();
    const height = ul.offsetHeight;
    last.current = { tops, height };
    if (!old || wantsLess()) return;

    const options = { ...MOVE, id: "moving" };
    // Where the row above is shown now.
    let above: number | undefined;
    for (const [i, row] of rows.entries()) {
      const was = old.tops.get(row);
      if (was === undefined) {
        unstack(row, above === undefined ? undefined : above - tops.get(row)!, -i);
        continue;
      }
      above = was + (shifts[i] || 0);
      const by = was + (shifts[i] || 0) - tops.get(row)!;
      if (by !== 0) row.animate({ translate: [`0 ${by}px`, "0 0"] }, options);
    }
    if (shownHeight !== height) {
      ul.animate({ height: [`${shownHeight}px`, `${height}px`] }, options);
    }
  });
  return list;
}
