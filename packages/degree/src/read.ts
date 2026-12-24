/**
 * Turns a program's catalogue rows into a tree of parts whose credits add up.
 *
 * The rows are what the catalogue prints, line by line, so this has to
 * recognise what a reader sees at once: "or" rows, indented details under a
 * row, options to choose from, and the lists of courses at the end of a page.
 */

import type { CourseCode, ProgramRule } from "@uoplan/data/schema";
import type { Catalogue } from "./catalogue.ts";
import { matches } from "./filter.ts";
import type { CourseFilter } from "./filter.ts";
import { readTitle } from "./title.ts";

export interface Program {
  /** Part of the requirement ids, so it has to stay the same: use the slug. */
  id: string;
  title: string;
  rules: ProgramRule[];
}

/** `credits` worth of courses, from a list or matching a filter. */
export interface Slot {
  kind: "slot";
  title: string;
  credits: number;
  courses: CourseCode[];
  filters: CourseFilter[];
}

export type Part =
  | Slot
  /** `all` of the parts, or `one` of them. */
  | { kind: "all" | "one"; title: string; credits: number; parts: Part[] }
  /** Something the student has to check ("The language requirement must be met"). */
  | { kind: "note"; title: string; credits: number };

/** While reading, credits are NaN until something says how many. */
const UNKNOWN = Number.NaN;

/** Credits are multiples of 0.25, which add up exactly. */
const sum = (parts: Part[]) => parts.reduce((total, part) => total + part.credits, 0);

/** Courses printed at the end of a page, for rows that say "from the list of…". */
interface List {
  title: string;
  courses: CourseCode[];
}

export function readProgram(program: Program, catalogue: Catalogue): Part {
  const total = statedCredits(program.title);
  const reader = new Reader(catalogue);
  const [rows, headed] = dropLists(reader.rows(nest(program.rules)));
  const { kept, rest } = splitAt(settleAll(rows, total), total);
  const lists = [...reader.lists, ...[...headed, ...rest].map(listOf)];
  const all = kept.map((part) => complete(useLists(part, lists, catalogue), catalogue));
  const missing = total - sum(all);
  if (missing > 0) all.push(anyCourse(missing));
  return { kind: "all", title: program.title, credits: sum(all), parts: all };
}

const listOf = (part: Part): List => ({ title: part.title, courses: coursesOf(part) });

