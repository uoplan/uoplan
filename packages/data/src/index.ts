/** Loads the data files, each at most once. */

import { INDEX_FILES } from "./generated.ts";
import type {
  CourseCode,
  CourseDetail,
  CourseRow,
  DatesFile,
  IndexFile,
  People,
  ProfessorsFile,
  ProgramFile,
  ProgramsFile,
  RequiresFile,
  RetiredFile,
  SearchFile,
  SectionsFile,
  Subject,
  SubjectFile,
  Term,
  TermId,
  TrendsFile,
} from "./schema.ts";
import type { SchoolId } from "./school.ts";

export interface Course {
  code: CourseCode;
  subject: string;
  number: string;
  title: string;
  credits: number;
  /** Terms with sections, oldest first. */
  terms: TermId[];
  /** Those of them in which all of it can be taken online. */
  online: TermId[];
  /** Average grade times 100; 0 when unknown. */
  average: number;
  students: number;
  /** Average survey answer out of 5, times 100; 0 when unknown. */
  survey: number;
  aliases: CourseCode[];
  /** No longer in the catalogue. */
  retired: boolean;
}

/** Reads one JSON file, given its path under `/data/`. */
export type Fetcher = (path: string) => Promise<unknown>;

/** A file of an older release: the page has to reload to get the new names. */
export class StaleDataError extends Error {}

export const fetchFromSite: Fetcher = async (path) => {
  const ask = async (options: object) => {
    const response = await fetch(`/data/${path}`, options);
    if (!response.ok && response.status !== 404) throw new Error(`${path}: ${response.status}`);
    const isJson = response.headers.get("content-type")?.includes("json");
    return response.ok && isJson ? response.json() : undefined;
  };
  // A missing file is answered with the home page, which a browser may have kept from a
  // moment when the file really was missing. So ask the site itself before giving up.
  const data = (await ask({ cache: "default" })) ?? (await ask({ cache: "reload" }));
  if (data === undefined) throw new StaleDataError(path);
  return data;
};

export function parseCode(raw: string): { subject: string; number: string } | null {
  const match = /^\s*([a-z]{3,4})[\s-]*(\d{4,5}[a-z]?)\s*$/i.exec(raw);
  return match && { subject: match[1].toUpperCase(), number: match[2].toUpperCase() };
}

/** "csi2110" → "CSI 2110" */
export function normalizeCode(raw: string): CourseCode {
  const parts = parseCode(raw);
  return parts ? `${parts.subject} ${parts.number}` : raw.trim();
}

/** One school's data. Everything but the course list loads when first asked for. */
export class SchoolData {
  readonly subjects: ReadonlyMap<string, Subject>;
  readonly courses: ReadonlyMap<CourseCode, Course>;
  private readonly byAlias = new Map<CourseCode, CourseCode>();
  private readonly pending = new Map<string, Promise<unknown>>();

  constructor(
    readonly index: IndexFile,
    private readonly fetcher: Fetcher,
  ) {
    this.subjects = new Map(index.subjects.map((s) => [s.code, s]));
    const courses = new Map<CourseCode, Course>();
    for (const { code, courses: rows } of index.subjects) {
      for (const row of rows) {
        const course = this.read(code, row, false);
        courses.set(course.code, course);
        for (const alias of course.aliases) this.byAlias.set(alias, course.code);
      }
    }
    this.courses = courses;
  }

  private read(subject: string, row: CourseRow, retired: boolean): Course {
    const [number, title, credits = 0, terms = 0, average = 0, students = 0, survey = 0] = row;
    const [, , , , , , , aliases = [], online = 0] = row;
    const termsOf = (bits: number) =>
      this.index.terms.filter((_, i) => (bits >> i) & 1).map((t) => t.id);
    return {
      code: `${subject} ${number}`,
      subject,
      number,
      title,
      credits,
      terms: termsOf(terms),
      online: termsOf(online),
      average,
      students,
      survey,
      aliases,
      retired,
    };
  }

  private load<T>(file: string): Promise<T> {
    let promise = this.pending.get(file);
    if (!promise) {
      promise = this.fetcher(`${this.index.school}/${file}`);
      this.pending.set(file, promise);
      // A failed download may be tried again.
      promise.catch(() => this.pending.delete(file));
    }
    return promise as Promise<T>;
  }

  /** The course with this code, or the one that replaced it. */
  course(code: CourseCode): Course | undefined {
    return this.courses.get(code) ?? this.courses.get(this.byAlias.get(code) ?? "");
  }

  /** Like {@link course}, but also looks through courses no longer given. */
  async anyCourse(code: CourseCode): Promise<Course | undefined> {
    const course = this.course(code);
    if (course) return course;
    const parts = parseCode(code);
    if (!parts) return undefined;
    const retired = await this.load<RetiredFile>(this.index.files.retired);
    const row = retired[parts.subject]?.find(([number]) => number === parts.number);
    return row && this.read(parts.subject, row, true);
  }

  term(id: TermId): Term | undefined {
    return this.index.terms.find((t) => t.id === id);
  }

  async detail(code: CourseCode): Promise<{ detail: CourseDetail; people: People }> {
    const { subject, number } = parseCode(code) ?? { subject: "", number: "" };
    if (!number) return { detail: {}, people: {} };
    const path = `${this.index.files.subjects}/${subject}-${number[0]}.json`;
    const file = await this.load<SubjectFile>(path);
    return { detail: file.courses[number] ?? {}, people: file.people };
  }

  /** One subject's sections in a term. Empty when the subject has no classes. */
  async sections(term: TermId, subject: string): Promise<SectionsFile> {
    const folder = this.term(term)?.folder;
    const at = this.index.terms.findIndex((t) => t.id === term);
    const given = this.subjects.get(subject)?.courses.some((c) => ((c[3] ?? 0) >> at) & 1);
    if (!folder || !given) return { people: {}, courses: [] };
    return this.load(`${folder}/${subject}.json`);
  }

  async programs(year: number): Promise<ProgramsFile> {
    const years = this.index.programYears;
    // The catalogue of a student's first year applies; else the closest older one.
    const found = years.find((y) => y.year <= year) ?? years.at(-1);
    return found ? this.load(found.file) : [];
  }

  rules = (file: string): Promise<ProgramFile> => this.load(file);
  requires = (): Promise<RequiresFile> => this.load(this.index.files.requires);
  professors = (): Promise<ProfessorsFile> => this.load(this.index.files.professors);
  words = (): Promise<SearchFile> => this.load(this.index.files.search);

  async trends(): Promise<TrendsFile | null> {
    const file = this.index.files.trends;
    return file ? this.load(file) : null;
  }

  async dates(french: boolean): Promise<DatesFile | null> {
    const files = this.index.files.dates;
    return files ? this.load((french && files.fr) || files.en) : null;
  }
}

const schools = new Map<SchoolId, Promise<SchoolData>>();

export function loadSchool(school: SchoolId, fetcher = fetchFromSite): Promise<SchoolData> {
  let data = schools.get(school);
  if (!data) {
    const file = INDEX_FILES[school];
    data = file
      ? fetcher(`${school}/${file}`).then((index) => new SchoolData(index as IndexFile, fetcher))
      : Promise.reject(new Error(`No data for ${school}`));
    schools.set(school, data);
    data.catch(() => schools.delete(school));
  }
  return data;
}
