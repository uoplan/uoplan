/** Turns one school's scraped data into the files the site loads. */

import type {
  CourseRow,
  GradeRow,
  IndexFile,
  People,
  Person,
  ProfessorRow,
  ProgramFile,
  ProgramsFile,
  Requires,
  RequiresFile,
  RetiredFile,
  SchoolId,
  SectionsFile,
  SubjectFile,
  SurveyRow,
  Term,
  TrendsFile,
} from "@uoplan/data/schema";
import { slugify } from "@uoplan/data/words";
import { professorFinder } from "../professors/registry.ts";
import { guessTeachers, pastTeachers } from "./predict.ts";
import {
  allCourses,
  creditsInPrograms,
  programKind,
  programLevel,
  programRule,
  requires,
} from "./catalogue.ts";
import { courseCode, splitCode, trimRow } from "./codes.ts";
import { daysOff, packDates, season } from "./dates.ts";
import { Average, gradeRow, surveyRow, surveyScore } from "./marks.ts";
import { isOnline, packSections, scheduleWeeks } from "./sections.ts";
import type { SectionPeople } from "./sections.ts";
import { instructorsOf } from "./source.ts";
import type { Source } from "./source.ts";
import { packSearch } from "./words.ts";

export interface Save {
  /** Stores a file and returns the name to load it by. */
  file: (name: string, content: unknown) => string;
  /** Stores `<name>/<key>.json` for each key and returns the folder's name. */
  folder: (name: string, files: ReadonlyMap<string, unknown>) => string;
}

const UNKNOWN = /^(staff|tba|tbd|to be announced)?$/i;

