/** The scraped JSON of one school, as it lies in `apps/scraper/data/<school>`. */

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { SchoolId } from "@uoplan/data/school";
import { buildProfessorRegistry } from "../professors/registry.ts";
import type { NamedInput, ProfessorRegistryEntry } from "../professors/registry.ts";
import { courseCode, splitCode } from "./codes.ts";
import { SCRAPERS } from "../schools/index.ts";
import { dataPath } from "../shared/paths.ts";

export interface SourcePrerequisite {
  type: "course" | "and_group" | "or_group" | "non_course";
  code?: string;
  sameTerm?: boolean;
  text?: string;
  credits?: number;
  kind?: string;
  levels?: number[];
  disciplines?: string[];
  disciplineLevels?: { discipline: string; levels?: number[] }[];
  programs?: string[];
  children?: SourcePrerequisite[];
}

export interface SourceCourse {
  code: string;
  title: string;
  credits?: number;
  description?: string;
  component?: string;
  prereqText?: string;
  precludes?: string;
  prerequisites?: SourcePrerequisite;
  aliases?: string[];
}

export interface SourceRule {
  type: string;
  title?: string;
  code?: string;
  credits?: number;
  levels?: number[];
  disciplineLevels?: { discipline: string; levels?: number[] }[];
  excluded_disciplines?: string[];
  faculty?: string;
  indented?: boolean;
  options?: SourceRule[];
}

export interface SourceProgram {
  title: string;
  slug: string;
  requirements: SourceRule[];
}

export interface SourceCatalogue {
  year: number;
  courses: SourceCourse[];
  programs: SourceProgram[];
}

export interface SourceTime {
  day: string;
  startMinutes: number;
  endMinutes: number;
  virtual?: boolean;
  instructor?: string | null;
  meetingDates?: string[] | null;
}

export interface SourceSection {
  sectionCode: string;
  section: string;
  component: string;
  session?: string | null;
  status?: string | null;
  times: SourceTime[];
  online?: boolean;
  instructors?: string[];
  topic?: string;
  crn?: string;
  /** Sections of the same course to register in together: groups of alternatives. */
  links?: string[][];
  note?: string;
  /** Of a section without class times. */
  dates?: [string, string];
}

export interface SourceSchedule {
  termId: string;
  schedules: {
    courseCode: string;
    title?: string;
    components: Record<string, SourceSection[]>;
  }[];
}

export interface SourceGrades {
  code: string;
  sections: {
    termId: number;
    section: string;
    name?: string;
    legacyId?: number | null;
    distribution?: Record<string, number>;
  }[];
}

export interface SourceSurveys {
  term: string;
  courses: {
    code: string;
    sections: {
      section: string;
      professor: string;
      questions?: {
        question: string;
        registeredStudents: number | null;
        responses: number | null;
        average: number | null;
        options: { label: string; count: number | null }[];
      }[];
    }[];
  }[];
}

export interface SourceDates {
  sourceUrl: string;
  terms: {
    termId?: string | null;
    season: string;
    year: number;
    courseInterval?: Interval;
    sections: {
      category: string;
      groups: { label?: string; items: SourceDate[] }[];
    }[];
  }[];
}

interface Interval {
  startDate: string;
  endDate: string;
  endMinutes?: number;
}

export interface SourceDate {
  id: string;
  topic: string;
  dateText: string;
  effect: "structural" | "no_classes" | "schedule_replacement" | "deadline" | "informational";
  interval?: Interval | null;
  replacement?: { cancelledDate: string; replacementDate: string; sourceDay: string } | null;
}

export interface Source {
  /** Oldest first. */
  catalogues: SourceCatalogue[];
  disciplines: {
    faculties: { id: string; name: string; nameFr?: string }[];
    disciplines: { code: string; name: string; nameFr?: string; faculty?: string | null }[];
  };
  /** Terms open for planning, oldest first. */
  terms: { termId: string; name: string }[];
  schedules: SourceSchedule[];
  grades: SourceGrades[];
  professors: ProfessorRegistryEntry[];
  surveys: SourceSurveys[];
  dates: { en?: SourceDates; fr?: SourceDates };
}

async function read<T>(file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new Error(`Could not read ${file}`, { cause: error });
  }
}

