/**
 * The data files the site loads. `apps/scraper/src/pack` writes them, and the
 * Rust engine reads the courses of the section files
 * (`packages/engine/src/api.rs`).
 *
 * Files are split so that a page downloads only what it shows:
 *
 * | File                         | Holds                                   | Loaded by          |
 * | ---------------------------- | --------------------------------------- | ------------------ |
 * | `index.*.json`               | each current course's title and averages | search, everywhere |
 * | `retired.*.json`             | the same for courses no longer given    | old course links   |
 * | `subjects.*\/CSI-2.json`     | descriptions, grades, surveys           | a course page      |
 * | `sections/2271.*\/CSI.json`  | one term's class sections               | the timetable      |
 * | `programs/2025.*.json`       | list of programs of a starting year     | choosing a degree  |
 * | `rules/minor-biology.*.json` | one program's requirements              | the degree page    |
 * | `requires.*.json`            | prerequisites of every course           | the degree page    |
 * | `professors.*.json`          | names, ratings, courses taught          | professors         |
 * | `trends.*.json`              | school-wide averages by term            | trends             |
 * | `dates.en.*.json`            | important dates                         | important dates    |
 * | `search.*.json`              | words used in course descriptions       | deep search        |
 *
 * `*` is a hash of the content, so browsers can keep a file forever.
 */

import type { SchoolId } from "./school.ts";

export type { SchoolId };

/** "CSI 2110" */
export type CourseCode = string;
/** "2271" */
export type TermId = string;
/** "2027-01-11" */
export type IsoDate = string;
/** Position in `ProfessorsFile.professors`. */
export type ProfessorRef = number;
/** Average grade point times 100, on the school's own scale. */
export type Centi = number;

export type Season = "fall" | "winter" | "summer";

export interface Term {
  id: TermId;
  season: Season;
  year: number;
  /** Monday of week 0. Meetings count weeks from here. */
  firstMonday: IsoDate;
  weeks: number;
  /** First and last day of regular classes. */
  starts: IsoDate;
  ends: IsoDate;
  /** Days without classes. */
  breaks: {
    from: IsoDate;
    to: IsoDate;
    name: string;
    nameFr: string;
    /** Subjects whose classes go on. */
    except?: string[];
  }[];
  /** A cancelled day's classes held on another day. */
  makeups: { cancelled: IsoDate; heldOn: IsoDate; day: number }[];
  /** Folder of its section files, one per subject. */
  folder: string;
}

export interface Subject {
  code: string;
  name: string;
  nameFr: string;
  /** Position in `IndexFile.faculties`. */
  faculty: number | null;
  courses: CourseRow[];
}

/**
 * `[number, title, credits, terms, average, students, survey, aliases, online]`,
 * with trailing empty values left off.
 * - `terms`: bit n is set when the course has sections in `IndexFile.terms[n]`
 * - `average`: average grade, {@link Centi}
 * - `students`: how many grades that average covers
 * - `survey`: average student survey answer out of 5, times 100
 * - `aliases`: other codes of the same course
 * - `online`: like `terms`, for those in which all of it can be taken online
 */
export type CourseRow = [
  number: string,
  title: string,
  credits?: number,
  terms?: number,
  average?: Centi,
  students?: number,
  survey?: number,
  aliases?: CourseCode[],
  online?: number,
];

export interface Faculty {
  slug: string;
  name: string;
  nameFr: string;
}

export interface IndexFile {
  school: SchoolId;
  /** When the data was packed. */
  updated: IsoDate;
  faculties: Faculty[];
  subjects: Subject[];
  /** Oldest first. */
  terms: Term[];
  /** Newest first. */
  programYears: { year: number; file: string }[];
  files: {
    /** Folder of {@link SubjectFile}s. */
    subjects: string;
    retired: string;
    professors: string;
    requires: string;
    search: string;
    trends?: string;
    dates?: { en: string; fr?: string };
  };
}

// --- Sections ---------------------------------------------------------------

/** `[day, start, end, weeks]`, plus 1 at the end when online. */
export type Meeting = [day: number, start: number, end: number, weeks: number, online?: 1];

export interface Section {
  /** "A00", unique within its course and type. */
  id: string;
  /** "LEC", "LAB", "DGD"… A student takes one section of each type. */
  type: string;
  /** Lecture groups this section goes with. Absent: any. */
  groups?: number[];
  /** Absent: open. */
  status?: "full" | "waitlist" | "closed";
  meetings: Meeting[];
  professors?: ProfessorRef[];
  /** Who taught it before, when nobody is assigned yet. */
  likely?: ProfessorRef[];
  /** The professor's rating out of 5, times 10. */
  rating?: number;
  /** Average grade with this professor, or in the course. */
  grade?: Centi;
  topic?: string;
  /** No class times, taught online. */
  online?: true;
  /** First and last day of a section without class times, where they are not the term's. */
  dates?: [from: IsoDate, to: IsoDate];
  /** What the school says about it, in its own words: who may take it, or when it meets. */
  note?: string;
  /** Registration number, for schools that enrol by it. */
  crn?: string;
}

export interface SectionCourse {
  code: CourseCode;
  sections: Section[];
}

export interface SectionsFile {
  /** Everyone the sections refer to. */
  people: People;
  courses: SectionCourse[];
}

/** `[name, rating out of 5 times 10, slug if the name does not give it]` */
export type Person = [name: string, rating?: number, slug?: string];
export type People = Record<ProfessorRef, Person>;

// --- Subjects ---------------------------------------------------------------

