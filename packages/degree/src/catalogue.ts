/** What the evaluator has to know about a school's courses. */

import { parseCode } from "@uoplan/data";
import type { Course, SchoolData } from "@uoplan/data";
import type { CourseCode } from "@uoplan/data/schema";
import { SCHOOLS } from "@uoplan/data/school";

export interface Catalogue {
  /** Finds a course by its code or one of its aliases. */
  course: (code: CourseCode) => Pick<Course, "code" | "credits"> | undefined;
  /** Position in `faculties` of the faculty that gives a subject. */
  facultyOf: (subject: string) => number | null;
  faculties: { name: string; nameFr: string }[];
  isSubject: (code: string) => boolean;
  /** Codes of the subjects with this name, in either language. */
  named: (name: string) => string[];
  /** Credits of a course that is not in the catalogue. */
  usualCredits: number;
  /** CSI 2110 is given in French as CSI 2510, and either will do. */
  languageTwins: boolean;
}

export function catalogueOf(data: SchoolData): Catalogue {
  const byName = new Map<string, string[]>();
  for (const { code, name, nameFr, courses } of data.index.subjects) {
    // "Modern languages" are not the two courses of LLM.
    if (courses.length < 3) continue;
    for (const key of new Set([name.toLowerCase(), nameFr.toLowerCase()])) {
      byName.set(key, [...(byName.get(key) ?? []), code]);
    }
  }
  const school = SCHOOLS[data.index.school];
  return {
    course: (code) => data.course(code),
    facultyOf: (subject) => data.subjects.get(subject)?.faculty ?? null,
    faculties: data.index.faculties,
    isSubject: (code) => data.subjects.has(code),
    named: (name) => byName.get(name.toLowerCase()) ?? [],
    usualCredits: school.courseCredits,
    languageTwins: school.has.languageTwins,
  };
}

/** The same course in the other language: 1 to 4 in the hundreds is English, 5 to 8 French. */
export function languageTwin(code: CourseCode): CourseCode | null {
  const match = /^(\S+ \d)([1-8])(.*)$/.exec(code);
  if (!match) return null;
  const hundreds = Number(match[2]);
  return `${match[1]}${hundreds > 4 ? hundreds - 4 : hundreds + 4}${match[3]}`;
}

/** One name for all codes of a course, so that codes can be compared. */
export function courseKey(code: CourseCode, catalogue: Catalogue): CourseCode {
  const own = catalogue.course(code)?.code ?? code;
  if (!catalogue.languageTwins) return own;
  const twin = languageTwin(own);
  return twin && twin < own ? twin : own;
}

export function subjectOf(code: CourseCode): string {
  return parseCode(code)?.subject ?? "";
}

/** "CSI 2110" → 2000 */
export function levelOf(code: CourseCode): number {
  return Number(parseCode(code)?.number[0] ?? 0) * 1000;
}
