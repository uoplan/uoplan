import type { CourseCode, OtherRequirement, Requires, RequiresFile } from "@uoplan/data/schema";
import { courseKey, levelOf, subjectOf } from "./catalogue.ts";
import type { Catalogue } from "./catalogue.ts";
import type { TakenCourse } from "./evaluate.ts";
import { counts } from "./filter.ts";
import type { CourseFilter } from "./filter.ts";

/**
 * - `planned`: once the planned courses are passed, or with one planned for the same term
 * - `unknown`: only a person can tell (a language test, high school, an audition)
 */
export type Met = "yes" | "planned" | "no" | "unknown";

/** A rule and how each part of it stands, to show as a tree. */
export interface PrerequisiteStatus {
  met: Met;
  rule: Requires;
  /** For `all` and `any`. */
  of: PrerequisiteStatus[];
  /** For `credits`: how many count so far. */
  credits?: { done: number; planned: number };
}

/** A student's courses, ready to be looked up. */
export interface StudentRecord {
  catalogue: Catalogue;
  taken: readonly TakenCourse[];
  done: ReadonlySet<CourseCode>;
  planned: ReadonlySet<CourseCode>;
  /** Planned for the very term in question: enough for some prerequisites. */
  sameTerm: ReadonlySet<CourseCode>;
}

/** `taken` is what comes before the term in question. Leave out what is planned for later. */
export function studentRecord(
  taken: readonly TakenCourse[],
  catalogue: Catalogue,
  sameTerm: readonly CourseCode[] = [],
): StudentRecord {
  const keys = (status: TakenCourse["status"]) =>
    new Set(taken.filter((c) => c.status === status).map((c) => courseKey(c.code, catalogue)));
  return {
    catalogue,
    taken,
    done: keys("done"),
    planned: keys("planned"),
    sameTerm: new Set(sameTerm.map((code) => courseKey(code, catalogue))),
  };
}

/** "MAT 1320, or permission of the department": a way around the course, which few get. */
const EXCEPTIONS: ReadonlySet<OtherRequirement | undefined> = new Set(["permission", "equivalent"]);

export function prerequisiteStatus(rule: Requires, record: StudentRecord): PrerequisiteStatus {
  switch (rule.type) {
    case "course": {
      const key = courseKey(rule.code, record.catalogue);
      const isPlanned = record.planned.has(key) || (rule.sameTerm && record.sameTerm.has(key));
      return { met: record.done.has(key) ? "yes" : isPlanned ? "planned" : "no", rule, of: [] };
    }
    case "other":
      return { met: rule.kind === "recommended" ? "yes" : "unknown", rule, of: [] };
    case "credits": {
      const credits = countedCredits(rule, record);
      const isMet = credits.done >= rule.credits;
      const willBeMet = credits.done + credits.planned >= rule.credits;
      return { met: isMet ? "yes" : willBeMet ? "planned" : "no", rule, of: [], credits };
    }
    case "all": {
      const of = rule.of.map((part) => prerequisiteStatus(part, record));
      return { met: worst(of), rule, of };
    }
    case "any": {
      const of = rule.of.map((part) => prerequisiteStatus(part, record));
      return { met: best(of), rule, of };
    }
  }
}

const has = (parts: PrerequisiteStatus[], met: Met) => parts.some((part) => part.met === met);

function worst(parts: PrerequisiteStatus[]): Met {
  if (has(parts, "no")) return "no";
  if (has(parts, "unknown")) return "unknown";
  return has(parts, "planned") ? "planned" : "yes";
}

function best(parts: PrerequisiteStatus[]): Met {
  if (has(parts, "yes") || parts.length === 0) return "yes";
  if (has(parts, "planned")) return "planned";
  const isException = ({ rule }: PrerequisiteStatus) =>
    rule.type === "other" && EXCEPTIONS.has(rule.kind);
  const others = parts.filter((part) => !isException(part));
  return others.length > 0 && !has(others, "unknown") ? "no" : "unknown";
}

function countedCredits(rule: Requires & { type: "credits" }, record: StudentRecord) {
  const { catalogue } = record;
  const listed = rule.courses && new Set(rule.courses.map((code) => courseKey(code, catalogue)));
  const filter: CourseFilter = {
    ...(rule.subjects && { subjects: rule.subjects }),
    ...(rule.levels && { levels: rule.levels }),
  };
  const credits = { done: 0, planned: 0 };
  for (const course of record.taken) {
    const isCounted = listed
      ? listed.has(courseKey(course.code, catalogue))
      : counts(filter, course.code, catalogue);
    if (isCounted) credits[course.status] += course.credits;
  }
  return credits;
}

/** Every course code in a rule. */
export function coursesIn(rule: Requires): CourseCode[] {
  if (rule.type === "course") return [rule.code];
  if (rule.type === "credits") return rule.courses ?? [];
  return rule.type === "other" ? [] : rule.of.flatMap(coursesIn);
}

/** Courses whose prerequisites mention this one, in order of level. */
export function opensDoorTo(requires: RequiresFile, code: CourseCode): CourseCode[] {
  return Object.keys(requires)
    .filter((other) => other !== code && coursesIn(requires[other]).includes(code))
    .toSorted(
      (a, b) =>
        levelOf(a) - levelOf(b) || subjectOf(a).localeCompare(subjectOf(b)) || (a < b ? -1 : 1),
    );
}
