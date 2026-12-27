import type { CourseCode, Season, Term, TermId } from "./schema.ts";

/** The term as it is for one course: some subjects have classes when the others have a break. */
export function termOf(term: Term, code: CourseCode): Term {
  const [subject] = code.split(" ");
  const breaks = term.breaks.filter(({ except }) => !except?.includes(subject));
  return breaks.length === term.breaks.length ? term : { ...term, breaks };
}

const SEASON_OF: Record<string, Season> = {
  // The two schools count differently: 2271 is winter 2027, and so is 202710.
  1: "winter",
  5: "summer",
  9: "fall",
  10: "winter",
  20: "summer",
  30: "fall",
};

/** What the number of a term says, also of one too old to be in the index: "2189" → fall 2018 */
export function pastTerm(id: TermId): { season: Season; year: number } {
  const long = id.length === 6;
  return {
    season: SEASON_OF[id.slice(long ? 4 : 3)] ?? "fall",
    year: long ? Number(id.slice(0, 4)) : 2000 + Number(id.slice(1, 3)),
  };
}
