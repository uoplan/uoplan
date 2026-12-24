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
import { joinPathways, joinProfiles } from "./pathways.ts";
import { mendProgram } from "./rows.ts";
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
  filters: CourseFilter[];
}

export function readProgram(program: Program, catalogue: Catalogue): Part {
  const total = statedCredits(program.title);
  const reader = new Reader(catalogue);
  const parts = reader.rows(nest(mendProgram(program.rules)));
  const [sections, tails] = splitTails(joinProfiles(parts));
  const [rows, headed] = dropLists(sections);
  // What comes after a stated total is lists, not another way through the program.
  const ways = total > 0 ? rows : joinPathways(rows);
  const { kept, rest } = splitAt(settleAll(ways, total), total);
  const lists = [...reader.lists, ...[...tails, ...headed, ...rest].map(listOf)];
  const read = kept.map((part) => complete(useLists(part, lists, catalogue), catalogue));
  const missing = total - sum(read);
  const all = missing > 0 ? fill(read, missing) : read;
  if (sum(all) === 0) {
    // Only "The following courses are accepted as science optional units:" is known.
    for (const { courses } of reader.lists) {
      all.push({ kind: "note", title: courses.join(", "), credits: 0 });
    }
  }
  return { kind: "all", title: program.title, credits: sum(all), parts: all };
}

const listOf = (part: Part): List => ({
  title: part.title.replace(/:$/, ""),
  courses: slotsOf(part).flatMap((slot) => slot.courses),
  filters: slotsOf(part).flatMap((slot) => slot.filters),
});

/** Credits stated or implied by a program's name; NaN when it can be anything. */
export function statedCredits(title: string): number {
  const stated = /\((\d+(?:\.\d+)?)\s*credits?\b/i.exec(title);
  if (stated) return Number(stated[1]);
  const isHonours = /^(?:Joint )?Honours (?:B|Env)|spécialisé/.test(title);
  const isCombined = / (?:and|et) (?:B|Doc|Juris|Lic|Master|Formation)|two years|Second Entry/.test(
    title,
  );
  return isHonours && !isCombined ? 120 : UNKNOWN;
}

/** Any course, for the credits that are missing: "Sufficient free electives", or a row of its own. */
function fill(parts: Part[], credits: number): Part[] {
  const any = (title: string): Slot => ({
    kind: "slot",
    title,
    credits,
    courses: [],
    filters: [{}],
  });
  const isRest = (part: Part) => part.kind === "note" && SUFFICIENT.test(part.title);
  for (const [i, part] of parts.entries()) {
    if (isRest(part)) return parts.with(i, any(part.title));
    if (part.kind === "all" && part.parts.some(isRest)) {
      const filled = fill(part.parts, credits);
      return parts.with(i, { ...part, credits: sum(filled), parts: filled });
    }
  }
  return [...parts, any("")];
}

const SUFFICIENT = /sufficient|free elective/i;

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
      if (other?.length) {
        const before = parts.pop()!;
        parts.push(either([before, fromLonger(allOf(other), before.credits)]));
      }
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
      if (isWord && isNote(rule)) {
        parts.push({ kind: "note", title, credits: 0 });
        continue;
      }
      if (/^excluding\b/i.test(title)) {
        const codes = (rule.options ?? []).flatMap((option) => option.code ?? []);
        exclude(parts.at(-1), codes);
        continue;
      }

      const count = countDetails(rules, i);
      const under = rules.slice(i + 1, i + 1 + count).filter((detail) => !isNote(detail));
      i += count;
      // Sometimes only the first course of the list is indented.
      const isOpen = count === 0 || (count === 1 && under[0]?.type === "course");
      if (isOpen && isElective(rule) && !rule.indented) i += this.listAfter(rules, i, rule);
      const part = this.row(rule, title, under);

      if (/^or\s/i.test(title) && parts.length > 0 && parts.at(-1)!.kind !== "note") {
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
    return joinNamed(parts);
  }

  /** Courses right after an elective row are its list when they end the page or it says so. */
  private listAfter(rules: ProgramRule[], at: number, asking: ProgramRule): number {
    let end = at + 1;
    while (rules[end]?.type === "course") end++;
    const count = end - at - 1;
    const title = asking.title ?? "";
    const isEnd = end === rules.length;
    // Three courses after "Internship" are not a list.
    const isAsking = count > 4 || !!asking.credits || /^\d|\bcours|elective|crédit/i.test(title);
    if (count < 2 || !(REFERS_TO_LIST.test(title) || (isEnd && isAsking))) return 0;
    // Two courses can also be the next rows of the program.
    if (count === 2 && !(isEnd && asking.credits)) return 0;
    const courses = rules.slice(at + 1, end).flatMap((rule) => rule.code ?? []);
    this.lists.push({ title: end < rules.length ? title : "", courses, filters: [] });
    return count;
  }

  private row(rule: ProgramRule, title: string, under: ProgramRule[]): Part {
    if (rule.code) {
      const credits = rule.credits ?? this.creditsOf(rule.code);
      return { kind: "slot", title, credits, courses: [rule.code], filters: [] };
    }
    const facts = readTitle(title, this.catalogue);
    // "3 units in each of the following categories" is worth 12, which its row knows.
    const isPerPart = /\bin (?:each|two|three|four) of\b/i.test(title);
    const credits =
      isPerPart && rule.credits! % facts.credits! === 0
        ? rule.credits!
        : (facts.credits ?? rule.credits ?? UNKNOWN);
    const options = [...(rule.options ?? []), ...under];

    switch (rule.type) {
      case "options_group":
        // The options are missing from the data.
        if (options.length === 0) break;
        return { ...either(this.rows(options).map((o) => fromLonger(o, credits))), title, credits };
      case "or_group":
        return either(this.rows(options));
      case "and":
        return this.section(title, options);
    }
    const own: Slot = {
      kind: "slot",
      title,
      credits,
      courses: facts.codes.filter((code) => this.catalogue.course(code)),
      filters: [this.filterOf(rule, facts.filter)],
    };
    const [said] = own.filters;
    if (own.courses.length > 0 && said.approval && !said.levels && !/includ/i.test(title)) {
      own.filters = [];
    }
    const choices = this.rows(options).filter((part) => part.kind !== "note");
    return choices.length > 0 ? choose(own, choices) : own;
  }

  private section(title: string, rules: ProgramRule[]): Part {
    const parts = this.rows(rules);
    const credits = headingCredits(title) ?? sum(parts);
    // "Optional courses: 3 Units" with two courses under it.
    return fromLonger({ kind: "all", title, credits, parts }, credits);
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

const LIST = /^(?:list|courses offered by)\b/i;
/** "a.", "b)" or "ii." at the start. */
const LETTER = /^(?:[a-z]|i{2,3}|iv)[.)](?:\s|\d)/;
const ITEM = /^\d+(?:\.(?!\d)| ?[a-z][.)]\s)/;
const PATHWAY = /\bpathway\b|\bfocus:?$|^honours .* stream$|^option \d/i;

