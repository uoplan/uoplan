import type { CourseCode, Term } from "./schema.ts";

/** The term as it is for one course: some subjects have classes when the others have a break. */
export function termOf(term: Term, code: CourseCode): Term {
  const [subject] = code.split(" ");
  const breaks = term.breaks.filter(({ except }) => !except?.includes(subject));
  return breaks.length === term.breaks.length ? term : { ...term, breaks };
}
