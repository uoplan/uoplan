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