const isNote = (rule: ProgramRule) => /^\W*(?:note|see)\b/i.test(rule.title ?? "");

/**
 * Rows that are the choices or details of a plain row: indented under it, or
 * after a numbered one and before the next number.
 */
function countDetails(rules: ProgramRule[], at: number): number {
  const rule = rules[at];
  if (rule.options?.length || !isElective(rule) || isNote(rule)) return 0;
  const isItem = ITEM.test(rule.title ?? "");
  // "and one from:" inside a list of choices
  if (rule.indented && /\bfrom:$/i.test(rule.title ?? "")) {
    const end = rules.findIndex((other, i) => i > at && !other.code);
    return (end < 0 ? rules.length : end) - at - 1;
  }
  const isNumbered = isItem || LETTER.test(rule.title ?? "");
  /** The next "2." ends "1.", and the next "b." or "2." ends "a.". */
  const isNext = ({ title = "" }: ProgramRule) =>
    ITEM.test(title) || (!isItem && LETTER.test(title));
  if (rule.indented && !isNumbered) return 0;
  let end = at + 1;
  while (rules[end] && (isNumbered ? !isNext(rules[end]) : rules[end].indented)) end++;
  return end - at - 1;
}

/** Puts "a. Foundations" and "b. Core" inside the "A. Credits in the major" before them. */
function nest(rules: ProgramRule[]): ProgramRule[] {
  const nested: ProgramRule[] = [];
  for (const rule of rules) {
    const heading = nested.at(-1);
    const isInner = rule.type === "and" && LETTER.test(rule.title ?? "");
    if (isInner && heading?.type === "and") {
      nested[nested.length - 1] = { ...heading, options: [...(heading.options ?? []), rule] };
    } else {
      nested.push(rule);
    }
  }
  return nested;
}

/** An "or" with all the rows after it as the alternative, which is too many. */
function lift(rule: ProgramRule): ProgramRule[] {
  const { options = [] } = rule;
  const last = options.at(-1);
  if (rule.type !== "or_group" || last?.title !== "Alternative") return [rule];
  const or: ProgramRule = { type: "section", title: "or" };
  return [...options.slice(0, -1), or, ...(last.options ?? [])].flatMap(lift);
}