/** Credits stated or implied by a program's name; NaN when it can be anything. */
export function statedCredits(title: string): number {
  const stated = /\((\d+(?:\.\d+)?)\s*credits?\b/i.exec(title);
  if (stated) return Number(stated[1]);
  const isHonours = /^(?:Joint )?Honours (?:B|Env)|spécialisé/.test(title);
  const isCombined = / (?:and|et) (?:B|Doc|Juris|Lic|Master)|two years|Second Entry/.test(title);
  return isHonours && !isCombined ? 120 : UNKNOWN;
}

function anyCourse(credits: number): Slot {
  return { kind: "slot", title: "", credits, courses: [], filters: [{}] };
}

const REFERS_TO_LIST = /\blists?\b|\blistes?\b|\bgroup\b|\bgroupe\b/i;

class Reader {
  readonly lists: List[] = [];

  constructor(private readonly catalogue: Catalogue) {}

  rows(source: ProgramRule[]): Part[] {
    const rules = source.flatMap(lift);
    const parts: Part[] = [];
    /** Rows of the alternative to the last part, after an "or". */
    let other: Part[] | null = null;
    const closeAlternative = () => {
      if (other?.length) parts.push(either([parts.pop()!, allOf(other)]));
      other = null;
    };
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      const title = rule.title?.trim() ?? "";
      const isWord = !rule.options?.length && !rule.code;
      if (isWord && /^(?:or|ou)$/i.test(title)) {
        closeAlternative();
        if (parts.length > 0) other = [];
        continue;
      }
      if (isWord && /^(?:and|et)$/i.test(title)) continue;
      if (/^excluding\b/i.test(title)) {
        const codes = (rule.options ?? []).flatMap((option) => option.code ?? []);
        exclude(parts.at(-1), codes);
        continue;
      }

      const count = countDetails(rules, i);
      const under = rules.slice(i + 1, i + 1 + count).filter((detail) => !isNote(detail));
      i += count;
      if (count === 0 && isElective(rule) && !rule.indented) i += this.listAfter(rules, i);
      const part = this.row(rule, title, under);

      if (ITEM.test(title)) closeAlternative();
      if (/^or\s/i.test(title) && parts.length > 0) {
        parts.push(either([parts.pop()!, part]));
      } else if (other) {
        other.push(part);
        // The rows after an alternative of the same size are no longer part of it.
        if (!(sum(other) < parts.at(-1)!.credits)) closeAlternative();
      } else {
        parts.push(...overflow(part));
      }
    }
    closeAlternative();
    return joinPathways(parts);
  }

  /** Courses right after an elective row are its list when they end the page or it says so. */
  private listAfter(rules: ProgramRule[], at: number): number {
    let end = at + 1;
    while (rules[end]?.type === "course") end++;
    const count = end - at - 1;
    const title = rules[at].title ?? "";
    if (count < 2 || (end < rules.length && !REFERS_TO_LIST.test(title))) return 0;
    const courses = rules.slice(at + 1, end).flatMap((rule) => rule.code ?? []);
    this.lists.push({ title: end < rules.length ? title : "", courses });
    return count;
  }

  private row(rule: ProgramRule, title: string, under: ProgramRule[]): Part {
    if (rule.code) {
      const credits = rule.credits ?? this.creditsOf(rule.code);
      return { kind: "slot", title, credits, courses: [rule.code], filters: [] };
    }
    const facts = readTitle(title, this.catalogue);
    const credits = facts.credits ?? realCredits(rule.credits, title);
    const options = [...(rule.options ?? []), ...under];

    switch (rule.type) {
      case "options_group":
        return { ...either(this.rows(options)), title, credits };
      case "or_group":
        return either(this.rows(options));
      case "and":
        // "1. 1.0 credit from: Foundations" is a requirement, not a heading.
        if (facts.credits === undefined) {
          const parts = this.rows(options);
          return { kind: "all", title, credits: headingCredits(title) ?? sum(parts), parts };
        }
    }
    const own: Slot = {
      kind: "slot",
      title,
      credits,
      courses: facts.codes.filter((code) => this.catalogue.course(code)),
      filters: [this.filterOf(rule, facts.filter)],
    };
    if (own.courses.length > 0 && own.filters[0].approval && !/includ/i.test(title)) {
      own.filters = [];
    }
    return options.length > 0 ? choose(own, this.rows(options)) : own;
  }

  private creditsOf(code: CourseCode): number {
    return this.catalogue.course(code)?.credits ?? this.catalogue.usualCredits;
  }

  private filterOf(rule: ProgramRule, said: CourseFilter): CourseFilter {
    const filter = { ...said };
    const except = [...new Set([...(rule.except ?? []), ...(said.except ?? [])])];
    const subjects = rule.subjects?.filter(
      ({ subject }) =>
        !except.includes(subject) &&
        this.catalogue.isSubject(subject) &&
        // Not when only a course is named: "may include ISAP 1000".
        !(
          rule.title?.includes(`${subject} `) && !said.subjects?.some((s) => s.subject === subject)
        ),
    );
    if (except.length > 0) filter.except = except;
    if (subjects?.length) {
      filter.subjects = subjects;
      if (subjects.some((s) => s.levels)) delete filter.levels;
    }
    if (rule.levels) filter.levels = rule.levels;
    if (rule.faculty && !filter.faculties) {
      const faculties = readTitle(`Faculty of ${rule.faculty}`, this.catalogue).filter.faculties;
      if (faculties) filter.faculties = faculties;
    }
    const isLimited = filter.subjects || filter.except || filter.faculties;
    if (isLimited || rule.type === "free_elective") delete filter.approval;
    return filter;
  }
}

/** "a." or "b)" at the start. */
const LETTER = /^[a-z][.)]\s/;
const ITEM = /^\d+\.(?!\d)/;
const PATHWAY = /\bpathway\b|\bfocus:?$|^option \d/i;

