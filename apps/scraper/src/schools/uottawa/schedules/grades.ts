/** Adds to each section how its instructors graded the course in the same term before. */

import { fold } from "@uoplan/data/words";
import type { SchedulesData } from "../../../schedules/types.ts";
import { normalizeWhitespace } from "../../../shared/text.ts";

type Distribution = Record<string, number>;

/** A course in `grades.json`. */
export interface GradedCourse {
  code: string;
  sections: { name?: string; termId: number; section: string; distribution: Distribution }[];
}

const nameKey = (name: string) => normalizeWhitespace(fold(name));

function sum(distributions: Distribution[]): Distribution {
  const total: Distribution = {};
  for (const distribution of distributions) {
    for (const [grade, count] of Object.entries(distribution)) {
      total[grade] = (total[grade] ?? 0) + count;
    }
  }
  return total;
}

const hasGrades = (distribution: Distribution) => Object.values(distribution).some((n) => n > 0);

/**
 * Sets the `distribution` of each section: the grades its instructors gave in this course and
 * term, or else all grades of the course. Sections of other courses get none.
 */
export function addGrades(data: SchedulesData, grades: GradedCourse[]): void {
  const termId = Number(data.termId);
  const graded = new Map(grades.map((course) => [course.code, course.sections]));
  for (const course of data.schedules) {
    const past = graded.get(course.courseCode) ?? [];
    const all = sum(past.map((section) => section.distribution));
    if (!hasGrades(all)) continue;
    for (const section of Object.values(course.components).flat()) {
      const names = new Set(section.times.map((time) => nameKey(time.instructor ?? "")));
      names.delete("staff");
      const own = sum(
        [...names].flatMap((name) =>
          past
            .filter((p) => p.termId === termId && p.name && nameKey(p.name) === name)
            .map((p) => p.distribution),
        ),
      );
      section.distribution = hasGrades(own) ? own : all;
    }
  }
}
