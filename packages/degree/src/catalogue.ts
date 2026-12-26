/** What the evaluator has to know about a school's courses. */

import { parseCode } from "@uoplan/data";
import type { Course, SchoolData } from "@uoplan/data";
import type { CourseCode } from "@uoplan/data/schema";
import { SCHOOLS } from "@uoplan/data/school";

export interface Catalogue {
  /** Finds a course by its code or one of its aliases. */
  course: (code: CourseCode) => Pick<Course, "code" | "credits"> | undefined;
  /**
   * A course that is there beside the degree, like a co-op work term. It has credits, but
   * they only count where a program asks for that very course.
   */
  isExtra: (code: CourseCode) => boolean;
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

/**
 * "Stage coop / Co-op Work Term", "Stage de travail I / Work Term I". The number does not
 * tell: CGI 2901 is one, but ADM 4903 is a course like any other. Nor is every "Work Term"
 * one: THE 4905 and PHT 59011 are placements that count.
 */
const EXTRA = /(?<!\p{L})co-?op(?!\p{L})|stage de travail [ivx]+ \/ work term/iu;
/** Those no longer in the catalogue, whose titles are not at hand. */
const OLD_EXTRA = /^(?:SCS|NUT) [2-4]90[12]$|^(?:SCS|ISI) 600[12]$|^ELG 4902$/;
/**
 * "In all cases, credits for this course do not count as part of any program requirements",
 * and the language tests whose units "are not recognized in the elective courses".
 */
const NO_UNITS = new Set(["MAT 1318", "MAT 1339", "MAT 1718", "MAT 1739", "ESL 3100", "FLS 3500"]);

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
    isExtra: (code) => {
      const course = data.course(code);
      return course ? EXTRA.test(course.title) || NO_UNITS.has(course.code) : OLD_EXTRA.test(code);
    },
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
