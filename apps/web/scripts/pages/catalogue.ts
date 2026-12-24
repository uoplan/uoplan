/** The pages of courses, professors, subjects, faculties and programs. */

import type {
  CourseRow,
  ProfessorRow,
  ProfessorsFile,
  ProgramFile,
  ProgramRule,
  ProgramsFile,
  ProgramSummary,
  RetiredFile,
  SubjectFile,
} from "@uoplan/data/schema";
import { letter, number, rating } from "../../src/app/format.ts";
import { professorSlug } from "../../src/app/professors.ts";
import type { SchoolFiles } from "./data.ts";
import { heading, link, list, paragraph, shorten } from "./html.ts";
import type { Page } from "./html.ts";

/** A page that is only written when there is room, those with a high weight first. */
export interface Candidate {
  path: string;
  weight: number;
  make: () => Page;
}

const courseLink = (base: string, code: string, name = code): string =>
  link(`${base}/explore/course/${code.replace(" ", "").toLowerCase()}`, name);

const averageOf = (average: number, students: number): string =>
  students > 0
    ? `The average grade is ${letter(average)}, from ${number("en", students)} students.`
    : "";

export function courses(files: SchoolFiles): Candidate[] {
  const { index, read } = files;
  const retired = read<RetiredFile>(index.files.retired);
  const current = index.subjects.flatMap((s) => s.courses.map((row) => ({ subject: s.code, row })));
  const old = Object.entries(retired).flatMap(([subject, rows]) =>
    rows.map((row) => ({ subject, row })),
  );
  return [...current, ...old].map(({ subject, row }) => ({
    path: `${files.school.base}/explore/course/${subject}${row[0]}`.toLowerCase(),
    // Courses with classes now, then those with the most grades.
    weight: (row[3] ? 200 : 0) + (row[5] ?? 0),
    make: () => coursePage(files, subject, row),
  }));
}

function coursePage(files: SchoolFiles, subject: string, row: CourseRow): Page {
  const { school, index, path, read } = files;
  const [digits, title, credits, , average = 0, students = 0] = row;
  const code = `${subject} ${digits}`;
  const known = index.subjects.find((s) => s.code === subject);
  const file = `${index.files.subjects}/${subject}-${digits[0]}.json`;
  const { description = "", requires } = known
    ? (read<SubjectFile>(file).courses[digits] ?? {})
    : {};
  const about = [
    `${credits} credits at ${school.shortName}.`,
    averageOf(average, students),
    requires && `Prerequisites: ${requires}`,
  ];
  const subjectPath = `${school.base}/explore/discipline/${subject.toLowerCase()}`;
  return {
    path: `${school.base}/explore/course/${subject}${digits}`.toLowerCase(),
    title: `${code} ${title}`,
    description: shorten(
      description || `${code} ${title} at ${school.name}: class times, professors and more.`,
    ),
    body:
      heading(`${code} ${title}`) +
      paragraph(description) +
      paragraph(about.filter(Boolean).join(" ")) +
      (known ? list([link(subjectPath, known.name)]) : ""),
    trail: [
      ["Courses", `${school.base}/explore`],
      ...(known ? [[known.name, subjectPath] as [string, string]] : []),
    ],
    component: "CoursePage",
    data: known ? [path(file)] : [],
  };
}

export function professors(files: SchoolFiles): Candidate[] {
  const { professors: rows } = files.read<ProfessorsFile>(files.index.files.professors);
  return rows.map((row) => ({
    path: `${files.school.base}/explore/professor/${professorSlug(row)}`,
    // A rating is worth many grades: fewer students write one.
    weight: row[2] * 20 + row[4],
    make: () => professorPage(files, row),
  }));
}

function professorPage({ school, index, path }: SchoolFiles, row: ProfessorRow): Page {
  const [name, rated, ratings, average, students, taught] = row;
  const about = [
    `${name} teaches at ${school.name}.`,
    ratings > 0 && `Rated ${rating("en", rated)} out of 5 by ${ratings} students.`,
    averageOf(average, students),
  ];
  const text = about.filter(Boolean).join(" ");
  return {
    path: `${school.base}/explore/professor/${professorSlug(row)}`,
    title: `${name}, professor at ${school.shortName}`,
    description: shorten(text),
    body:
      heading(name) + paragraph(text) + list(taught.map((code) => courseLink(school.base, code))),
    trail: [["Courses", `${school.base}/explore`]],
    component: "Professor",
    data: [path(index.files.professors)],
  };
}

export function subjects({ school, index }: SchoolFiles): Page[] {
  return index.subjects.map(({ code, name, courses: rows }) => ({
    path: `${school.base}/explore/discipline/${code.toLowerCase()}`,
    title: `${name} (${code}) courses at ${school.shortName}`,
    description: `All ${rows.length} ${name} (${code}) courses at ${school.name}.`,
    body:
      heading(`${name} (${code})`) +
      list(
        rows.map(([n, title]) => courseLink(school.base, `${code} ${n}`, `${code} ${n} ${title}`)),
      ),
    trail: [["Courses", `${school.base}/explore`]],
    component: "Subject",
  }));
}

export function faculties({ school, index }: SchoolFiles): Page[] {
  return index.faculties.map(({ slug, name }, at) => ({
    path: `${school.base}/explore/faculty/${slug}`,
    title: `${name} at ${school.shortName}`,
    description: `Subjects, courses and programs of the ${name} at ${school.name}.`,
    body:
      heading(name) +
      list(
        index.subjects
          .filter((s) => s.faculty === at)
          .map((s) =>
            link(
              `${school.base}/explore/discipline/${s.code.toLowerCase()}`,
              `${s.name} (${s.code})`,
            ),
          ),
      ),
    trail: [["Courses", `${school.base}/explore`]],
    component: "Faculty",
  }));
}

const programPath = (base: string, slug: string): string =>
  `${base}/explore/program/${slug.split("/").map(encodeURIComponent).join("/")}`;

const codesIn = (rules: ProgramRule[]): string[] =>
  rules.flatMap((rule) => [...(rule.code ? [rule.code] : []), ...codesIn(rule.options ?? [])]);

/** The programs of the newest year get a page; `older` are only addresses. */
export function programs(files: SchoolFiles): { pages: Page[]; older: string[] } {
  const { school, index, read } = files;
  const [newest, ...others] = index.programYears.map((year) => read<ProgramsFile>(year.file));
  const pages = newest.map((program) => programPage(files, program));
  const known = new Set(pages.map((page) => page.path));
  const all = others.flat().map(({ slug }) => programPath(school.base, slug));
  return { pages, older: [...new Set(all)].filter((path) => !known.has(path)) };
}

function programPage(files: SchoolFiles, { slug, title, file }: ProgramSummary): Page {
  const { school, index, path, read } = files;
  const codes = new Set(codesIn(read<ProgramFile>(file)));
  return {
    path: programPath(school.base, slug),
    title: `${title} at ${school.shortName}`,
    description: shorten(`Requirements and courses of ${title} at ${school.name}.`),
    body: heading(title) + list([...codes].map((code) => courseLink(school.base, code))),
    trail: [["Courses", `${school.base}/explore`]],
    component: "Program",
    data: [path(index.programYears[0].file)],
  };
}
