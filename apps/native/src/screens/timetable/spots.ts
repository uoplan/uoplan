/** Where else a class could go: the other sections, each with what it would move. */

import type { Block, Place } from "@uoplan/planner";

export interface Spot extends Block {
  /** The sections that meet at these times. */
  sections: string[];
  /** Taking the first of them. */
  swap: Place["swap"];
}

export const spotsFor = (places: Place[]): Spot[] =>
  places.flatMap(({ sections, swap }) =>
    sections[0].meetings.map(([day, start, end]) => ({
      day,
      start,
      end,
      sections: sections.map((s) => s.id),
      swap,
    })),
  );
