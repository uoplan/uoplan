/** Checks a student's courses against the requirements of their programs. */

import type { CourseCode } from "@uoplan/data/schema";
import { assign } from "./assign.ts";
import type { Item } from "./assign.ts";
import { courseKey } from "./catalogue.ts";
import type { Catalogue } from "./catalogue.ts";
import { counts } from "./filter.ts";
import type { CourseFilter } from "./filter.ts";
import type { Part, Slot } from "./parts.ts";
import { readProgram } from "./read.ts";
import type { Program } from "./read.ts";

export type CourseStatus = "done" | "planned";

export interface TakenCourse {
  code: CourseCode;
  credits: number;
  status: CourseStatus;
}

/** `credits` more, from any of `courses` or any course one of `filters` lets through. */
export interface Need {
  /** The requirement it is for. */
  id: string;
  /** 0 for a course that gives no credits but has to be taken. */
  credits: number;
  /** Not taken yet, unless all of them already count elsewhere. A course that has no alternative is a need of its own. */
  courses: CourseCode[];
  filters: CourseFilter[];
}

export interface Requirement {
  /** Stays the same as long as the catalogue does. */
  id: string;
  /** The catalogue's words. Empty when it has none, as for a single course. */
  title: string;
  /**
   * - `courses`: enough credits of certain courses
   * - `all`, `one`: all of the children, or one of them
   * - `check`: only the student can tell ("The language requirement must be met")
   */
  kind: "courses" | "all" | "one" | "check";
  /** Needed, of which `done` and `planned` are covered. */
  credits: number;
  done: number;
  planned: number;
  /** Nothing is missing once the planned courses are passed. Always true for `check`. */
  complete: boolean;
  courses: { code: CourseCode; status: CourseStatus }[];
  /** What could still fill it. Only on the innermost requirements. */
  needs: Need[];
  children: Requirement[];
  /** For `one`: position of the child that the courses fit best. */
  chosen?: number;
}

export interface Progress {
  /** Credits. */
  total: number;
  done: number;
  planned: number;
  left: number;
  complete: boolean;
  /** One per program when there are several. */
  requirements: Requirement[];
  unused: CourseCode[];
}

export interface DegreeInput {
  /** The degree first, then minors and other programs added to it. */
  programs: Program[];
  taken: TakenCourse[];
  catalogue: Catalogue;
  /** Requirement ids the student chose for courses, even for ones it does not list. */
  assigned?: Readonly<Record<CourseCode, string>>;
}

/**
 * A course fills one requirement of each program, so it can count for a degree
 * and for a minor, and what is left of a minor can fill electives of the degree.
 */
export function evaluateDegree({ programs, taken, catalogue, assigned }: DegreeInput): Progress {
  const { counted, repeated } = distinct(taken, catalogue);
  const roots = programs.map((program) => withIds(readProgram(program, catalogue), program.id));
  const evaluate = (root: Node, courses: TakenCourse[]) =>
    evaluateProgram(root, courses, catalogue, assigned ?? {});
  const results = roots.map((root) => evaluate(root, counted));

  // Credits each course gives, wherever it gives the most.
  const given = counted.map((_, i) => Math.max(0, ...results.map((r) => r.credits[i])));
  const total = (status: CourseStatus) =>
    given.reduce((all, credits, i) => all + (counted[i].status === status ? credits : 0), 0);
  const [done, planned] = [total("done"), total("planned")];

  // Finish the minors first, with examples of what they need, then see what the degree lacks.
  const examples: TakenCourse[] = [];
  let left = 0;
  for (let i = roots.length - 1; i >= 0; i--) {
    const { requirement } =
      examples.length > 0 ? evaluate(roots[i], [...counted, ...examples]) : results[i];
    left += requirement.credits - requirement.done - requirement.planned;
    if (i > 0) {
      for (const need of needsOf(requirement, false)) addExamples(need, examples, catalogue);
    }
  }

  const requirements = results.map((r) => r.requirement);
  const isUnused = (_: TakenCourse, i: number) => results.every((r) => !r.isUsed[i]);
  return {
    total: done + planned + left,
    done,
    planned,
    left,
    complete: requirements.every((r) => r.complete),
    requirements: requirements.length === 1 ? requirements[0].children : requirements,
    unused: [...counted.filter(isUnused), ...repeated].map((course) => course.code),
  };
}

/** Everything that could still be taken, leaving out options the student did not go for. */
export function openNeeds({ requirements }: Pick<Progress, "requirements">): Need[] {
  return requirements.flatMap((requirement) => needsOf(requirement, true));
}

/** `anyOption`: of every option, as long as no course went to one of them. */
function needsOf(requirement: Requirement, anyOption: boolean): Need[] {
  const { complete, needs, children, chosen, courses } = requirement;
  if (complete) return [];
  const isChosen = chosen !== undefined && (!anyOption || courses.length > 0);
  const open = isChosen ? [children[chosen]] : children;
  return [...needs, ...open.flatMap((child) => needsOf(child, anyOption))];
}

