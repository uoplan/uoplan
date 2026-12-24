/** The student's courses of every term, wherever the plan keeps them, and changes to them. */

import type { CourseCode } from "@uoplan/data/schema";
import type { Degree, Saved } from "@uoplan/planner";
import { compareTerms, isOver, keyOf, nextTerm } from "./termKeys.ts";
import type { TermKey } from "./termKeys.ts";

export interface StudiedCourse {
  code: CourseCode;
  /** Unknown for some passed courses. */
  term?: TermKey;
  /**
   * - `passed`: as the student said
   * - `timetable`: in a timetable, so in progress or about to be
   * - `later`: only planned
   */
  from: "passed" | "timetable" | "later";
  /** When they are not those of the catalogue. */
  credits?: number;
  /** Its colour in the timetable. */
  color?: number;
}

/** Each course once: a passed one is no longer planned. Only transferred credits repeat. */
export function studiedCourses({
  plans,
  terms,
  degree,
}: Pick<Saved, "plans" | "terms" | "degree">): StudiedCourse[] {
  const passed = (degree?.passed ?? []).map(
    ({ code, when, credits }): StudiedCourse => ({ code, term: when, credits, from: "passed" }),
  );
  const timetables = terms.flatMap((term) =>
    (plans[term.id]?.courses ?? []).map(
      (code): StudiedCourse => ({
        code,
        term: keyOf(term),
        from: "timetable",
        color: plans[term.id].colors[code],
      }),
    ),
  );
  const later = Object.entries(degree?.later ?? {}).flatMap(([term, codes]) =>
    codes.map((code): StudiedCourse => ({ code, term, from: "later" })),
  );
  const seen = new Set<CourseCode>();
  return [...passed, ...timetables, ...later].filter(
    ({ code }) => (!seen.has(code) || code.endsWith("XXX")) && seen.add(code),
  );
}

export interface TermCard {
  /** Absent for passed courses whose term is unknown. */
  key?: TermKey;
  state: "done" | "current" | "next" | "later";
  /** Its classes are over, but the student has not said how they went. */
  isOver: boolean;
  courses: StudiedCourse[];
}

/** Every term with courses, the one being planned, and at least two after it. */
export function termCards(
  courses: readonly StudiedCourse[],
  upNext: TermKey,
  today: Date,
): TermCard[] {
  const keys = new Set(courses.flatMap(({ term }) => term ?? []));
  const last = [...keys, upNext].reduce((a, b) => (compareTerms(a, b) > 0 ? a : b));
  const end = last === upNext ? nextTerm(nextTerm(last)) : nextTerm(last);
  for (let key = upNext; compareTerms(key, end) <= 0; key = nextTerm(key)) keys.add(key);

  const cards = [...keys].sort(compareTerms).map((key): TermCard => {
    const own = courses.filter((course) => course.term === key);
    const order = compareTerms(key, upNext);
    const isDone = own.length > 0 && own.every(({ from }) => from === "passed");
    return {
      key,
      state: isDone ? "done" : order < 0 ? "current" : order === 0 ? "next" : "later",
      isOver: !isDone && order < 0 && isOver(key, today),
      courses: own,
    };
  });
  const undated = courses.filter(({ term }) => !term);
  return undated.length > 0
    ? [{ state: "done", isOver: false, courses: undated }, ...cards]
    : cards;
}

// --- Changes ----------------------------------------------------------------

const without = <T>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));

export function planLater(degree: Degree, key: TermKey, codes: CourseCode[]): Degree {
  const rest = without(degree.later, key);
  return { ...degree, later: codes.length > 0 ? { ...rest, [key]: codes } : rest };
}

/** Counts a course toward another requirement, or toward the best one again with `null`. */
export function countToward(degree: Degree, code: CourseCode, requirement: string | null): Degree {
  const rest = without(degree.assigned, code);
  return { ...degree, assigned: requirement ? { ...rest, [code]: requirement } : rest };
}

export function passTerm(degree: Degree, key: TermKey, courses: readonly StudiedCourse[]): Degree {
  const passed = courses
    .filter(({ from }) => from !== "passed")
    .map(({ code }) => ({ code, when: key }));
  return { ...planLater(degree, key, []), passed: [...degree.passed, ...passed] };
}
