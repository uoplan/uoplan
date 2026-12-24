/** What is open beside the week: a course in its place in the list, or the preferences. */

import { create } from "zustand";
import { animate } from "../../app/motion.ts";

export interface CourseSide {
  show: "course" | "swap";
  code: string;
}

export type Side = { show: "preferences" } | CourseSide;

export const useSide = create<{ side: Side | null }>(() => ({ side: null }));

export const openSide = (side: Side): void => animate("open", () => useSide.setState({ side }));
/** Opens a course, or closes it when it is the one that is open. */
export function toggleCourse(code: string): void {
  const { side } = useSide.getState();
  if (side && "code" in side && side.code === code) closeSide();
  else openSide({ show: "course", code });
}
export function closeSide(): void {
  if (useSide.getState().side) animate("close", () => useSide.setState({ side: null }));
}