/** "A. Credits Included in the Major CGPA (13.5 credits)" */
function headingCredits(title: string): number | undefined {
  // "List A (minimum of 12 units)" is longer than that.
  if (LIST.test(title)) return undefined;
  const stated = /(\d+(?:\.\d+)?) ?(?:course )?(?:credits?|units?)\b|\((\d+\.\d)\)$/i.exec(title);
  return stated ? Number(stated[1] ?? stated[2]) : undefined;
}

const isElective = (rule: ProgramRule) => rule.type.endsWith("elective") || rule.type === "pick";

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
/** One course, and no choice. */
const isCourse = (part: Part) =>
  isSlot(part) && part.courses.length === 1 && part.filters.length === 0;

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
  return {
    kind: "slot",
    title,
    credits,
    courses: [...new Set(slots.flatMap((slot) => slot.courses))],
    filters,
  };
}

/** "3 units from:" with rows under it: they are all needed, or choices, or details. */
function choose(own: Slot, parts: Part[]): Part {
  const { title, credits } = own;
  const total = sum(parts);
  const isDetailed = parts.every((part) => isSlot(part) && part.courses.length === 0);
  // "2. Music Theory:" does not say how many credits, but what is under it does.
  const isWhole = total === credits || (Number.isNaN(credits) && total > 0);
  if (isWhole && (credits === 0 || !parts.every(isCourse))) {
    return { kind: "all", title, credits: total, parts };
  }
  const isOptions =
    parts.some((part) => !isSlot(part)) &&
    parts.every((part) => part.credits > 0 && part.credits <= credits);
  if (isOptions && parts.some((part) => part.credits === credits)) {
    return { kind: "one", title, credits, parts };
  }
  if (isDetailed && total < credits) {
    // "9 units, including: 3 units of A", or "39 units" with "or 9 units and a minor" under it.
    if (!/includ|consist|compris|follow/i.test(title)) return own;
    const rest: Slot = { ...own, title: "", credits: credits - total };
    return { kind: "all", title, credits, parts: [...parts, rest] };
  }
  const { levels, except = [] } = own.filters[0] ?? {};
  const merged = merge(parts.flatMap(slotsOf), own);
  return {
    ...merged,
    // "any course in physics (PHY), excluding PHY 3902", which is one of the rows
    courses: [...new Set([...own.courses, ...merged.courses])].filter((c) => !except.includes(c)),
    filters: merged.filters.map((filter) => ({
      ...filter,
      // "6 units at the 3000-4000 level in Indigenous Studies (EAS) or Languages (ILA)"
      ...(levels && !filter.levels && !filter.subjects?.some((s) => s.levels) && { levels }),
      ...(except.length > 0 && { except: [...new Set([...(filter.except ?? []), ...except])] }),
    })),
  };
}

/**
 * The rows after "Option 2" were put in it, up to the next heading, and lists
 * of courses in "Civil Law (33 units)". Those past its size come after it.
 */
function overflow(part: Part): Part[] {
  if (part.kind === "all" && headingCredits(part.title)) {
    const { kept, rest } = splitAt(part.parts, headingCredits(part.title)!);
    return [{ ...part, parts: kept }, ...rest];
  }
  const last = part.kind === "one" ? part.parts.at(-1) : undefined;
  if (part.kind !== "one" || last?.kind !== "all") return [part];
  const { kept, rest } = splitAt(last.parts, part.credits);
  if (rest.length === 0) return [part];
  return [{ ...part, parts: [...part.parts.slice(0, -1), { ...last, parts: kept }] }, ...rest];
}

/** "12 units: Option 1" with six courses under it: any four of them. */
function fromLonger(option: Part, credits: number): Part {
  const isLonger =
    !LIST.test(option.title) &&
    "parts" in option &&
    option.parts.every(isCourse) &&
    sum(option.parts) > credits;
  return isLonger ? merge(slotsOf(option), { title: option.title, credits }) : option;
}

function slotsOf(part: Part): Slot[] {
  if (part.kind === "note") return [];
  return isSlot(part) ? [part] : part.parts.flatMap(slotsOf);
}