const isNote = (rule: ProgramRule) => /^\W*(?:note|see)\b/i.test(rule.title ?? "");

/**
 * Rows that are the choices or details of a plain row: indented under it, or
 * after a numbered one and before the next number.
 */
function countDetails(rules: ProgramRule[], at: number): number {
  const rule = rules[at];
  if (rule.options?.length || !isElective(rule) || isNote(rule)) return 0;
  const isNumbered = ITEM.test(rule.title ?? "");
  const next = rules.slice(at + 1).find((other) => !isNote(other));
  if (/^or\b/i.test(next?.title ?? "") || (rule.indented && !isNumbered)) return 0;
  let end = at + 1;
  while (rules[end] && (isNumbered ? !ITEM.test(rules[end].title ?? "") : rules[end].indented))
    end++;
  return end - at - 1;
}

/** Puts the numbered and lettered headings after "A. Credits in the major" inside it. */
function nest(rules: ProgramRule[]): ProgramRule[] {
  const nested: ProgramRule[] = [];
  for (const rule of rules) {
    const heading = nested.at(-1);
    const isInner = ITEM.test(rule.title ?? "") || LETTER.test(rule.title ?? "");
    if (rule.type === "and" && isInner && heading?.type === "and") {
      nested[nested.length - 1] = { ...heading, options: [...(heading.options ?? []), rule] };
    } else {
      nested.push(rule);
    }
  }
  return nested;
}

/**
 * Takes out the rows that were put in a group only because they are printed
 * after it: the next numbered items, and what follows an "or".
 */
function lift(rule: ProgramRule): ProgramRule[] {
  const { options = [], title = "" } = rule;
  const last = options.at(-1);
  if (rule.type === "or_group" && last?.title === "Alternative") {
    const or: ProgramRule = { type: "section", title: "or" };
    return [...options.slice(0, -1), or, ...(last.options ?? [])].flatMap(lift);
  }
  if (rule.type !== "and" || !(ITEM.test(title) || LETTER.test(title))) return [rule];
  const next = options.findIndex((option) => ITEM.test(option.title ?? ""));
  if (next < 0) return [rule];
  return [{ ...rule, options: options.slice(0, next) }, ...options.slice(next)];
}

/** "A. Credits Included in the Major CGPA (13.5 credits)" */
function headingCredits(title: string): number | undefined {
  const stated = /(\d+(?:\.\d+)?) ?(?:course )?(?:credits?|units?)\b|\((\d+\.\d)\)$/i.exec(title);
  return stated ? Number(stated[1] ?? stated[2]) : undefined;
}

const isElective = (rule: ProgramRule) => rule.type.endsWith("elective");

/** A course number or the number of the row, scraped as credits. */
function realCredits(credits = UNKNOWN, title: string): number {
  const isInTitle = new RegExp(`(?<![\\d.])${credits}(?!\\d)`).test(title);
  const isWrong = credits >= 1000 || (isInTitle && !/credit|unit|crédit/i.test(title));
  return isWrong || Number(/^\d+/.exec(title)?.[0]) === credits ? UNKNOWN : credits;
}

function exclude(part: Part | undefined, codes: CourseCode[]) {
  if (part?.kind !== "slot") return;
  for (const filter of part.filters) filter.except = [...(filter.except ?? []), ...codes];
}

function allOf(parts: Part[], title = ""): Part {
  return parts.length === 1 && !title
    ? parts[0]
    : { kind: "all", title, credits: sum(parts), parts };
}

const isSlot = (part: Part): part is Slot => part.kind === "slot";

function either(choices: Part[]): Part {
  // "A", "or B", "or C" are read one after the other.
  const parts = choices.flatMap((part) => (part.kind === "one" && !part.title ? part.parts : part));
  if (parts.length === 0) return { kind: "note", title: "", credits: 0 };
  if (parts.length === 1) return parts[0];
  const [first] = parts;
  // "A or B" of the same size is one slot that takes either.
  if (
    parts.every(isSlot) &&
    parts.every((p) => p.credits === first.credits || !(p.credits > 0)) &&
    !parts.some((p) => p.filters.length > 0 && p.credits > 0)
  ) {
    return merge(parts, first);
  }
  return { kind: "one", title: "", credits: first.credits, parts };
}

