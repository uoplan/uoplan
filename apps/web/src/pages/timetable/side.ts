/** What the side of the timetable shows instead of the courses. */

import { create } from "zustand";

export type Side = { show: "preferences" } | { show: "course" | "swap"; code: string };

export const useSide = create<{ side: Side | null }>(() => ({ side: null }));

export const openSide = (side: Side): void => useSide.setState({ side });
export const closeSide = (): void => useSide.setState({ side: null });
