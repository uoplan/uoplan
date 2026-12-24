/** Reads terms too old to be in the index. */

import type { Season, TermId } from "@uoplan/data/schema";

const SEASON_OF: Record<string, Season> = {
  // The two schools count differently: 2271 is winter 2027, and so is 202710.
  1: "winter",
  5: "summer",
  9: "fall",
  10: "winter",
  20: "summer",
  30: "fall",
};

/** "2189" → fall 2018 */
export function pastTerm(id: TermId): { season: Season; year: number } {
  const long = id.length === 6;
  return {
    season: SEASON_OF[id.slice(long ? 4 : 3)] ?? "fall",
    year: long ? Number(id.slice(0, 4)) : 2000 + Number(id.slice(1, 3)),
  };
}

const PART = { winter: 0, summer: 1 / 3, fall: 2 / 3 };

/** Where a term falls on a scale of years: winter 2018 is 2018, fall 2018 is 2018.67. */
export function termPosition(id: TermId): number {
  const { season, year } = pastTerm(id);
  return year + PART[season];
}
