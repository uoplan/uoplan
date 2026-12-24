/** Averages by term, and what they show. */

import type { Course, SchoolData } from "@uoplan/data";
import type { Centi, GradeRow, Season, TermId, TrendsFile } from "@uoplan/data/schema";
import { addCounts, averageOf, byTerm, studentsIn, weighted } from "../../app/marks.ts";
import { pastTerm } from "../../app/pastTerm.ts";

/** Summer terms are small, so they are left out unless asked for. */
export type Period = "regular" | Season;

export interface TermAverage {
  term: TermId;
  average: Centi;
  students: number;
}

export interface Ranked<T> {
  of: T;
  average: Centi;
  students: number;
}

const inPeriod = (term: TermId, period: Period): boolean => {
  const { season } = pastTerm(term);
  return period === "regular" ? season !== "summer" : season === period;
};

const during = (averages: readonly TermAverage[], period: Period): TermAverage[] =>
  // An average of a handful of students says little.
  averages.filter(({ term, students }) => students >= 20 && inPeriod(term, period));

export function schoolAverages(trends: TrendsFile, period: Period): TermAverage[] {
  const all = trends.terms.map((term, i) => ({
    term,
    average: averageOf(trends.school[i]),
    students: studentsIn(trends.school[i]),
  }));
  return during(all, period);
}

export function subjectAverages(
  trends: TrendsFile,
  subject: string,
  period: Period,
): TermAverage[] {
  const all = (trends.subjects[subject] ?? []).map(([average, students], i) => ({
    term: trends.terms[i],
    average,
    students,
  }));
  return during(all, period);
}

export interface CourseGrades {
  course: Course;
  rows: GradeRow[];
}

/** Grades of all current courses of a subject. */
export function loadCourseGrades(data: SchoolData, subject: string): Promise<CourseGrades[]> {
  const courses = [...data.courses.values()].filter((c) => c.subject === subject && c.students > 0);
  return Promise.all(
    courses.map(async (course) => ({
      course,
      rows: (await data.detail(course.code)).detail.grades ?? [],
    })),
  );
}

const total = (rows: readonly GradeRow[]) => {
  const counts = addCounts(rows.map((row) => row[2]));
  return { average: averageOf(counts), students: studentsIn(counts) };
};

export function courseAverages(courses: readonly CourseGrades[], period: Period): TermAverage[] {
  const terms = byTerm(courses.flatMap((c) => c.rows));
  return during(
    terms.map(([term, rows]) => ({ term, ...total(rows) })),
    period,
  );
}

export const rankCourses = (courses: readonly CourseGrades[], period: Period): Ranked<Course>[] =>
  courses.map(({ course, rows }) => ({
    of: course,
    ...total(rows.filter(([term]) => inPeriod(term, period))),
  }));

export const rankSubjects = (trends: TrendsFile, period: Period): Ranked<string>[] =>
  Object.entries(trends.subjects).map(([subject, terms]) => {
    const parts = terms.filter((_, i) => inPeriod(trends.terms[i], period));
    const students = parts.reduce((sum, [, n]) => sum + n, 0);
    return { of: subject, average: weighted(parts), students };
  });

/** The ends of a ranking, never with the same entry in both. */
export function extremes<T>(
  ranking: readonly Ranked<T>[],
  leastStudents: number,
  count = 5,
): { highest: Ranked<T>[]; lowest: Ranked<T>[] } {
  const known = ranking
    .filter((r) => r.students >= leastStudents)
    .toSorted((a, b) => b.average - a.average);
  const shown = Math.min(count, Math.floor(known.length / 2));
  return {
    highest: known.slice(0, shown),
    lowest: known.slice(known.length - shown).toReversed(),
  };
}

/** Whether grades rose by a third of a point in 2020 and stayed above 2019 since. */
export function stayedUpSince2020(averages: readonly TermAverage[]): boolean {
  const years = new Map<number, [number, number][]>();
  for (const { term, average, students } of averages) {
    const { year } = pastTerm(term);
    years.set(year, [...(years.get(year) ?? []), [average, students]]);
  }
  const before = weighted(years.get(2019) ?? []);
  const jump = weighted(years.get(2020) ?? []) - before;
  const later = [...years].filter(([year]) => year > 2020).map(([, parts]) => weighted(parts));
  return before > 0 && jump >= 33 && later.every((average) => average > before);
}