export const LETTERS = ["A+", "A", "A-", "B+", "B", "C+", "C", "D+", "D", "E", "F"] as const;
export type Letter = (typeof LETTERS)[number];

/** Points of each of {@link LETTERS}. */
export const LETTER_POINTS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0] as const;

/**
 * Grades of one section. `counts` follows {@link LETTERS}, trailing zeros left off, where an
 * incomplete or an absence is an F; `dropped` students withdrew; `other` only passed or failed.
 */
export type GradeRow = [
  term: TermId,
  professors: ProfessorRef[],
  counts: number[],
  dropped?: number,
  other?: number,
];

/** What students were asked, in `SurveyRow` order. Higher is better, except that for `workload` higher is heavier. */
export const SURVEY_TOPICS = [
  "teaching",
  "clear",
  "prepared",
  "stimulating",
  "feedback",
  "available",
  "respect",
  "organized",
  "expectations",
  "tests",
  "learned",
  "methods",
  "useful",
  "overall",
  "recommend",
  "workload",
] as const;
export type SurveyTopic = (typeof SURVEY_TOPICS)[number];

/** Answers out of 5, times 100, in {@link SURVEY_TOPICS} order; 0 when not asked. */
export type SurveyRow = [
  term: TermId,
  professor: ProfessorRef,
  answered: number,
  invited: number,
  scores: number[],
];

export interface CourseDetail {
  description?: string;
  /** The catalogue's own prerequisite wording. */
  requires?: string;
  /** Courses that give no credit beside this one, in the catalogue's words. */
  precludes?: string;
  /** "Lecture, Laboratory" */
  parts?: string;
  grades?: GradeRow[];
  surveys?: SurveyRow[];
}

/** The courses of a subject whose number starts with the same digit. */
export interface SubjectFile {
  people: People;
  /** By course number: `{ "2110": … }`. */
  courses: Record<string, CourseDetail>;
}

/** Courses missing from the newest catalogue, by subject. */
export type RetiredFile = Record<string, CourseRow[]>;

// --- Prerequisites and programs ---------------------------------------------

export type Requires =
  | {
      type: "course";
      code: CourseCode;
      /** It may also be taken in the same term. */
      sameTerm?: true;
    }
  | { type: "all" | "any"; of: Requires[]; programs?: string[] }
  | {
      type: "credits";
      credits: number;
      /** Limits on which courses count. Absent: any. */
      courses?: CourseCode[];
      subjects?: { subject: string; levels?: number[] }[];
      levels?: number[];
      programs?: string[];
      text?: string;
    }
  | {
      type: "other";
      text: string;
      kind?: OtherRequirement;
      programs?: string[];
    };

export type OtherRequirement =
  | "permission"
  | "audition"
  | "language"
  | "equivalent"
  | "highschool"
  | "standing"
  | "topic"
  | "coursework"
  | "knowledge"
  | "recommended";

export type RequiresFile = Record<CourseCode, Requires>;

export type ProgramRule = {
  type:
    | "course"
    | "elective"
    | "group"
    | "pick"
    | "options_group"
    | "discipline_elective"
    | "free_elective"
    | "non_discipline_elective"
    | "faculty_elective"
    | "section"
    | "and"
    | "or_group"
    | "or_course";
  title?: string;
  code?: CourseCode;
  credits?: number;
  subjects?: { subject: string; levels?: number[] }[];
  levels?: number[];
  except?: string[];
  faculty?: string;
  /** Printed under the rule above it, as an alternative or a detail. */
  indented?: true;
  options?: ProgramRule[];
};

export interface ProgramSummary {
  slug: string;
  title: string;
  level: "undergraduate" | "graduate";
  kind: "degree" | "minor" | "other";
  /** File with its rules. */
  file: string;
}

export type ProgramsFile = ProgramSummary[];

/** One program's rules. Years with the same rules share a file. */
export type ProgramFile = ProgramRule[];

// --- Professors, trends, dates, search --------------------------------------

/** `[name, rating, ratings, average, students, courses, other names, rating page ids, slug]` */
export type ProfessorRow = [
  name: string,
  rating: number,
  ratings: number,
  average: Centi,
  students: number,
  courses: CourseCode[],
  aliases?: string[],
  profiles?: number[],
  /** Only when the name does not give it. */
  slug?: string,
];

export interface ProfessorsFile {
  professors: ProfessorRow[];
}

export interface TrendsFile {
  /** Oldest first. */
  terms: TermId[];
  /** Counts by letter, one row per term. */
  school: number[][];
  /** By subject code: `[average, students]` per term, 0 when none. */
  subjects: Record<string, [Centi, number][]>;
  /** By subject code: survey averages out of 5, times 100, per term. */
  surveys: Record<string, number[]>;
}

export interface ImportantDate {
  id: string;
  topic: string;
  /** The school's own wording of the date. */
  text: string;
  from?: IsoDate;
  to?: IsoDate;
  category: string;
  /** What kind of day it is. */
  effect: "structural" | "no_classes" | "schedule_replacement" | "deadline" | "informational";
  group?: string;
}

export interface DatesFile {
  source: string;
  terms: { id: TermId | null; season: Season; year: number; dates: ImportantDate[] }[];
}

/** Words of the course descriptions, folded by `foldWords`. */
export interface SearchFile {
  courses: CourseCode[];
  /**
   * Sorted. The first character says how many letters are shared with the word
   * before (in base 36): "swim", "3ng" is "swim", "swing"… written out by `readWords`.
   */
  words: string[];
  /** For each word, positions in `courses`, each as the gap from the one before. */
  uses: number[][];
}