/** Adds courses that would fill the need. Those of a subject do not have to exist. */
function addExamples(need: Need, examples: TakenCourse[], catalogue: Catalogue): void {
  const { subjects, levels } = need.filters[0] ?? {};
  const subject = subjects?.[0];
  const level = subject?.levels?.[0] ?? levels?.[0] ?? 1000;
  let left = need.credits;
  for (let i = 0; left > 0; i++) {
    const listed: CourseCode | undefined = need.courses[i];
    const code = listed ?? `${subject?.subject ?? "ANY"} ${level + examples.length}`;
    const credits = (listed && catalogue.course(listed)?.credits) || catalogue.usualCredits;
    examples.push({ code, credits, status: "planned" });
    left -= credits;
  }
}

/**
 * Language courses that go with another course, and can be taken with several,
 * and transferred credits that stand for any course ("OPT 1XXX").
 */
const REPEATABLE = /^FLS (?:2581|3581|4581|4781)$|XXX$/;

/** In a fixed order, and without second tries of the same course. */
function distinct(taken: TakenCourse[], catalogue: Catalogue) {
  const sorted = taken.toSorted(
    (a, b) =>
      a.status.localeCompare(b.status) || b.credits - a.credits || (a.code < b.code ? -1 : 1),
  );
  const seen = new Set<CourseCode>();
  const counted: TakenCourse[] = [];
  const repeated: TakenCourse[] = [];
  for (const course of sorted) {
    const code = catalogue.course(course.code)?.code ?? course.code;
    // The same course in the other language is a repeat too.
    const key = courseKey(code, catalogue);
    const isRepeat = seen.has(key) && !REPEATABLE.test(code);
    (isRepeat ? repeated : counted).push(course);
    seen.add(key);
  }
  return { counted, repeated };
}

// --- One program ------------------------------------------------------------

type Node = { id: string; part: Part; children: Node[] };

function withIds(part: Part, id: string): Node {
  const parts = "parts" in part ? part.parts : [];
  return { id, part, children: parts.map((child, i) => withIds(child, `${id}/${i}`)) };
}

interface ProgramResult {
  requirement: Requirement;
  /** Credits each course gives here. */
  credits: number[];
  isUsed: boolean[];
}

function evaluateProgram(
  root: Node,
  taken: TakenCourse[],
  catalogue: Catalogue,
  assigned: Readonly<Record<CourseCode, string>>,
): ProgramResult {
  const slots = nodesOf(root).filter((node) => node.part.kind === "slot");
  const keys = taken.map((course) => courseKey(course.code, catalogue));
  const listed = slots.map(
    ({ part }) => new Set((part as Slot).courses.map((code) => courseKey(code, catalogue))),
  );

  const items = taken.map((course, i): Item => {
    const base = { credits: course.credits, isDone: course.status === "done" };
    const pin = slots.findIndex((slot) => slot.id === assigned[course.code]);
    if (pin >= 0) return { ...base, slots: [pin], ranks: [0], isPinned: true };
    const fits: number[] = [];
    const ranks: number[] = [];
    for (const [s, { part }] of slots.entries()) {
      const rank = rankOf(part as Slot, course.code, listed[s].has(keys[i]), catalogue);
      if (rank === null || (course.credits === 0 && part.credits > 0)) continue;
      fits.push(s);
      ranks.push(rank);
    }
    return { ...base, slots: fits, ranks, isPinned: false };
  });

  const useful = new Set(items.flatMap((item) => item.slots).map((s) => slots[s].id));
  const { choice, slotOf } = chooseOptions(root, slots, items, useful);

  const credits = taken.map(() => 0);
  const takenKeys = new Set(keys);

  function report(node: Node): Requirement {
    const { id, part } = node;
    const children = node.children.map(report);
    const own: Requirement = {
      id,
      title: part.title,
      kind: part.kind === "slot" ? "courses" : part.kind === "note" ? "check" : part.kind,
      credits: part.credits,
      done: 0,
      planned: 0,
      complete: true,
      courses: [],
      needs: [],
      children,
    };
    if (part.kind === "slot") return { ...own, ...fill(id, part) };
    if (part.kind === "one") {
      const chosen = choice.get(id) ?? 0;
      const { credits: needed, done, planned, complete, courses } = children[chosen];
      return { ...own, credits: needed, done, planned, complete, courses, chosen };
    }
    const sum = (of: (child: Requirement) => number) =>
      children.reduce((all, child) => all + of(child), 0);
    return {
      ...own,
      credits: sum((child) => child.credits),
      done: sum((child) => child.done),
      planned: sum((child) => child.planned),
      complete: children.every((child) => child.complete),
      courses: children.flatMap((child) => child.courses),
    };
  }

  function fill(id: string, slot: Slot) {
    const position = slots.findIndex((node) => node.id === id);
    const covered = { done: 0, planned: 0 };
    const courses: Requirement["courses"] = [];
    let left = slot.credits;
    // Finished courses come first, so they are counted before planned ones.
    for (const [i, { code, status, credits: worth }] of taken.entries()) {
      if (slotOf[i] !== position) continue;
      credits[i] = Math.min(worth, left);
      covered[status] += credits[i];
      left -= credits[i];
      courses.push({ code, status });
    }
    const complete = slot.credits > 0 ? left === 0 : courses.length > 0;
    return { ...covered, courses, complete, needs: complete ? [] : needsOf(id, slot, left) };
  }

  function needsOf(id: string, { courses, filters }: Slot, left: number): Need[] {
    const untaken = courses.filter((code) => !takenKeys.has(courseKey(code, catalogue)));
    // When all of them went to other requirements, name them still.
    const open = untaken.length > 0 || filters.length > 0 ? untaken : courses;
    const worth = open.map((code) => catalogue.course(code)?.credits ?? catalogue.usualCredits);
    const areAllNeeded =
      open.length > 1 && filters.length === 0 && worth.reduce((a, b) => a + b, 0) === left;
    if (!areAllNeeded) return [{ id, credits: left, courses: open, filters }];
    return open.map((code, i) => ({ id, credits: worth[i], courses: [code], filters }));
  }

  const requirement = report(root);
  return { requirement, credits, isUsed: slotOf.map((s) => s >= 0) };
}

