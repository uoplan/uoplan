/** Makes the catalogue's requirements easier to scan. */

import type { CourseCode } from "@uoplan/data/schema";
import type { Requirement } from "@uoplan/degree";

const NUMBER = /^(?:\d+\s*[a-z]?|[a-zA-Z])[.)]\s+/;
const CREDITS =
  /^\d+(?:\.\d+)?\s+(?:[^\d\s]+\s+){0,3}?(?:credits?|units?|crédits?)\b(?:\s+(?:of|in|from|de|en|parmi)\b)?\s*/i;
const BULLET = /^[\s:&*-]+/;
const END = /\s*(?:\(\d+(?:\.\d+)?\s+(?:credits?|units?)\))?\s*:?\s*$/i;

/**
 * "6 optional course units in communication (CMN)" → "Communication (CMN)":
 * the credits are shown beside it. Empty when nothing else is said.
 */
export function tidyTitle(title: string): string {
  const rest = title.replace(NUMBER, "").replace(CREDITS, "").replace(BULLET, "").replace(END, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** The course that fills a requirement for just one, or that has to. */
const onlyCourse = ({ courses, needs }: Requirement): CourseCode | undefined =>
  courses[0]?.code ?? needs[0]?.courses[0];

/** The codes of "this course" or "one of these courses", which take one line. Else null. */
export function singleCourses(requirement: Requirement): CourseCode[] | null {
  const { kind, title, courses, needs, children } = requirement;
  if (title) return null;
  if (kind === "one") {
    const options = children.map(singleCourses);
    return options.every((option) => option?.length === 1)
      ? options.flatMap((option) => option ?? [])
      : null;
  }
  const isOne =
    kind === "courses" &&
    courses.length + needs.length === 1 &&
    (needs[0]?.courses.length ?? 1) === 1;
  const code = onlyCourse(requirement);
  return isOne && code && (needs[0]?.filters.length ?? 0) === 0 ? [code] : null;
}

export interface Arranged {
  /** Single courses that all have to be taken. */
  required: Requirement[];
  others: Requirement[];
  /** What only the student can tell. */
  checks: string[];
}

export function arrange(requirements: readonly Requirement[]): Arranged {
  const [only, ...more] = requirements;
  // A page's heading over everything says nothing.
  if (only?.kind === "all" && more.every((r) => r.kind === "check") && only.children.length > 1) {
    return arrange([...only.children, ...more]);
  }
  const rest = requirements.filter((r) => r.kind !== "check");
  return {
    required: rest.filter((r) => singleCourses(r)),
    others: rest.filter((r) => !singleCourses(r)),
    checks: requirements.filter((r) => r.kind === "check").map((r) => tidyTitle(r.title)),
  };
}

/** The requirements a course can be moved to: not those inside an option not taken. */
export function places(requirements: readonly Requirement[]): Requirement[] {
  return requirements.flatMap((r) => {
    if (r.kind === "courses") return r.credits > 0 ? [r] : [];
    if (r.kind === "one") return places(r.children.slice(r.chosen ?? 0, (r.chosen ?? 0) + 1));
    return places(r.children);
  });
}
