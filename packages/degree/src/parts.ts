/** The tree that a program's rows are read into. */

import type { CourseCode } from "@uoplan/data/schema";
import type { CourseFilter } from "./filter.ts";
import type { Minimum } from "./title.ts";

/** `credits` worth of courses, from a list or matching a filter. */
export interface Slot {
  kind: "slot";
  title: string;
  credits: number;
  courses: CourseCode[];
  filters: CourseFilter[];
  /** Only while reading: they become slots of their own. */
  minimums?: Minimum[];
}

export type Part =
  | Slot
  /** `all` of the parts, or `one` of them. */
  | { kind: "all" | "one"; title: string; credits: number; parts: Part[] }
  /** Something the student has to check ("The language requirement must be met"). */
  | { kind: "note"; title: string; credits: number };

/** While reading, credits are NaN until something says how many. */
export const UNKNOWN = Number.NaN;

/** Headings of lists, which other rows refer to. */
export const LIST = /^(?:list|courses offered by)\b/i;

/** Credits are multiples of 0.25, which add up exactly. */
export const sum = (parts: Part[]) => parts.reduce((total, part) => total + part.credits, 0);

export function slotsOf(part: Part): Slot[] {
  if (part.kind === "note") return [];
  return isSlot(part) ? [part] : part.parts.flatMap(slotsOf);
}

export function allOf(parts: Part[], title = ""): Part {
  return parts.length === 1 && !title
    ? parts[0]
    : { kind: "all", title, credits: sum(parts), parts };
}

export const isSlot = (part: Part): part is Slot => part.kind === "slot";
/** One course, and no choice. */
export const isCourse = (part: Part) =>
  isSlot(part) && part.courses.length === 1 && part.filters.length === 0;

export function either(choices: Part[]): Part {
  // "A", "or B", "or C" are read one after the other.
  const parts = choices.flatMap((part) => (part.kind === "one" && !part.title ? part.parts : part));
  if (parts.length === 0) return { kind: "note", title: "", credits: 0 };
  if (parts.length === 1) return parts[0];
  const [first] = parts;
  // "A or B" of the same size is one slot that takes either.
  // "Option 1: Chinese" with six courses is not to be mixed with "Option 2: Japanese".
  const isApart = parts.some(
    (p) => /^option\b/i.test(p.title) && isSlot(p) && p.courses.length > 1,
  );
  if (
    !isApart &&
    parts.every(isSlot) &&
    parts.every((p) => p.credits === first.credits || !(p.credits > 0)) &&
    !parts.some((p) => p.filters.length > 0 && p.credits > 0)
  ) {
    return merge(parts, first);
  }
  return { kind: "one", title: "", credits: first.credits, parts };
}

/** One slot that takes the courses of all of them. */
export function merge(slots: Slot[], { title, credits }: { title: string; credits: number }): Slot {
  const filters = slots.flatMap((slot) => slot.filters);
  return {
    kind: "slot",
    title,
    credits,
    courses: [...new Set(slots.flatMap((slot) => slot.courses))],
    filters,
  };
}
