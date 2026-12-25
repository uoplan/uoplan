/** What a spread of grades tells a student. Counts follow `LETTERS`, best first. */

import { LETTERS } from "@uoplan/data/schema";
import type { Letter } from "@uoplan/data/schema";
import { studentsIn } from "./marks.ts";

/** Share of students who did not get an E or F. */
export function passedShare(counts: readonly number[]): number {
  const students = studentsIn(counts);
  const failed = (counts[LETTERS.indexOf("E")] ?? 0) + (counts[LETTERS.indexOf("F")] ?? 0);
  return students === 0 ? 0 : 1 - failed / students;
}

/** The highest grade that at least half of the students reached. */
export function reachedByMost(counts: readonly number[]): Letter | undefined {
  const students = studentsIn(counts);
  let reached = 0;
  const at = counts.findIndex((count) => {
    reached += count;
    return students > 0 && reached * 2 >= students;
  });
  return LETTERS[at];
}

/** Grades that share a colour. Few enough to tell apart at a glance, also when colour-blind. */
export function bandOf(letter: Letter): "a" | "b" | "low" | "failed" {
  if (letter.startsWith("A")) return "a";
  if (letter.startsWith("B")) return "b";
  return letter === "E" || letter === "F" ? "failed" : "low";
}