/** One slot that takes the courses of all of them. */
function merge(slots: Slot[], { title, credits }: { title: string; credits: number }): Slot {
  const filters = slots.flatMap((slot) => slot.filters);
  const exact = filters.filter((filter) => !filter.approval);
  return {
    kind: "slot",
    title,
    credits,
    courses: [...new Set(slots.flatMap((slot) => slot.courses))],
    filters: exact.length > 0 || slots.some((s) => s.courses.length > 0) ? exact : filters,
  };
}

/** "3 units from:" with rows under it: they are all needed, or choices, or details. */
function choose(own: Slot, parts: Part[]): Part {
  const { title, credits } = own;
  const total = sum(parts);
  const isDetailed = parts.every((part) => isSlot(part) && part.courses.length === 0);
  const hasChoices = parts.some((part) => !isSlot(part) || part.courses.length > 1);
  if (total === credits && (hasChoices || isDetailed || credits === 0)) {
    return { kind: "all", title, credits, parts };
  }
  if (parts.some((part) => !isSlot(part)) && parts.every((part) => part.credits === credits)) {
    return { kind: "one", title, credits, parts };
  }
  if (isDetailed && total < credits) {
    // "9 units, including: 3 units of A", or "39 units" with "or 9 units and a minor" under it.
    if (!/includ|consist|compris|follow/i.test(title)) return own;
    const rest: Slot = { ...own, title: "", credits: credits - total };
    return { kind: "all", title, credits, parts: [...parts, rest] };
  }
  return merge(parts.flatMap(slotsOf), own);
}

/**
 * The rows after "Option 2" were put in it, up to the next heading. Those past
 * the size of the options come after them.
 */
function overflow(part: Part): Part[] {
  const last = part.kind === "one" ? part.parts.at(-1) : undefined;
  if (part.kind !== "one" || last?.kind !== "all") return [part];
  const { kept, rest } = splitAt(last.parts, part.credits);
  if (rest.length === 0) return [part];
  return [{ ...part, parts: [...part.parts.slice(0, -1), { ...last, parts: kept }] }, ...rest];
}

function slotsOf(part: Part): Slot[] {
  if (part.kind === "note") return [];
  return isSlot(part) ? [part] : part.parts.flatMap(slotsOf);
}

const coursesOf = (part: Part) => slotsOf(part).flatMap((slot) => slot.courses);

/** "a) Thesis pathway", "b) Course pathway" and "Option 1", "Option 2" are alternatives. */
function joinPathways(parts: Part[]): Part[] {
  const joined: Part[] = [];
  let open: Part[] | null = null;
  for (const part of parts) {
    if (!PATHWAY.test(part.title)) {
      open = null;
      joined.push(part);
    } else if (open) {
      open.push(part);
    } else {
      open = [part];
      joined.push({ kind: "one", title: "", credits: part.credits, parts: open });
    }
  }
  // An options group holds only these, and is a choice already.
  if (joined.length === 1 && open) return open;
  return joined;
}

/** Takes away the headings that only hold lists for other rows to refer to. */
function dropLists(parts: Part[]): [kept: Part[], lists: Part[]] {
  const hasCredits = (part: Part) => part.kind === "all" && !!headingCredits(part.title);
  const isPlain = (part: Part) => part.kind === "all" && slotsOf(part).every((s) => !s.filters[0]);
  const lastElective = parts.findLastIndex((part) => !isPlain(part));
  const isList = (part: Part, i: number): boolean => {
    if (part.kind !== "all" || hasCredits(part)) return false;
    if (/^list/i.test(part.title)) return true;
    // Next to "Requirements (12.0 credits)", a heading without credits or numbered rows.
    if (parts.some(hasCredits)) return !part.parts.some((child) => /^\d/.test(child.title));
    return (
      lastElective >= 0 &&
      i > lastElective &&
      !/compulsory|required|obligatoire|\byears?\b|\bterm\b|\blevel\b/i.test(part.title)
    );
  };
  return [parts.filter((p, i) => !isList(p, i)), parts.filter(isList)];
}

