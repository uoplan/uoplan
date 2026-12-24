/** Where else a class could go: the other sections, each with what it would move. */

import { swapTo } from "@uoplan/planner";
import type { Block, ClassSlot, Plan, Swap } from "@uoplan/planner";

export interface Spot extends Block {
  /** The sections that meet at these times. */
  sections: string[];
  /** Taking the first of them. */
  swap: Swap;
}

export function spotsFor({ course, type }: ClassSlot, plan: Plan, swaps: Swap[]): Spot[] {
  const now = plan.timetable[course];
  const byTimes = new Map<string, Spot[]>();
  for (const { id, type: other, meetings } of plan.snapshots[course].sections) {
    if (other !== type || id === now[type]) continue;
    const swap = swapTo(swaps, now, type, id);
    if (!swap) continue;
    const times = JSON.stringify(meetings);
    const same = byTimes.get(times);
    // The spots of one section share its list.
    if (same?.[0]) same[0].sections.push(id);
    else {
      const sections = [id];
      const spots = meetings.map(([day, start, end]) => ({ day, start, end, sections, swap }));
      byTimes.set(times, spots);
    }
  }
  return [...byTimes.values()].flat();
}
