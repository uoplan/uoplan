import type { CourseCode } from "@uoplan/data/schema";
import { courseKey, levelOf, subjectOf } from "./catalogue.ts";
import type { Catalogue } from "./catalogue.ts";

/** Which courses count. Every limit that is present has to hold; none means any course. */
export interface CourseFilter {
  subjects?: { subject: string; levels?: number[] }[];
  /** 1000, 2000… */
  levels?: number[];
  /** Positions in the school's list of faculties. */
  faculties?: number[];
  /** Subjects and courses that do not count. */
  except?: string[];
  /** The catalogue limits this in words only ("approved technical electives"). */
  approval?: true;
}

/** Whether a course is one of those the filter lets through, under its old code or its new one. */
export function matches(filter: CourseFilter, code: CourseCode, catalogue: Catalogue): boolean {
  const key = courseKey(code, catalogue);
  if (filter.except?.some((e) => courseKey(e, catalogue) === key)) return false;
  const current = catalogue.course(code)?.code ?? code;
  return (
    isWithin(filter, code, catalogue) || (current !== code && isWithin(filter, current, catalogue))
  );
}

/** Whether a course the student took can count because of the filter. */
export const counts = (filter: CourseFilter, code: CourseCode, catalogue: Catalogue): boolean =>
  !catalogue.isExtra(code) && matches(filter, code, catalogue);

function isWithin(filter: CourseFilter, code: CourseCode, catalogue: Catalogue): boolean {
  const subject = subjectOf(code);
  const level = levelOf(code);
  const { subjects, levels, faculties, except } = filter;
  if (levels && !levels.includes(level)) return false;
  if (except?.includes(subject)) return false;
  if (faculties && !faculties.includes(catalogue.facultyOf(subject) ?? -1)) return false;
  return (
    !subjects ||
    subjects.some((s) => s.subject === subject && (!s.levels || s.levels.includes(level)))
  );
}
