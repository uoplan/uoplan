/** What is open beside the week: a course in its place in the list, or the preferences. */

import { create } from "zustand";
import { animate } from "../../app/motion.ts";

export interface CourseSide {
  show: "course" | "swap";
  code: string;
}

export type Side = { show: "preferences" } | CourseSide;

export const useSide = create<{ side: Side | null }>(() => ({ side: null }));

/** The course under the pointer, in the list or in the week: it lights up in both. */
export const usePointed = create<{ course: string | undefined }>(() => ({ course: undefined }));
export const point = (course?: string): void => usePointed.setState({ course });

/** On a computer a course opens in its place in the list. Else the side is replaced. */
const kindFor = (side: Side | null, otherwise: "open" | "close") => {
  const isPreferences = [side, useSide.getState().side].some((s) => s?.show === "preferences");
  return isPreferences || !matchMedia("(min-width: 761px)").matches ? otherwise : "list";
};

export const openSide = (side: Side): void =>
  animate(kindFor(side, "open"), () => useSide.setState({ side }));
/** Opens a course, or closes it when it is the one that is open. */
export function toggleCourse(code: string): void {
  const { side } = useSide.getState();
  if (side && "code" in side && side.code === code) closeSide();
  else openSide({ show: "course", code });
}
export function closeSide(): void {
  if (useSide.getState().side) closeWith(() => {});
}
/** Closes it in the same movement as another change. */
export function closeWith(change: () => void): void {
  animate(kindFor(null, "close"), () => {
    change();
    useSide.setState({ side: null });
  });
}
