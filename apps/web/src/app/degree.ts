/**
 * What the degree still needs. This is a separate download, only for students
 * who set a degree: import it with `import()` from anything the timetable uses.
 */

import type { Course, SchoolData } from "@uoplan/data";
import type { CourseCode, ProgramSummary } from "@uoplan/data/schema";
import {
  catalogueOf,
  evaluateDegree,
  languageTwin,
  matches,
  openNeeds,
  prerequisiteStatus,
  statedCredits,
  studentRecord,
  suggestCourses,
} from "@uoplan/degree";
import type { PrerequisiteStatus, Program, Progress, TakenCourse } from "@uoplan/degree";
import type { Degree, Saved } from "@uoplan/planner";
import { levelOf, taughtIn } from "./courses.ts";
import { studiedCourses } from "./studied.ts";
import type { StudiedCourse } from "./studied.ts";
import { compareTerms, keyOf, schoolYear } from "./termKeys.ts";
import type { Slot, TermKey } from "./termKeys.ts";
import type { Language } from "./text.ts";

type Plans = Pick<Saved, "plans" | "terms" | "degree">;

export interface DegreeProgress {
  summaries: ProgramSummary[];
  progress: Progress;
  courses: StudiedCourse[];
  taken: TakenCourse[];
  /** False when the catalogue's rules clearly do not add up to the degree. */
  hasTotal: boolean;
}

/** The course as it is taught in a language, for catalogues that name only the English one. */
export function codeIn(data: SchoolData, code: CourseCode, language: Language): CourseCode {
  const course = data.course(code);
  if (!course || (taughtIn(course) ?? language) === language) return code;
  const twin = data.course(languageTwin(course.code) ?? "");
  return twin?.credits === course.credits ? twin.code : code;
}

/** The programs of a catalogue year. Those the year does not have are left out. */
export async function loadPrograms(data: SchoolData, year: number, slugs: readonly string[]) {
  const all = await data.programs(year);
  const summaries = slugs.flatMap((slug) => all.find((p) => p.slug === slug) ?? []);
  const programs = await Promise.all(
    summaries.map(async ({ slug, title, file }): Promise<Program> => {
      return { id: slug, title, rules: await data.rules(file) };
    }),
  );
  return { summaries, programs };
}

const takenOf = (data: SchoolData, courses: readonly StudiedCourse[]): TakenCourse[] =>
  courses.map(({ code, credits, from }) => ({
    code,
    credits: credits ?? data.course(code)?.credits ?? catalogueOf(data).usualCredits,
    status: from === "passed" ? "done" : "planned",
  }));

export async function degreeProgress(
  data: SchoolData,
  plans: Plans & { degree: Degree },
): Promise<DegreeProgress> {
  const { degree } = plans;
  const { summaries, programs } = await loadPrograms(data, degree.year, degree.programs);
  const courses = studiedCourses(plans);
  const taken = takenOf(data, courses);
  const catalogue = catalogueOf(data);
  const progress = evaluateDegree({ programs, taken, catalogue, assigned: degree.assigned });
  const needed =
    summaries.length === 1
      ? [progress.total]
      : progress.requirements.map((requirement) => requirement.credits);
  const hasTotal = summaries.every((summary, i) =>
    addsUp(summary, needed[i], catalogue.usualCredits),
  );
  return { summaries, progress, courses, taken, hasTotal };
}

/** The most courses a program of each sort can ask for. */
const MOST_COURSES = { degree: 55, other: 55, minor: 12, graduate: 30 };

/** Some catalogue pages list the rules of several versions of a program one after the other. */
export function addsUp(
  { title, level, kind }: ProgramSummary,
  credits: number,
  usualCredits: number,
): boolean {
  if (credits === 0) return false;
  const stated = statedCredits(title);
  if (stated > 0) return credits <= stated * 1.1;
  return credits <= MOST_COURSES[level === "graduate" ? level : kind] * usualCredits;
}

const before = (courses: readonly StudiedCourse[], term: TermKey) =>
  courses.filter((c) => c.from === "passed" || (c.term && compareTerms(c.term, term) < 0));

const recordAt = (data: SchoolData, courses: readonly StudiedCourse[], term: TermKey) =>
  studentRecord(
    takenOf(data, before(courses, term)),
    catalogueOf(data),
    courses.filter((c) => c.term === term).map((c) => c.code),
  );

/**
 * Whether the site knows what the student took before. Without the courses they
 * passed, nearly every prerequisite would look like it is missing.
 */
export const knowsPast = ({ passed, year }: Degree, today = new Date()): boolean =>
  passed.length > 0 || year >= schoolYear(today);