/** Writes every file of a school and returns its index. */
export function pack(school: SchoolId, source: Source, today: string, save: Save): IndexFile {
  const courses = allCourses(source.catalogues);
  const stated = creditsInPrograms(source.catalogues);
  const find = professorFinder(source.professors);
  const nameOf = (raw: string | undefined, id?: number | null): number =>
    raw && !UNKNOWN.test(raw.trim()) ? (find(raw, id ?? undefined) ?? -1) : -1;

  // Grades and surveys, by course.
  const surveys = new Map<string, SurveyRow[]>();
  /** Who the surveys say taught a section. */
  const surveyed = new Map<string, Set<number>>();
  const sectionKey = (term: string | number, code: string, section: string) =>
    [term, courseCode(code), section.trim().toUpperCase()].join("|");
  for (const { term, courses: list } of source.surveys) {
    for (const { code, sections } of list) {
      const rows = new Map<string, SurveyRow>();
      for (const s of sections) {
        const professor = nameOf(s.professor);
        const key = sectionKey(term, code, s.section);
        if (professor >= 0) {
          surveyed.set(key, (surveyed.get(key) ?? new Set()).add(professor));
        }
        const row = surveyRow(term, professor, s);
        // A report about several sections of a course is listed with each of them.
        if (row) rows.set(JSON.stringify(s.questions) + professor, row);
      }
      push(surveys, courseCode(code), [...rows.values()]);
    }
  }
  const grades = new Map<string, GradeRow[]>();
  for (const { code, sections } of source.grades) {
    // A section with several professors is listed once for each.
    const bySection = Map.groupBy(sections, (s) => sectionKey(s.termId, code, s.section));
    const rows = [...bySection].map(([key, same]) => {
      const named = same.map((s) => nameOf(s.name, s.legacyId)).filter((ref) => ref >= 0);
      const professors = [...(surveyed.get(key) ?? new Set(named))];
      return gradeRow(String(same[0].termId), professors, same[0].distribution ?? {});
    });
    push(
      grades,
      courseCode(code),
      rows.filter((row) => row !== null),
    );
  }
  /** What a file that mentions these professors needs to show them. */
  const about = (refs: Iterable<number>): People =>
    Object.fromEntries(
      [...new Set(refs)]
        .filter((ref) => ref >= 0)
        .sort((a, b) => a - b)
        .map((ref) => {
          const { name, rating = 0, slug } = source.professors[ref];
          const person: Person = [name, Math.round(rating * 10)];
          if (slug !== slugify(name)) person.push(slug);
          return [ref, trimRow(person)];
        }),
    );
  const average = (rows: readonly GradeRow[] = []) =>
    rows.reduce((sum, r) => sum.add(r[2]), new Average());

  // Sections, by term and subject.
  const past = pastTeachers(source.grades, source.schedules);
  const open = new Set(source.terms.map((t) => t.termId));
  const teaches = new Map<number, Set<string>>();
  const taught = (professor: number, code: string) => {
    if (professor >= 0) teaches.set(professor, (teaches.get(professor) ?? new Set()).add(code));
  };
  const offered = new Map<string, number>();
  const online = new Map<string, number>();
  const terms: Term[] = [];
  for (const schedule of source.schedules.filter((s) => open.has(String(s.termId)))) {
    const id = String(schedule.termId);
    const dated = source.dates.en?.terms.find((t) => t.termId === id);
    const regular = dated?.courseInterval;
    const weeks = scheduleWeeks(schedule, regular && [regular.startDate, regular.endDate]);
    const guesses = guessTeachers(schedule, past);
    const off = daysOff(id, source.dates);
    const people: SectionPeople = {
      professors: (code, s) => {
        const refs = instructorsOf(s)
          .map((name) => nameOf(name))
          .filter((ref) => ref >= 0);
        for (const ref of refs) taught(ref, code);
        return [...new Set(refs)];
      },
      likely: (s) =>
        (guesses.get(s) ?? []).map((g) => nameOf(g.name, g.legacyId)).filter((ref) => ref >= 0),
      rating: (refs) => {
        const ratings = refs.map((ref) => source.professors[ref].rating ?? 0);
        const best = Math.max(0, ...ratings);
        return best > 0 ? Math.round(best * 10) : undefined;
      },
      grade: (code, refs) => {
        const rows = grades.get(code) ?? [];
        const own = average(rows.filter((r) => r[1].some((ref) => refs.includes(ref))));
        return (own.students > 0 ? own : average(rows)).value || undefined;
      },
    };
    const bySubject = packSections(schedule, weeks, people, off.breaks);
    const files = new Map<string, SectionsFile>();
    for (const [subject, list] of bySubject) {
      const sections = list.flatMap((c) => c.sections);
      const refs = sections.flatMap((s) => [...(s.professors ?? []), ...(s.likely ?? [])]);
      files.set(subject, { people: about(refs), courses: list });
      for (const { code, sections } of list) {
        offered.set(code, (offered.get(code) ?? 0) | (1 << terms.length));
        if (isOnline(sections)) online.set(code, (online.get(code) ?? 0) | (1 << terms.length));
      }
    }
    const name = source.terms.find((t) => t.termId === id)!.name;
    terms.push({
      id,
      season: season(name.toLowerCase().match(/fall|winter|summer|spring/)?.[0] ?? "winter"),
      year: Number(/\d{4}/.exec(name)![0]),
      ...weeks,
      ...off,
      folder: save.folder(`sections/${id}`, files),
    });
  }

  // Courses that only appear in the timetable still need a page.
  for (const { schedules } of source.schedules) {
    for (const c of schedules) {
      const code = courseCode(c.courseCode);
      if (offered.has(code) && !courses.has(code)) {
        courses.set(code, { code, title: c.title || code, aliases: [], gone: false });
      }
    }
  }

  // Subjects.
  const faculties = source.disciplines.faculties.map((f) => ({
    slug: f.id,
    name: f.name,
    nameFr: f.nameFr ?? f.name,
  }));
  const named = new Map(source.disciplines.disciplines.map((d) => [d.code, d]));
  const numbers = new Map<string, string[]>();
  for (const code of [...courses.keys()].sort()) {
    const [subject, number] = splitCode(code);
    push(numbers, subject, [number]);
  }
  const details = new Map<string, SubjectFile>();
  const retired: RetiredFile = {};
  const subjects = [...numbers].map(([code, list]) => {
    const rows: CourseRow[] = [];
    for (const number of list) {
      const full = `${code} ${number}`;
      const course = courses.get(full)!;
      const courseGrades = grades.get(full) ?? [];
      const courseSurveys = surveys.get(full) ?? [];
      const refs = [...courseGrades, ...courseSurveys].flatMap((row) => row[1]);
      for (const ref of refs) taught(ref, full);

      const file = `${code}-${number[0]}`;
      const level = details.get(file) ?? { people: {}, courses: {} };
      details.set(file, level);
      Object.assign(level.people, about(refs));
      level.courses[number] = {
        ...(course.description ? { description: course.description } : {}),
        ...(course.prereqText ? { requires: course.prereqText } : {}),
        ...(course.precludes ? { precludes: course.precludes } : {}),
        ...(course.component ? { parts: course.component } : {}),
        ...(courseGrades.length > 0 ? { grades: courseGrades } : {}),
        ...(courseSurveys.length > 0 ? { surveys: courseSurveys } : {}),
      };

      const { value, students } = average(courseGrades);
      const row: CourseRow = [
        number,
        course.title,
        course.credits ?? stated.get(full) ?? 0,
        offered.get(full) ?? 0,
        value,
        students,
        surveyScore(courseSurveys),
      ];
      const isOnlineIn = online.get(full) ?? 0;
      if (course.aliases.length > 0 || isOnlineIn > 0) row.push(course.aliases, isOnlineIn);
      (course.gone && !offered.has(full) ? (retired[code] ??= []) : rows).push(trimRow(row));
    }
    const subject = named.get(code);
    const faculty = faculties.findIndex((f) => f.slug === subject?.faculty);
    return {
      code,
      name: subject?.name ?? code,
      nameFr: subject?.nameFr ?? subject?.name ?? code,
      faculty: faculty < 0 ? null : faculty,
      courses: rows,
    };
  });

  const allRequires: RequiresFile = {};
  for (const [code, course] of courses) {
    const rule: Requires | null = course.prerequisites ? requires(course.prerequisites) : null;
    // A few entries list only the course itself as its prerequisite.
    if (rule && !(rule.type === "course" && rule.code === code)) allRequires[code] = rule;
  }

  const programYears = source.catalogues
    .filter((c) => c.programs.length > 0)
    .map(({ year, programs }) => {
      const summaries: ProgramsFile = programs.map((p) => ({
        slug: p.slug,
        title: p.title,
        level: programLevel(p.slug, p.title),
        kind: programKind(p.title),
        file: save.file(
          `rules/${fileName(p.slug)}`,
          p.requirements.map(programRule) satisfies ProgramFile,
        ),
      }));
      return { year, file: save.file(`programs/${year}`, summaries) };
    })
    .reverse();

  const byProfessor = new Map<number, Average>();
  for (const [, refs, counts] of [...grades.values()].flat()) {
    for (const ref of refs)
      byProfessor.set(ref, (byProfessor.get(ref) ?? new Average()).add(counts));
  }
  const professors = source.professors.map((p, ref): ProfessorRow => {
    const { value, students } = byProfessor.get(ref) ?? new Average();
    const row: ProfessorRow = [
      p.name,
      Math.round((p.rating ?? 0) * 10),
      p.numRatings ?? 0,
      value,
      students,
      [...(teaches.get(ref) ?? [])].sort(),
      p.aliases,
      p.legacyIds,
    ];
    if (p.slug !== slugify(p.name)) row.push(p.slug);
    return row;
  });

  const { en, fr } = source.dates;
  return {
    school,
    updated: today,
    faculties,
    subjects,
    terms,
    programYears,
    files: {
      subjects: save.folder("subjects", details),
      retired: save.file("retired", retired),
      professors: save.file("professors", { professors }),
      requires: save.file("requires", allRequires),
      search: save.file(
        "search",
        packSearch([...courses.values()].map((c) => ({ code: c.code, text: c.description ?? "" }))),
      ),
      ...(grades.size > 0 ? { trends: save.file("trends", trends(grades, surveys)) } : {}),
      ...(en
        ? {
            dates: {
              en: save.file("dates.en", packDates(en)),
              ...(fr ? { fr: save.file("dates.fr", packDates(fr)) } : {}),
            },
          }
        : {}),
    },
  };
}