const nodesOf = (node: Node): Node[] => [node, ...node.children.flatMap(nodesOf)];

/** How specific a slot is about a course, or null when it does not take it. */
function rankOf(slot: Slot, code: CourseCode, isListed: boolean, catalogue: Catalogue) {
  if (isListed) return slot.courses.length === 1 ? 6 : 5;
  const ranks = slot.filters.filter((f) => counts(f, code, catalogue)).map(rankOfFilter);
  return ranks.length > 0 ? Math.max(...ranks) : null;
}

function rankOfFilter(filter: CourseFilter): number {
  // Free electives before those where someone has to approve the course.
  if (filter.approval) return 0;
  if (filter.subjects) return filter.levels || filter.subjects.some((s) => s.levels) ? 4 : 3;
  return filter.faculties || filter.levels || filter.except ? 2 : 1;
}

// --- Options ----------------------------------------------------------------

/** The option taken of each `one`, by its id. */
type Choice = ReadonlyMap<string, number>;

function activeSlots(node: Node, choice: Choice, active = new Set<string>()): Set<string> {
  if (node.part.kind === "slot") active.add(node.id);
  const children =
    node.part.kind === "one" ? [node.children[choice.get(node.id) ?? 0]] : node.children;
  for (const child of children) activeSlots(child, choice, active);
  return active;
}

/**
 * With more combinations than this, options are tried one group at a time, which can miss
 * the best of them. Programs have 90 at most, and all of 1000 take some 10 milliseconds.
 */
const MAX_COMBINATIONS = 1000;

/** Picks the options that leave the least to do. */
function chooseOptions(root: Node, slots: Node[], items: Item[], useful: ReadonlySet<string>) {
  function attempt(choice: Choice) {
    const active = activeSlots(root, choice);
    const needs = slots.map(({ id, part }) => (active.has(id) ? part.credits : null));
    const { slotOf, score } = assign(items, needs);
    // The same scale as the score: what is needed counts against an option.
    const needed = needs.reduce<number>((all, need) => all + (need ?? 0), 0);
    return { choice, slotOf, score: score - needed * 1e5 };
  }

  // Options that no course fits are all alike, so the first stands for them.
  const groups = nodesOf(root)
    .filter((node) => node.part.kind === "one")
    .map(({ id, children }) => {
      const fits = (child: Node) => nodesOf(child).some((node) => useful.has(node.id));
      const others = children.filter((child) => !fits(child));
      // An option without credits is one the catalogue only describes ("a minor").
      const idle = children.indexOf(others.find((child) => child.part.credits > 0) ?? others[0]);
      return { id, options: children.flatMap((c, i) => (fits(c) || i === idle ? [i] : [])) };
    })
    .filter(({ options }) => options.length > 0);

  let choices: Choice[] = [new Map(groups.map(({ id, options }) => [id, options[0]]))];
  const combinations = groups.reduce((all, { options }) => all * options.length, 1);
  if (combinations <= MAX_COMBINATIONS) {
    for (const { id, options } of groups) {
      choices = choices.flatMap((c) => options.map((option) => new Map(c).set(id, option)));
    }
  }
  let best = attempt(choices[0]);
  const consider = (choice: Choice) => {
    const result = attempt(choice);
    if (result.score > best.score) best = result;
  };
  for (const other of choices.slice(1)) consider(other);
  if (combinations > MAX_COMBINATIONS) {
    for (const { id, options } of groups) {
      for (const option of options.slice(1)) consider(new Map(best.choice).set(id, option));
    }
  }
  return best;
}
