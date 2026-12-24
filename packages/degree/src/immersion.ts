import type { CourseCode } from "@uoplan/data/schema";
import { levelOf, subjectOf } from "./catalogue.ts";
import type { TakenCourse } from "./evaluate.ts";

/** Courses and credits, done and planned together. */
export interface Count {
  courses: number;
  credits: number;
  neededCourses: number;
  neededCredits: number;
  complete: boolean;
}

export interface ImmersionProgress {
  /** Courses in French. */
  total: Count;
  /** Of which not FLS, at these levels. */
  firstYear: Count;
  upperYears: Count;
  counted: CourseCode[];
  /** Accompanying language courses past the number allowed. */
  tooMany: CourseCode[];
  complete: boolean;
}

/** Language courses that go with a course taught in French. */
const COMPANION = /^FLS (?:2581|3581|4581|4781)$/;
const MAX_COMPANIONS = 4;
const MAX_FIRST_COMPANIONS = 2;

/** Taught in French, and not a language course for beginners or the final test (FLS 3500). */
function countsForImmersion(code: CourseCode): boolean {
  // The hundreds are 5 to 8 for French; a fifth digit of 0 or 9 does not count.
  const number = /^\S+ (\d[5-8]\d\d)(?![09])/.exec(code)?.[1];
  if (!number || code === "FLS 3500") return false;
  return subjectOf(code) !== "FLS" || Number(number) >= 2513;
}

/** The French immersion designation. Indicative: the immersion office decides. */
export function immersionProgress(taken: TakenCourse[], isNursing = false): ImmersionProgress {
  const courses = taken
    .filter((course) => countsForImmersion(course.code))
    .toSorted((a, b) => a.status.localeCompare(b.status) || (a.code < b.code ? -1 : 1));
  const others = [
    ...new Map(courses.filter((c) => !COMPANION.test(c.code)).map((c) => [c.code, c])).values(),
  ];
  const companions = courses.filter((c) => COMPANION.test(c.code));
  const isFirst = (c: TakenCourse) => c.code === "FLS 2581";
  const first = companions.filter(isFirst).slice(0, MAX_FIRST_COMPANIONS);
  const rest = companions.filter((c) => !isFirst(c)).slice(0, MAX_COMPANIONS - first.length);
  const kept = new Set([...first, ...rest]);
  const counted = [...others, ...kept];

  const atLevels = (...levels: number[]) =>
    others.filter((c) => subjectOf(c.code) !== "FLS" && levels.includes(levelOf(c.code)));
  const total = count(counted, isNursing ? 12 : 14);
  const firstYear = count(atLevels(1000), 2);
  const upperYears = count(atLevels(3000, 4000), 2);
  return {
    total,
    firstYear,
    upperYears,
    counted: counted.map((c) => c.code),
    tooMany: companions.filter((c) => !kept.has(c)).map((c) => c.code),
    complete: total.complete && firstYear.complete && upperYears.complete,
  };
}

function count(courses: TakenCourse[], neededCourses: number): Count {
  const credits = courses.reduce((all, course) => all + course.credits, 0);
  const neededCredits = neededCourses * 3;
  return {
    courses: courses.length,
    credits,
    neededCourses,
    neededCredits,
    complete: courses.length >= neededCourses && credits >= neededCredits,
  };
}
