import type { SchoolData } from "@uoplan/data";
import { catalogueOf, studentRecord } from "@uoplan/degree";
import type { StudentRecord } from "@uoplan/degree";
import type { Saved } from "@uoplan/planner";
import { school } from "./data.ts";
import { studiedCourses } from "./studied.ts";
import { compareTerms, keyOf } from "./termKeys.ts";

/** What the student will have behind them when the term they are planning starts, and beside it. */
export function recordOf(
  data: SchoolData,
  saved: Pick<Saved, "plans" | "terms" | "degree" | "term">,
): StudentRecord {
  const next = saved.terms.find((t) => t.id === saved.term);
  const courses = studiedCourses(saved);
  const before = courses.filter(
    ({ from, term }) => from === "passed" || (next && term && compareTerms(term, keyOf(next)) < 0),
  );
  const sameTerm = courses.filter(({ term }) => next && term === keyOf(next));
  const taken = before.map(({ code, credits, from }) => ({
    code,
    credits: credits ?? data.course(code)?.credits ?? school.courseCredits,
    status: from === "passed" ? ("done" as const) : ("planned" as const),
  }));
  return studentRecord(
    taken,
    catalogueOf(data),
    sameTerm.map(({ code }) => code),
  );
}
