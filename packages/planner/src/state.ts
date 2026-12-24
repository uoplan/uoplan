/** What a student has planned, as kept in the browser. */

import type { CourseCode, Term, TermId } from "@uoplan/data/schema";
import type { SchoolId } from "@uoplan/data/school";
import type { Snapshots } from "./calendar.ts";
import type { Block, Priority, Timetable } from "./engine.ts";

export const COLORS = 8;

/** One term's timetable. */
export interface Plan {
  /** In the order they were added. */
  courses: CourseCode[];
  /** Each course keeps its colour, a number below {@link COLORS}. */
  colors: Record<CourseCode, number>;
  /** The sections chosen for each course that fits. */
  timetable: Timetable;
  /** Sections the student picked themselves. */
  pins: Timetable;
  blocked: Block[];
  /** Enough about the courses to draw the timetable before any data loads. */
  snapshots: Snapshots;
}

export interface Preferences {
  priorities: Priority[];
  earliest?: number;
  latest?: number;
  daysOff: number[];
  /** Language of suggested courses. */
  language?: "en" | "fr";
  place?: "campus" | "online";
  includeFull: boolean;
  /** Courses never to suggest. */
  never: CourseCode[];
}

export interface PassedCourse {
  code: CourseCode;
  /** "2025 fall", when known. */
  when?: string;
  credits?: number;
}

export interface Degree {
  /** Slugs of the program and its minors, main program first. */
  programs: string[];
  /** The year the student started, which decides the rules that apply. */
  year: number;
  passed: PassedCourse[];
  /** Courses for terms that have no timetable yet: "2027 fall" → codes. */
  later: Record<string, CourseCode[]>;
  /** Requirements the student chose for a course. */
  assigned: Record<CourseCode, string>;
  immersion: boolean;
}

export interface Saved {
  version: 1;
  term: TermId | null;
  /** The terms the plans belong to, to draw them before any data loads. */
  terms: Term[];
  plans: Record<TermId, Plan>;
  preferences: Preferences;
  degree: Degree | null;
}

export const emptyPlan: Plan = {
  courses: [],
  colors: {},
  timetable: {},
  pins: {},
  blocked: [],
  snapshots: {},
};

export const emptySaved: Saved = {
  version: 1,
  term: null,
  terms: [],
  plans: {},
  preferences: { priorities: ["daysOff"], daysOff: [], includeFull: false, never: [] },
  degree: null,
};

const key = (school: SchoolId) => `uoplan:${school}`;

/** Storage that may be full, blocked or absent. */
export type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

export function readSaved(storage: Storage | undefined, school: SchoolId): Saved {
  try {
    const saved = JSON.parse(storage?.getItem(key(school)) ?? "null") as Saved | null;
    return saved?.version === 1 ? { ...emptySaved, ...saved } : emptySaved;
  } catch {
    return emptySaved;
  }
}

export function writeSaved(storage: Storage | undefined, school: SchoolId, saved: Saved): void {
  try {
    storage?.setItem(key(school), JSON.stringify(saved));
  } catch {
    // The plan still works for this visit.
  }
}