function trends(grades: Map<string, GradeRow[]>, surveys: Map<string, SurveyRow[]>): TrendsFile {
  const terms = [...new Set([...grades.values()].flat().map((r) => r[0]))].sort();
  const at = new Map(terms.map((t, i) => [t, i]));
  const school = terms.map((): number[] => []);
  const subjects = new Map<string, Average[]>();
  for (const [code, rows] of grades) {
    const [subject] = splitCode(code);
    const averages = subjects.get(subject) ?? terms.map(() => new Average());
    subjects.set(subject, averages);
    for (const [term, , counts] of rows) {
      const i = at.get(term)!;
      averages[i].add(counts);
      for (const [letter, n] of counts.entries()) school[i][letter] = (school[i][letter] ?? 0) + n;
    }
  }
  const answers = new Map<string, SurveyRow[]>();
  for (const [code, rows] of surveys) push(answers, splitCode(code)[0], rows);
  return {
    terms,
    school: school.map((counts) => Array.from(counts, (n) => n ?? 0)),
    subjects: Object.fromEntries(
      [...subjects].sort(byName).map(([s, list]) => [s, list.map((a) => [a.value, a.students])]),
    ),
    surveys: Object.fromEntries(
      [...answers]
        .sort(byName)
        .map(([s, rows]) => [s, terms.map((t) => surveyScore(rows.filter((r) => r[0] === t)))]),
    ),
  };
}

const byName = ([a]: [string, unknown], [b]: [string, unknown]) => (a < b ? -1 : 1);

const fileName = (slug: string) =>
  slug
    .replace(/^.*[/#]/, "")
    .replaceAll(/[^\w-]+/g, "-")
    .slice(0, 60)
    .toLowerCase();

function push<K, V>(map: Map<K, V[]>, key: K, values: V[]): void {
  const list = map.get(key);
  if (list) list.push(...values);
  else map.set(key, [...values]);
}