/** "a) Thesis pathway", "b) Course pathway" and "Option 1", "Option 2" are alternatives. */
function joinNamed(parts: Part[]): Part[] {
  const joined: Part[] = [];
  let open: Part[] | null = null;
  for (const part of parts) {
    if (part.kind === "note" || !PATHWAY.test(part.title)) {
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

/** Lists of courses whose heading is lost are printed as the last rows of a section. */
function splitTails(parts: Part[]): [kept: Part[], lists: Part[]] {
  const lists: Part[] = [];
  const kept = parts.map((part) => {
    if (part.kind !== "all") return part;
    const from = tailOf(part.title, part.parts);
    if (from === part.parts.length) return part;
    lists.push(allOf(part.parts.slice(from)));
    const rows = part.parts.slice(0, from);
    return { ...part, credits: sum(rows), parts: rows };
  });
  return [kept, lists];
}

/** Where the list at the end of a section starts. */
function tailOf(title: string, rows: Part[]): number {
  // A thesis ends a program.
  if (THESIS.test(title) && sum(rows.slice(1)) > MOST_WITH_THESIS) return 1;
  // Required courses are not among the optional ones.
  const from = rows.findLastIndex((row) => !isCourse(row)) + 1;
  return OPTIONAL.test(title) && from > 0 ? from : rows.length;
}

const OPTIONAL = /^(?:optional courses|cours (?:optionnel|d.option))/i;
const THESIS = /^(?:major )?(?:thesis|research (?:paper|project)|project)(?:$|:)/i;
const MOST_WITH_THESIS = 12;

/** Headings that are requirements, also at the end of a page. */
const NEEDED =
  /compulsory|required|obligatoire|\b(?:years?|terms?|level|thesis|paper|projects?|seminars?|field|placements?|internship|practicum)\b/i;

/** Takes away the headings that only hold lists for other rows to refer to. */
function dropLists(parts: Part[]): [kept: Part[], lists: Part[]] {
  const hasCredits = (part: Part) => part.kind === "all" && !!headingCredits(part.title);
  const isPlain = (part: Part) =>
    part.kind === "all" && slotsOf(part).every((s) => isCourse(s) || Number.isNaN(s.credits));
  const lastElective = parts.findLastIndex((part) => !isPlain(part));
  const asked = parts.flatMap(slotsOf).map((slot) => slot.title.toLowerCase());
  /** "3 units from the International Law group" or "from the list of computing electives" */
  const isNamed = (title: string) => {
    const name = title.toLowerCase().replace(/:$/, "");
    return (
      !!name && asked.some((t) => t.includes(`${name} group`) || t.includes(`list of ${name}`))
    );
  };
  const firstHeaded = parts.findIndex(hasCredits);
  /** Each pathway repeats the lists that it refers to. */
  const isAgain = (part: Part) =>
    !NEEDED.test(part.title) &&
    slotsOf(part).length > 3 &&
    parts.some((p) => p !== part && !!p.title && p.title === part.title);
  const isList = (part: Part, i: number): boolean => {
    if (part.kind !== "all" || part.credits === 0) return false;
    // "List A" can also be a requirement: "3 units from".
    if (LIST.test(part.title)) return !part.parts.some((child) => /^\d/.test(child.title));
    if (hasCredits(part)) return false;
    if (isPlain(part) && (isNamed(part.title) || isAgain(part))) return true;
    // After "Requirements (12.0 credits)", a heading without credits or numbered rows.
    if (firstHeaded >= 0) {
      return i > firstHeaded && !part.parts.some((child) => /^\d/.test(child.title));
    }
    return lastElective >= 0 && i > lastElective && !NEEDED.test(part.title);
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
    open.find((part) => SUFFICIENT.test(part.title)) ??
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
    if (left === 0) {
      // "The language requirement must be met" comes last and has no credits.
      const isFree = (other: Part) =>
        other.credits === 0 && !("parts" in other && other.parts.length === 0);
      const after = parts.slice(i);
      return {
        kept: [...kept, ...after.filter(isFree)],
        rest: after.filter((other) => !isFree(other)),
      };
    }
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
  const isAlso = / or from the lists?\b/i.test(part.title) && !part.filters[0].approval;
  const named = lists.filter(
    ({ title }) => title && part.title.toLowerCase().includes(title.toLowerCase().split(" - ")[0]),
  );
  const used = named.length > 0 ? named : lists;
  const courses = used
    .flatMap((list) => list.courses)
    .filter((code) => isAlso || part.filters.some((filter) => matches(filter, code, catalogue)));
  if (courses.length === 0) return part;
  // "in Indigenous Studies (EAS) or from the list of optional courses"
  const filters = isAlso ? part.filters : named.flatMap((list) => list.filters);
  return { ...part, courses: [...new Set(courses)], filters };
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
