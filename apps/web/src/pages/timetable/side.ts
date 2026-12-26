/** What is open beside the week: a course in its place in the list, or the preferences. */

import { create } from "zustand";
import { animate } from "../../app/motion.ts";
import { say } from "../../app/overlay.ts";
import { planner } from "../../app/planner.ts";

export interface CourseSide {
  show: "course" | "swap";
  code: string;
}

export type Side = { show: "preferences" } | CourseSide;

export const useSide = create<{ side: Side | null }>(() => ({ side: null }));

/** The course under the pointer, in the list or in the week: it lights up in both. */
export const usePointed = create<{ course: string | undefined }>(() => ({ course: undefined }));
export const point = (course?: string): void => usePointed.setState({ course });

const isWide = () => matchMedia("(min-width: 761px)").matches;

/** On a computer a course opens in its place in the list. Else the side is replaced. */
const kindFor = (side: Side | null, otherwise: "open" | "close") => {
  const isPreferences = [side, useSide.getState().side].some((s) => s?.show === "preferences");
  return isPreferences || !isWide() ? otherwise : "list";
};

export function openSide(side: Side): void {
  if (!isWide()) {
    // They would lie over the buttons of the sheet.
    say(null);
    planner.forgetUndo();
  }
  animate(kindFor(side, "open"), () => useSide.setState({ side }));
}
/** Goes between the two sides of the course that is open, which stays where it is. */
export function turnTo(side: CourseSide): void {
  animate(isWide() ? "list" : "swap", () => useSide.setState({ side }));
}
/** Opens a course, or closes it when it is the one that is open. */
export function toggleCourse(code: string): void {
  const { side } = useSide.getState();
  if (side && "code" in side && side.code === code) closeSide();
  else openSide({ show: "course", code });
}
/** Whose panel was just closed with the focus in it, which then goes back to where it opens. */
let left: string | undefined;
export function takeFocus(opener: string, button: HTMLElement | null): void {
  if (!button || left !== opener) return;
  left = undefined;
  button.focus({ preventScroll: true });
}

export function closeSide(): void {
  if (useSide.getState().side) closeWith(() => {});
}
/** Closes it in the same movement as another change. */
export function closeWith(change: () => void): void {
  const { side } = useSide.getState();
  const hasFocus = document.querySelector("#side")?.contains(document.activeElement);
  animate(kindFor(null, "close"), () => {
    if (hasFocus && side) left = "code" in side ? side.code : side.show;
    change();
    useSide.setState({ side: null });
  });
}
