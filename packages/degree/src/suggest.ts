import type { CourseCode, RequiresFile } from "@uoplan/data/schema";
import { courseKey, languageTwin, levelOf } from "./catalogue.ts";
import { openNeeds } from "./evaluate.ts";
import type { Need, Progress } from "./evaluate.ts";
import { matches } from "./filter.ts";
import { coursesIn, prerequisiteStatus } from "./prerequisites.ts";
import type { Met, StudentRecord } from "./prerequisites.ts";

export interface Suggestion {
  code: CourseCode;
  /** The requirement it counts toward. */
  requirement: string;
  /** Never "no". */
  prerequisites: Met;
}

export interface SuggestInput {
  progress: Progress;
  /** The student's courses before the term. */
  record: StudentRecord;
  requires: RequiresFile;
  /** Courses given in the term. */
  offered: Iterable<CourseCode>;
  /** Suggests the French one of a course given in both languages. */
  french?: boolean;
  limit?: number;
}

/**
 * Courses to take next: those that have to be taken first, then those from a
 * list, then those of a subject. Free electives are left to the student.
 */
export function suggestCourses(input: SuggestInput): Suggestion[] {
  const { progress, record, requires, offered, french = false, limit = 20 } = input;
  const { catalogue } = record;
  const needs = openNeeds(progress).map((need) => ({
    ...need,
    listed: new Set(need.courses.map((code) => courseKey(code, catalogue))),
  }));

  /** How many of the listed courses still needed ask for each course. */
  const unlocks = new Map<CourseCode, number>();
  for (const code of new Set(needs.flatMap((need) => need.courses))) {
    const rule = requires[code];
    const before = rule ? coursesIn(rule).map((c) => courseKey(c, catalogue)) : [];
    for (const key of new Set(before)) unlocks.set(key, (unlocks.get(key) ?? 0) + 1);
  }

  const isInSubject = (need: Need, code: CourseCode) =>
    need.filters.some(
      (filter) =>
        filter.subjects?.some((s) => code.startsWith(s.subject)) &&
        matches(filter, code, catalogue) &&
        // "In computer science" does not mean graduate courses, unless it says so.
        (levelOf(code) < 5000 || filter.levels || filter.subjects.some((s) => s.levels)),
    );

  /** Smaller is better. */
  function useOf(code: CourseCode, key: CourseCode): { need: Need; rank: number } | null {
    let best: { need: Need; rank: number } | null = null;
    for (const need of needs) {
      const rank = need.listed.has(key) ? (need.courses.length === 1 ? 0 : 1) : 2;
      if (best && best.rank <= rank) continue;
      if (rank < 2 || isInSubject(need, code)) best = { need, rank };
    }
    return best;
  }

  const found = new Map<CourseCode, Suggestion & { order: number[] }>();
  for (const code of offered) {
    const key = courseKey(code, catalogue);
    if ([record.done, record.planned, record.sameTerm].some((codes) => codes.has(key))) continue;
    if (found.has(key) && isFrench(code) !== french) continue;
    const use = useOf(code, key);
    if (!use) continue;
    const rule = requires[code];
    const { met } = rule ? prerequisiteStatus(rule, record) : { met: "yes" as const };
    if (met === "no") continue;
    found.set(key, {
      code,
      requirement: use.need.id,
      prerequisites: met,
      order: [met === "unknown" ? 1 : 0, use.rank, -(unlocks.get(key) ?? 0), levelOf(code)],
    });
  }
  return [...found.values()]
    .toSorted((a, b) => compare(a.order, b.order) || (a.code < b.code ? -1 : 1))
    .slice(0, limit)
    .map(({ code, requirement, prerequisites }) => ({ code, requirement, prerequisites }));
}

const isFrench = (code: CourseCode) => code > (languageTwin(code) ?? code);

function compare(a: number[], b: number[]): number {
  const at = a.findIndex((value, i) => value !== b[i]);
  return at < 0 ? 0 : a[at] - b[at];
}
