/** Finding courses for the student. */

import type { Course, SchoolData } from "@uoplan/data";
import { CourseSearch, DescriptionSearch } from "@uoplan/data/search";
import type { CourseCode, TermId } from "@uoplan/data/schema";
import type { Preferences } from "@uoplan/planner";
import { school } from "./data.ts";
import type { Language } from "./text.ts";

let search: { data: SchoolData; courses: CourseSearch; text?: Promise<DescriptionSearch> };

function searchOf(data: SchoolData) {
  if (search?.data !== data) search = { data, courses: new CourseSearch(data) };
  return search;
}

export const findCourses = (data: SchoolData, query: string, language: Language): Course[] =>
  searchOf(data).courses.find(
    query,
    undefined,
    Infinity,
    (course) => (taughtIn(course) ?? language) === language,
  );

/** Courses whose description mentions the words. Loads the word list the first time. */
export async function findInDescriptions(data: SchoolData, query: string): Promise<Course[]> {
  const found = searchOf(data);
  found.text ??= data.words().then((words) => new DescriptionSearch(words));
  try {
    const text = await found.text;
    return text.find(query).flatMap((code) => data.course(code) ?? []);
  } catch (error) {
    found.text = undefined;
    throw error;
  }
}

/** The language a course is taught in, where its number says so: 2110 and 2510. */
export function taughtIn({ number }: Pick<Course, "number">): Language | undefined {
  if (!school.has.languageTwins) return undefined;
  return Number(number[1]) >= 5 ? "fr" : "en";
}

export const isOffered = (course: Course, term: TermId | null): boolean =>
  term !== null && course.terms.includes(term);

/** 2110 → 2 */
export const levelOf = ({ number }: Pick<Course, "number">): number => Number(number[0]);

/**
 * Well-known courses for a student without a degree set: of the subjects and
 * level already chosen, or else for a first year.
 */
export function popularCourses(
  data: SchoolData,
  term: TermId | null,
  chosen: readonly CourseCode[],
  { never, language }: Pick<Preferences, "never" | "language">,
  reader: Language,
): Course[] {
  const mine = chosen.flatMap((code) => data.course(code) ?? []);
  const subjects = new Set(mine.map((c) => c.subject));
  const levels = new Set(mine.length > 0 ? mine.map(levelOf) : [1]);
  const wanted = language ?? reader;
  const score = (course: Course) => {
    const sameSubject = subjects.has(course.subject) ? 3 : 1;
    // Without grades there are no student numbers. A large subject has large first courses.
    const size = course.students || (data.subjects.get(course.subject)?.courses.length ?? 1);
    return size * sameSubject;
  };
  const taken = new Set<string>();
  /** Of a subject nothing says which course is the best known, so only its first is there. */
  const isFirst = ({ subject, students }: Course) =>
    students > 0 || (!taken.has(subject) && taken.add(subject));
  return [...data.courses.values()]
    .filter(
      (c) =>
        isOffered(c, term) &&
        levels.has(levelOf(c)) &&
        !chosen.includes(c.code) &&
        !never.includes(c.code) &&
        (taughtIn(c) ?? wanted) === wanted,
    )
    .sort((a, b) => score(b) - score(a))
    .filter(isFirst)
    .slice(0, 6);
}
