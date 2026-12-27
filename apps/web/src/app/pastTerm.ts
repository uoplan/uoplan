/** Reads terms too old to be in the index. */

import type { TermId } from "@uoplan/data/schema";
import { pastTerm } from "@uoplan/data/term";

export { pastTerm };

const PART = { winter: 0, summer: 1 / 3, fall: 2 / 3 };

/** Where a term falls on a scale of years: winter 2018 is 2018, fall 2018 is 2018.67. */
export function termPosition(id: TermId): number {
  const { season, year } = pastTerm(id);
  return year + PART[season];
}

/** The first with grades and surveys, which only uOttawa publishes. */
const FIRST: TermId = "2175";

/** Every term from the first with grades to the one of this day, so that all charts line up. */
export function timeline(today = new Date()): TermId[] {
  const now = today.getFullYear() + today.getMonth() / 12;
  const terms: TermId[] = [];
  for (let year = 2017; year <= now; year++) {
    for (const season of [1, 5, 9]) terms.push(`2${year % 100}${season}`);
  }
  return terms.filter((id) => id >= FIRST && termPosition(id) <= now);
}