/** The courses planned from a term on whose prerequisites will not be met, and what they ask for. */
export async function missingPrerequisites(
  data: SchoolData,
  courses: readonly StudiedCourse[],
  from: TermKey,
): Promise<Map<CourseCode, PrerequisiteStatus>> {
  const requires = await data.requires();
  const missing = new Map<CourseCode, PrerequisiteStatus>();
  for (const course of courses) {
    const { code, term } = course;
    const rule = requires[data.course(code)?.code ?? code];
    if (course.from === "passed" || !term || compareTerms(term, from) < 0 || !rule) continue;
    const status = prerequisiteStatus(rule, recordAt(data, courses, term));
    if (status.met === "no") missing.set(code, status);
  }
  return missing;
}

const COURSES_A_YEAR = 10;

/** 1 for a student in their first year, by their courses or by when they started. */
const yearOfStudy = ({ year }: Degree, term: Slot, courses: number): number =>
  Math.max(
    Math.floor(courses / COURSES_A_YEAR) + 1,
    (term.season === "fall" ? term.year : term.year - 1) - year + 1,
  );

type Wishes = Pick<Saved, "term" | "preferences"> & Plans & { degree: Degree };

/** Courses the degree still needs, given in the term being planned. */
export async function neededCourses(
  data: SchoolData,
  state: Wishes,
  reader: Language,
): Promise<Course[]> {
  const term = data.term(state.term ?? "");
  if (!term) return [];
  const [{ progress, courses }, requires] = await Promise.all([
    degreeProgress(data, state),
    data.requires(),
  ]);
  const { never, language } = state.preferences;
  const known = before(courses, keyOf(term));
  const year = yearOfStudy(state.degree, term, known.length);
  const { programs } = state.degree;
  const isGraduate = (await data.programs(state.degree.year)).some(
    ({ slug, level }) => level === "graduate" && programs.includes(slug),
  );
  const chosen = new Set([...never, ...courses.map((c) => c.code)]);
  const offered = [...data.courses.values()].filter(
    (c) =>
      c.terms.includes(term.id) &&
      !chosen.has(c.code) &&
      // Few first-years may take an honours project. Graduate courses are for graduate programs.
      (isGraduate ? levelOf(c) >= 5 : levelOf(c) <= Math.min(4, year + 1)) &&
      (!language || (taughtIn(c) ?? language) === language),
  );
  const found = suggestCourses({
    progress,
    record: recordAt(data, courses, keyOf(term)),
    requires,
    offered: offered.map((c) => c.code),
    french: (language ?? reader) === "fr",
    limit: 60,
  })
    .flatMap(({ code, prerequisites }) => {
      const course = data.course(code);
      // "Second-year standing" is one of the things that only the student can tell.
      const isTooEarly = course && !isGraduate && levelOf(course) > year;
      return course && !(isTooEarly && prerequisites === "unknown") ? [{ course, isTooEarly }] : [];
    })
    .toSorted((a, b) => Number(a.isTooEarly) - Number(b.isTooEarly))
    .slice(0, 24)
    .map(({ course }) => course);
  // A course given only in the other language is still better than none.
  const isReaders = (c: Course) => (taughtIn(c) ?? reader) === reader;
  return [...found.filter(isReaders), ...found.filter((c) => !isReaders(c))];
}

/** Tells which courses would count as an elective still needed. Null when none is. */
export async function electiveTest(
  data: SchoolData,
  state: Wishes,
): Promise<((course: Course) => boolean) | null> {
  const [{ progress, courses }, requires] = await Promise.all([
    degreeProgress(data, state),
    data.requires(),
  ]);
  const catalogue = catalogueOf(data);
  const filters = openNeeds(progress)
    .filter((need) => need.courses.length === 0)
    .flatMap((need) => need.filters.filter((filter) => !filter.approval));
  // Free electives first; those of a subject are among the suggested courses.
  const free = filters.filter((filter) => !filter.subjects);
  const open = free.length > 0 ? free : filters;
  if (open.length === 0) return null;
  const term = data.term(state.term ?? "");
  const record = term
    ? recordAt(data, courses, keyOf(term))
    : studentRecord(takenOf(data, courses), catalogue);
  const codes = new Set(courses.map((c) => c.code));
  return ({ code }) => {
    const rule = requires[code];
    return (
      !codes.has(code) &&
      open.some((filter) => matches(filter, code, catalogue)) &&
      (!rule || prerequisiteStatus(rule, record).met !== "no")
    );
  };
}