// --- Credits ----------------------------------------------------------------

/** Gives `total` out to the parts whose credits are not known. */
function settleAll(parts: Part[], total: number): Part[] {
  const isOpen = (part: Part): boolean =>
    Number.isNaN(part.credits) &&
    (part.kind !== "all" || part.parts.length === 0 || part.parts.every(isOpen));
  const settled = parts.map((part) => (isOpen(part) ? part : settle(part, UNKNOWN)));
  const open = settled.filter(isOpen);
  if (open.length === 0) return settled;
  const left = total - sum(settled.filter((part) => !isOpen(part)));
  const taker =
    open.find((part) => /sufficient|free elective/i.test(part.title)) ??
    open.find((part) => /requirements? (?:of|from|for|as stated)|electives?\b/i.test(part.title)) ??
    open.find((part) => part.kind !== "slot") ??
    open.find((part) => !/requirement/i.test(part.title));
  return settled.map((part) =>
    isOpen(part) ? settle(part, part === taker && left > 0 ? left : 0) : part,
  );
}

function settle(part: Part, given: number): Part {
  if (part.kind === "note") return part;
  const credits = Number.isNaN(part.credits) ? given : part.credits;
  if (isSlot(part)) {
    const isNote = Number.isNaN(part.credits) && !(given > 0);
    return isNote ? { kind: "note", title: part.title, credits: 0 } : { ...part, credits };
  }
  if (part.kind === "all") {
    const parts = settleAll(part.parts, credits);
    return { ...part, parts, credits: sum(parts) };
  }
  const parts = part.parts.map((option) => settle(option, credits));
  return { ...part, parts, credits: parts[0]?.credits ?? 0 };
}

/** Splits after the row where the program is full. What follows are lists of courses. */
function splitAt(parts: Part[], total: number): { kept: Part[]; rest: Part[] } {
  const kept: Part[] = [];
  let left = total;
  for (const [i, part] of parts.entries()) {
    if (left === 0) return { kept, rest: parts.slice(i) };
    if (part.kind === "all" && part.credits > left) {
      const inner = splitAt(part.parts, left);
      if (inner.rest.length === 0) break;
      kept.push({ ...part, parts: inner.kept, credits: left });
      return { kept, rest: [...inner.rest, ...parts.slice(i + 1)] };
    }
    kept.push(part);
    left -= part.credits;
  }
  return { kept: parts, rest: [] };
}

/** "9 units from the list of optional courses" takes the courses of that list. */
function useLists(part: Part, lists: List[], catalogue: Catalogue): Part {
  if (part.kind === "note") return part;
  if (!isSlot(part)) {
    return { ...part, parts: part.parts.map((p) => useLists(p, lists, catalogue)) };
  }
  if (part.filters.length === 0 || !(REFERS_TO_LIST.test(part.title) || isTechnical(part))) {
    return part;
  }
  const named = lists.filter(({ title }) => title && part.title.includes(title.split(" - ")[0]));
  const courses = (named.length > 0 ? named : lists)
    .flatMap((list) => list.courses)
    .filter((code) => part.filters.some((filter) => matches(filter, code, catalogue)));
  return courses.length > 0 ? { ...part, courses: [...new Set(courses)], filters: [] } : part;
}

const isTechnical = (slot: Slot) => /technical elective/i.test(slot.title);

/**
 * Some lists are shorter than the credits asked for, because rows are missing
 * from the data. Something else then has to count, but only a person can say what.
 */
function complete(part: Part, catalogue: Catalogue): Part {
  if (part.kind === "note") return part;
  if (!isSlot(part)) return { ...part, parts: part.parts.map((p) => complete(p, catalogue)) };
  const listed = part.courses.map(
    (code) => catalogue.course(code)?.credits ?? catalogue.usualCredits,
  );
  const isShort = part.filters.length === 0 && listed.reduce((a, b) => a + b, 0) < part.credits;
  return isShort ? { ...part, filters: [{ approval: true }] } : part;
}
