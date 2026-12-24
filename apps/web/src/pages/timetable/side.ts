/** What the side of the timetable shows instead of the courses. */

import { create } from "zustand";
import { animate } from "../../app/motion.ts";

export type Side = { show: "preferences" } | { show: "course" | "swap"; code: string };

export const useSide = create<{ side: Side | null }>(() => ({ side: null }));

export const openSide = (side: Side): void => animate("open", () => useSide.setState({ side }));
export function closeSide(): void {
  if (useSide.getState().side) animate("close", () => useSide.setState({ side: null }));
}
