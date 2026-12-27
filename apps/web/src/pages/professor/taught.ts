/** What the data says about one professor. */

import type { Course, SchoolData } from "@uoplan/data";
import type {
  CourseCode,
  GradeRow,
  ProfessorRef,
  ProfessorRow,
  Section,
  SurveyRow,
  Term,
  TermId,
} from "@uoplan/data/schema";
import { addCounts, byTerm, studentsIn } from "../../app/marks.ts";

export interface TermGrades {
  term: TermId;
  /** In the order of `LETTERS`. */
  counts: number[];
}

export interface TaughtCourse {
  course: Course;
  /** Grades given by this professor, in the order of `LETTERS`. */
  counts: number[];
  students: number;
  /** The same grades term by term, oldest first. */
  terms: TermGrades[];
}

export interface TeachingTerm {
  term: Term;
  courses: { course: Course; sections: Section[] }[];
}

export interface Taught {
  /** Most students first. */
  courses: TaughtCourse[];
  surveys: SurveyRow[];
  /** This term and the next ones, oldest first. */
  teaching: TeachingTerm[];
  /** The courses in `teaching`. */
  listed: Set<CourseCode>;
}

export async function loadTaught(
  data: SchoolData,
  professor: ProfessorRef,
  codes: readonly CourseCode[],
): Promise<Taught> {
  const found = await Promise.all(
    codes.map(async (code) => {
      const course = await data.anyCourse(code);
      if (!course) return [];
      const { detail } = await data.detail(code);
      const terms = termGrades((detail.grades ?? []).filter((row) => row[1].includes(professor)));
      const counts = addCounts(terms.map((one) => one.counts));
      const surveys = (detail.surveys ?? []).filter((row) => row[1] === professor);
      return [{ course, counts, students: studentsIn(counts), terms, surveys }];
    }),
  );
  const courses = found.flat();
  const today = new Date().toISOString().slice(0, 10);
  const terms = await Promise.all(
    data.index.terms
      .filter((term) => term.ends >= today)
      .map(async (term) => ({
        term,
        courses: await sectionsOf(data, professor, term, courses),
      })),
  );
  const teaching = terms.filter((t) => t.courses.length > 0);
  return {
    courses: courses.toSorted((a, b) => b.students - a.students),
    surveys: courses.flatMap((c) => c.surveys),
    teaching,
    listed: new Set(teaching.flatMap((t) => t.courses.map(({ course }) => course.code))),
  };
}

/** One entry for each term with grades, oldest first. */
export const termGrades = (rows: readonly GradeRow[]): TermGrades[] =>
  byTerm(rows)
    .map(([term, list]) => ({ term, counts: addCounts(list.map((row) => row[2])) }))
    .filter(({ counts }) => studentsIn(counts) > 0);

async function sectionsOf(
  data: SchoolData,
  professor: ProfessorRef,
  { id }: Term,
  taught: readonly TaughtCourse[],
): Promise<TeachingTerm["courses"]> {
  const offered = taught.filter(({ course }) => course.terms.includes(id));
  const found = await Promise.all(
    offered.map(async ({ course }) => {
      const file = await data.sections(id, course.subject);
      const all = file.courses.find((c) => c.code === course.code)?.sections ?? [];
      return { course, sections: all.filter((s) => s.professors?.includes(professor)) };
    }),
  );
  return found.filter((c) => c.sections.length > 0);
}

/** Those who teach the most of the same courses. */
export function colleagues(
  professors: readonly ProfessorRow[],
  professor: ProfessorRef,
  limit = 6,
): ProfessorRow[] {
  const mine = new Set(professors[professor][5]);
  return professors
    .map((row) => ({ row, shared: row[5].filter((code) => mine.has(code)).length }))
    .filter(({ row, shared }) => shared > 0 && row !== professors[professor])
    .toSorted((a, b) => b.shared - a.shared || b.row[4] - a.row[4] || b.row[2] - a.row[2])
    .slice(0, limit)
    .map(({ row }) => row);
}

/** Subjects of the courses, the most common first. */
export function subjectsOf(codes: readonly CourseCode[]): string[] {
  const counts = new Map<string, number>();
  for (const code of codes) {
    const [subject] = code.split(" ");
    counts.set(subject, (counts.get(subject) ?? 0) + 1);
  }
  return [...counts].toSorted((a, b) => b[1] - a[1]).map(([subject]) => subject);
}
