/** Narrowing down the course list. */

import type { Course } from "@uoplan/data";
import type { TermId } from "@uoplan/data/schema";
import { create } from "zustand";
import { isOffered, levelOf, taughtIn } from "../../app/courses.ts";
import type { Language } from "../../app/text.ts";

/** The subject is not here: it is in the address, so that other pages can link to it. */
export interface Filters {
  /** On the site also from the address. 1 for the 1000s; {@link GRADUATE} stands for everything above too. */
  levels?: readonly number[];
  language?: Language;
  term?: TermId;
  /** Can be taken without coming to campus, in the term if one is chosen. */
  online?: boolean;
  credits?: number;
  /** Counts toward what the degree still needs. */
  needed?: boolean;
  /** An average of A- or more. */
  highGrades?: boolean;
  /** Fits around the classes already chosen. */
  fits?: boolean;
  sort?: "grades" | "rating";
}

export const GRADUATE = 5;
const HIGH = 800;
/** An average of fewer students says little, so it does not lead the list. Only some answer a survey. */
const ENOUGH_STUDENTS = { grades: 30, rating: 100 };

/** "3,4" → [3, 4] */
export function levelsIn(address: string | undefined): number[] | undefined {
  const levels = (address?.split(",") ?? []).map(Number).filter((n) => n >= 1 && n <= GRADUATE);
  return levels.length > 0 ? levels : undefined;
}

/** [4, 3, 6] → "3,4,5" */
export const levelAddress = (levels: Iterable<number>): string | undefined =>
  [...new Set([...levels].map((n) => Math.min(GRADUATE, n)))].sort((a, b) => a - b).join() ||
  undefined;

/** Kept outside the page, so that they are still set after a look at a course. */
export const useFilters = create<Filters>(() => ({}));

export const setFilters = (changes: Partial<Filters>): void => useFilters.setState(changes);
export const clearFilters = (): void => useFilters.setState({}, true);

export const isFiltering = (filters: Filters): boolean =>
  Object.values(filters).some((value) => value !== undefined && value !== false);

/** Those that only the panel shows. */
export const countInPanel = ({ language, term, online, credits, sort }: Filters): number =>
  [language, term, online, credits, sort].filter((value) => value !== undefined).length;

export function passes(course: Course, filters: Filters): boolean {
  const { levels, language, term, online, credits, highGrades } = filters;
  return (
    (levels === undefined || levels.includes(Math.min(GRADUATE, levelOf(course)))) &&
    (language === undefined || taughtIn(course) === language) &&
    (term === undefined || isOffered(course, term)) &&
    (!online || (term ? course.online.includes(term) : course.online.length > 0)) &&
    (credits === undefined || course.credits === credits) &&
    (!highGrades || course.average >= HIGH)
  );
}

/** Best first. Without a `sort` the list stays in its own order. */
export function sorted(courses: Course[], sort: Filters["sort"]): Course[] {
  if (!sort) return courses;
  const score = (course: Course) => {
    const value = sort === "rating" ? course.survey : course.average;
    return value - (course.students < ENOUGH_STUDENTS[sort] ? 10_000 : 0);
  };
  return courses.toSorted((a, b) => score(b) - score(a));
}

/** Most taken first; without grades nobody knows, and the order is by code. */
export const byStudents = (courses: Course[]): Course[] =>
  courses.toSorted((a, b) => b.students - a.students || (a.code < b.code ? -1 : 1));

/** The most usual numbers of credits, smallest first. */
export function usualCredits(courses: Iterable<Course>, count: number): number[] {
  const times = new Map<number, number>();
  for (const { credits } of courses) {
    if (credits > 0) times.set(credits, (times.get(credits) ?? 0) + 1);
  }
  return [...times]
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([credits]) => credits)
    .sort((a, b) => a - b);
}
