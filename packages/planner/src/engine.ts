/** Typed access to the Rust engine; `packages/engine/src/api.rs` explains each message. */

import type { CourseCode, SectionCourse } from "@uoplan/data/schema";
import type { Engine } from "@uoplan/engine";

/** Course -> type of class -> section id. */
export type Timetable = Record<CourseCode, Record<string, string>>;

export interface Block {
  /** Monday is 0. */
  day: number;
  start: number;
  end: number;
}

export type Priority = "daysOff" | "goodBreaks" | "professors" | "grades";

/** What the student wants. */
export interface Wishes {
  courses: CourseCode[];
  pins?: Timetable;
  earliest?: number;
  latest?: number;
  daysOff?: number[];
  blocked?: Block[];
  place?: "campus" | "online";
  includeFull?: boolean;
  /** Most important first. */
  priorities?: Priority[];
}

export type Rule = "earliest" | "latest" | "daysOff" | "blocked" | "place" | "includeFull" | "pins";

/** Why nothing fits. */
export interface Problem {
  missing: CourseCode[];
  ruledOut: CourseCode[];
  clashes: [CourseCode, CourseCode][];
  /** Dropping any one of these would help. */
  drop: Rule[];
}

export interface Arranged {
  timetables: Timetable[];
  total: number;
  more: boolean;
  problem: Problem | null;
}

export interface Swap {
  sections: Record<string, string>;
  moves: CourseCode[];
  timetable: Timetable;
}

export interface Addition {
  course: CourseCode;
  moves: CourseCode[];
  timetable: Timetable;
}

/** The engine with one term's courses. */
export class Arranger {
  constructor(private readonly engine: Engine) {}

  load(courses: SectionCourse[]): void {
    this.engine.call("load", courses);
  }

  arrange(wishes: Wishes): Arranged {
    return this.engine.call("arrange", wishes) as Arranged;
  }

  /** Every other way of taking `course`. */
  swaps(wishes: Wishes, current: Timetable, course: CourseCode): Swap[] {
    return this.engine.call("swaps", { wishes, current, course }) as Swap[];
  }

  /** Which of `candidates` fit beside the current classes. */
  additions(
    wishes: Wishes,
    current: Timetable,
    candidates: CourseCode[],
    options: { allowMoves?: boolean; limit?: number } = {},
  ): Addition[] {
    const request = { wishes, current, candidates, ...options };
    return this.engine.call("additions", request) as Addition[];
  }
}
