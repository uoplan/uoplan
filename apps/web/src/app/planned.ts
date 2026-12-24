import type { SchoolData } from "@uoplan/data";
import type { CourseCode, Term } from "@uoplan/data/schema";
import { useEffect } from "react";
import { useData } from "./data.ts";
import { planner, useTerm } from "./planner.ts";
import { planLater } from "./studied.ts";
import { keyOf } from "./termKeys.ts";

/** What the degree plans for the term, or a transcript lists, is on the timetable too. */
export function usePlannedCourses(): void {
  const data = useData();
  const term = useTerm();
  useEffect(() => {
    if (data && term) void addPlanned(data, term);
  }, [data, term]);
}

/** Moves the courses planned for a term into its timetable, now that it has one. */
async function addPlanned(data: SchoolData, term: Term): Promise<void> {
  const codes = planner.store.getState().degree?.later[keyOf(term)] ?? [];
  const isGiven = (code: CourseCode) => data.course(code)?.terms.includes(term.id) ?? false;
  if (!codes.some(isGiven)) return;
  for (const code of codes.filter(isGiven)) await planner.add(code);
  const { degree } = planner.store.getState();
  const others = codes.filter((code) => !isGiven(code));
  if (degree) planner.setDegree(planLater(degree, keyOf(term), others));
}