/** Reads `<name>.<number>.json` files, smallest number first. */
async function readNumbered<T, U>(
  dir: string,
  name: string,
  wrap: (number: string, content: T) => U,
): Promise<U[]> {
  const pattern = new RegExp(String.raw`^${name}\.(\d+)\.json$`);
  const names = await readdir(dir).catch((): string[] => []);
  const numbers = names.flatMap((n) => pattern.exec(n)?.[1] ?? []);
  numbers.sort((a, b) => Number(a) - Number(b));
  return Promise.all(
    numbers.map(async (n) => wrap(n, (await read<T>(path.join(dir, `${name}.${n}.json`)))!)),
  );
}

async function must<T>(file: string): Promise<T> {
  const content = await read<T>(file);
  if (content === undefined) throw new Error(`Missing ${file}. Run \`pnpm data\`.`);
  return content;
}

/**
 * The catalogues keep the sentence and what was read from it at the time. It is read again
 * here, so that a better parser reaches the site without asking for ten old catalogues.
 */
function readPrerequisites(school: SchoolId, catalogues: SourceCatalogue[]): void {
  const { parsePrerequisites } = SCRAPERS[school];
  const read = new Map<string, SourcePrerequisite | undefined>();
  for (const course of catalogues.flatMap((c) => c.courses)) {
    const text = course.prereqText;
    if (!text) continue;
    if (!read.has(text)) read.set(text, parsePrerequisites(text));
    course.prerequisites = read.get(text);
  }
}

export async function readSource(school: SchoolId): Promise<Source> {
  const at = (...parts: string[]) => dataPath(school, ...parts);
  const [catalogues, disciplines, terms, schedules, grades = [], rated, surveys, en, fr] =
    await Promise.all([
      readNumbered<Omit<SourceCatalogue, "year">, SourceCatalogue>(
        at("catalogue"),
        "catalogue",
        (year, c) => ({ year: Number(year), ...c }),
      ),
      must<Source["disciplines"]>(at("disciplines.json")),
      must<Pick<Source, "terms">>(at("terms.json")),
      readNumbered<SourceSchedule, SourceSchedule>(at("schedules"), "schedules", (_, s) => s),
      read<SourceGrades[]>(at("grades.json")),
      read<{ professors: NamedInput[] }>(at("ratemyprofessors.json")),
      readNumbered<SourceSurveys["courses"], SourceSurveys>(
        at("feedback"),
        "feedback",
        (term, courses) => ({ term, courses }),
      ),
      read<SourceDates>(at("important-dates.en.json")),
      read<SourceDates>(at("important-dates.fr.json")),
    ]);
  if (catalogues.length === 0) throw new Error(`No catalogue for ${school}`);
  readPrerequisites(school, catalogues);

  const { instructorName = (name: string) => name } = SCRAPERS[school];
  const instructors = new Set<string>();
  /** Sections by name and subject, to tell people with similar names apart. */
  const subjects = new Map<string, Map<string, number>>();
  const teaches = (name: string, code: string) => {
    const [subject] = splitCode(courseCode(code));
    const sections = subjects.get(name) ?? new Map<string, number>();
    subjects.set(name, sections.set(subject, (sections.get(subject) ?? 0) + 1));
  };
  for (const { courseCode: code, components } of schedules.flatMap((s) => s.schedules)) {
    for (const section of Object.values(components).flat()) {
      section.instructors = section.instructors?.map(instructorName);
      for (const time of section.times) time.instructor &&= instructorName(time.instructor);
      for (const name of new Set(instructorsOf(section))) {
        instructors.add(name);
        teaches(name, code);
      }
    }
  }
  const graded = grades.flatMap((course) =>
    course.sections.flatMap(({ name, legacyId }) =>
      name ? [{ name, legacyId: legacyId ?? undefined }] : [],
    ),
  );
  for (const { code, sections } of [...grades, ...surveys.flatMap((s) => s.courses)]) {
    for (const section of sections) {
      const name = "professor" in section ? section.professor : section.name;
      if (name) teaches(name, code);
    }
  }
  const answered = surveys.flatMap((s) => s.courses.flatMap((c) => c.sections));
  const professors = buildProfessorRegistry({
    rmp: rated?.professors ?? [],
    grades: graded,
    schedules: [...instructors],
    feedback: [...new Set(answered.map((s) => s.professor).filter(Boolean))],
    subjects,
  });
  return {
    catalogues,
    disciplines,
    terms: terms.terms,
    schedules,
    grades,
    professors,
    surveys,
    dates: { en, fr },
  };
}

export function instructorsOf(section: SourceSection): string[] {
  return section.instructors ?? section.times.flatMap((t) => t.instructor ?? []);
}
