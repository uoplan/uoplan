/**
 * Turns a program's catalogue rows into a tree of parts whose credits add up.
 *
 * The rows are what the catalogue prints, line by line, so this has to
 * recognise what a reader sees at once: "or" rows, indented details under a
 * row, options to choose from, and the lists of courses at the end of a page.
 */

import type { CourseCode, ProgramRule } from "@uoplan/data/schema";
import { subjectOf } from "./catalogue.ts";
import type { Catalogue } from "./catalogue.ts";
import {
  complete,
  fill,
  headingCredits,
  settleAll,
  splitAt,
  splitMinimums,
  statedCredits,
} from "./credits.ts";
import type { CourseFilter } from "./filter.ts";
import type { List } from "./lists.ts";
import { allOf, either, isCourse, isSlot, LIST, merge, slotsOf, sum, UNKNOWN } from "./parts.ts";
import type { Part, Slot } from "./parts.ts";
import { joinPathways, joinProfiles } from "./pathways.ts";
import { lift, mendProgram } from "./rows.ts";
import { dropLists, listOf, REFERS_TO_LIST, splitTails, useLists } from "./tails.ts";
import { readTitle } from "./title.ts";
import type { TitleFacts } from "./title.ts";

export interface Program {
  /** Part of the requirement ids, so it has to stay the same: use the slug. */
  id: string;
  title: string;
  rules: ProgramRule[];
}

export function readProgram(program: Program, catalogue: Catalogue): Part {
  const total = statedCredits(program.title);
  const reader = new Reader(catalogue);
  const isApart = (rule: ProgramRule) => rule.type === "and" && !!rule.title?.startsWith("List: ");
  reader.learn(program.rules.filter(isApart));
  const own = program.rules.filter((rule) => !isApart(rule));
  const parts = reader.rows(nest(mendProgram(own)));
  const [sections, tails] = splitTails(joinProfiles(parts));
  const [rows, headed] = keepMissing(sections, total);
  // What comes after a stated total is lists, not another way through the program.
  const ways = total > 0 ? rows : joinPathways(rows);
  const { kept, rest } = splitAt(settleAll(ways, total), total);
  const lists = [...reader.lists, ...[...tails, ...headed, ...rest].map(listOf)];
  const read = kept.map((part) =>
    complete(splitMinimums(useLists(part, lists, catalogue), catalogue), catalogue),
  );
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

/** Without the lists, but a heading as long as what is missing then is a requirement. */
function keepMissing(sections: Part[], total: number): [kept: Part[], lists: Part[]] {
  const [kept, lists] = dropLists(sections);
  const missing = total - sum(settleAll(kept, total));
  const needed = missing > 0 ? lists.filter((part) => part.credits === missing) : [];
  if (needed.length !== 1 || LIST.test(needed[0].title)) return [kept, lists];
  const isKept = (part: Part) => kept.includes(part) || part === needed[0];
  return [sections.filter(isKept), lists.filter((part) => part !== needed[0])];
}

class Reader {
  readonly lists: List[] = [];
  /** Those with a name, which the page prints apart from its programs. */
  private known: List[] = [];

  constructor(private readonly catalogue: Catalogue) {}

  /** Lists name each other: "chosen from the Science Faculty Electives list above". */
  learn(rules: ProgramRule[]) {
    // Science Geography is in Science Faculty Electives, and those are in Advanced ones.
    for (let round = 0; round < 3; round++) this.known = rules.flatMap((rule) => this.list(rule));
  }

  private list({ title = "", options = [] }: ProgramRule, isPart = false): List[] {
    const parts = options.filter((option) => option.type === "and");
    // Courses after "GERM, ITAL or SPAN at the 3000-level" are choices too, not that row's list.
    const [codes, others] = [options.filter((o) => o.code), options.filter((o) => !o.code)];
    const name = title.replace(/^List: /, "");
    const { courses, filters } = listOf(allOf(this.rows([...codes, ...others]), title));
    const limited = filters.filter((filter) => !filter.approval && Object.keys(filter).length > 0);
    const list: List = { title: name, courses, filters: limited, isPart };
    return [list, ...parts.flatMap((part) => this.list(part, true))];
  }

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
      if (isOpen && isElective(rule) && !rule.indented) {
        const end = rules.findIndex((other, at) => at > i && !other.code);
        const after = rules.slice(i + 1, end < 0 ? rules.length : end);
        if (count === 0 && ENDS_IN_FROM.test(title) && after.length > 1) {
          under.push(...after);
          i += after.length;
        } else {
          i += this.listAfter(rules, i, rule);
        }
      }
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
    const isOneSubject =
      new Set(rules.slice(at + 1, end).map((r) => subjectOf(r.code!))).size === 1;
    // An option in commerce asks its seven courses after "15 elective course units".
    if (/^\d+ elective course units$/i.test(title) && isOneSubject && count < 10) return 0;
    if (count < 2 || !(REFERS_TO_LIST.test(title) || (isEnd && isAsking))) return 0;
    // Two courses can also be the next rows of the program.
    if (count === 2 && !(isEnd && asking.credits && REFERS_TO_LIST.test(title))) return 0;
    const courses = rules.slice(at + 1, end).flatMap((rule) => rule.code ?? []);
    this.lists.push({ title: end < rules.length ? title : "", courses, filters: [] });
    return count;
  }

  private row(rule: ProgramRule, title: string, under: ProgramRule[]): Part {
    if (rule.code) {
      const credits = rule.credits ?? this.creditsOf(rule.code);
      return { kind: "slot", title, credits, courses: [rule.code], filters: [] };
    }
    // "in Music History and Musicology selected from:" has its own list under it.
    const hasList = /\bfrom:$/i.test(title) && (rule.options?.length ?? 0) + under.length > 0;
    const facts = readTitle(title, this.catalogue, hasList ? [] : this.known);
    // "3 units in each of the following categories" is worth 12, which its row knows.
    const isPerPart = /\bin (?:each|two|three|four) of\b/i.test(title);
    const credits =
      isPerPart && rule.credits! % facts.credits! === 0
        ? rule.credits!
        : (facts.credits ?? rule.credits ?? UNKNOWN);
    const isSingle = Number.isNaN(credits) && /^(?:1 course|at least one)\b/i.test(title);
    const options = [...(rule.options ?? []), ...under].filter(
      // Read from the title, less well than here.
      (option) => rule.type !== "pick" || !/^Any [A-Z]{3,4}$/.test(option.title ?? ""),
    );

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
    const filters = this.filtersOf(rule, facts);
    const [first] = options;
    const worth = isSingle && first?.code ? (first.credits ?? this.creditsOf(first.code)) : credits;
    const own: Slot = { kind: "slot", title, credits: worth, courses: facts.courses, filters };
    const choices = this.rows(options).filter((part) => part.kind !== "note");
    const listed = facts.minimums.findIndex((minimum) => minimum.isList);
    if (listed >= 0 && choices.length > 0) {
      // "2.0 credits in history seminars, with at least 0.5 credit from:"
      const from = {
        ...facts.minimums[listed],
        ...merge(choices.flatMap(slotsOf), own),
        title: "",
      };
      own.minimums = facts.minimums.with(listed, {
        ...from,
        credits: facts.minimums[listed].credits,
      });
      return own;
    }
    if (facts.minimums.length > 0) own.minimums = facts.minimums;
    // "in Italian (ITA) or LCM 1101", with LCM 1101 also under the row
    const isPicked = rule.type === "pick" && filters.some((f) => f.subjects ?? f.faculties);
    return choices.length > 0
      ? choose(own, choices, facts.isOpen || isPicked || OR_LIST.test(title))
      : own;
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

  /** What the row says, or else what was found in it when it was scraped. */
  private filtersOf(rule: ProgramRule, said: TitleFacts): CourseFilter[] {
    const [first, ...others] = said.filters;
    if (!first || others.length > 0 || said.isFree) return said.filters;
    const filter = { ...first };
    const except = [...new Set([...(rule.except ?? []), ...(first.except ?? [])])];
    if (except.length > 0) filter.except = except;
    if (!first.subjects && !first.faculties) {
      // Not when only a course is named: "may include ISAP 1000".
      const isNamed = (subject: string) => rule.title?.includes(`${subject} `);
      const subjects = rule.subjects?.filter(
        ({ subject }) =>
          !except.includes(subject) && this.catalogue.isSubject(subject) && !isNamed(subject),
      );
      if (subjects?.length) filter.subjects = subjects;
      if (rule.faculty) {
        const [named] = readTitle(`Faculty of ${rule.faculty}`, this.catalogue).filters;
        if (named?.faculties) filter.faculties = named.faculties;
      }
    }
    // "3 units in CSI" with its levels in the data
    const isSame = (subjects: { subject: string }[]) =>
      subjects.map((s) => s.subject).join() === first.subjects?.map((s) => s.subject).join();
    const isLevelled = filter.levels ?? (said.minimums.length > 0 ? [] : undefined);
    if (!isLevelled && rule.subjects && isSame(rule.subjects)) filter.subjects = rule.subjects;
    const hasLevels = isLevelled ?? filter.subjects?.some((s) => s.levels);
    if (rule.levels && !hasLevels) filter.levels = rule.levels;
    const isLimited = filter.subjects ?? filter.faculties ?? filter.except;
    if (isLimited || rule.type === "free_elective") delete filter.approval;
    return [filter];
  }
}

/** "in mathematics (MAT) or statistics (STA), or from the following list:" */
const OR_LIST = /\bor from the following list ?:$/i;
const ENDS_IN_FROM = /\b(?:from|parmi) ?:$|^at least one of ?:$/i;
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

const isElective = (rule: ProgramRule) => rule.type.endsWith("elective") || rule.type === "pick";

function exclude(part: Part | undefined, codes: CourseCode[]) {
  if (part?.kind !== "slot") return;
  for (const filter of part.filters) filter.except = [...(filter.except ?? []), ...codes];
}

/** "5.5 credits in History including: a. 1.0 credit at the 1000-level" */
function inherit(part: Part, own: Slot): Part {
  if (!isSlot(part) || part.filters.length === 0) return part;
  const { subjects, levels } = own.filters.length === 1 ? own.filters[0] : {};
  const isOnlyLevels = (filter: CourseFilter) => Object.keys(filter).join() === "levels";
  // "1.5 credits in ARTH at the 4000-level collectively satisfying: a. 0.5 credit in ARTH"
  const isSame = (filter: CourseFilter) =>
    !filter.levels && JSON.stringify(filter.subjects) === JSON.stringify(subjects);
  if (levels && part.courses.length === 0 && part.filters.every(isSame)) {
    return { ...part, filters: part.filters.map((filter) => ({ ...filter, levels })) };
  }
  if (!subjects || !part.filters.every(isOnlyLevels)) return part;
  return { ...part, filters: part.filters.map((filter) => ({ ...filter, subjects })) };
}

/** "3 units from:" with rows under it: they are all needed, or choices, or details. */
function choose(own: Slot, inner: Part[], isOpen = false): Part {
  const parts = inner.map((part) => inherit(part, own));
  const { title, credits } = own;
  const total = sum(parts);
  const isDetailed =
    /\bsatisfying:$/i.test(title) ||
    parts.every((part) => isSlot(part) && part.courses.length === 0);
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
    if (!/includ|consist|compris|follow|satisfying:$/i.test(title)) return own;
    const rest: Slot = { ...own, title: "", credits: credits - total };
    return { kind: "all", title, credits, parts: [...parts, rest] };
  }
  const { levels, except = [] } = own.filters[0] ?? {};
  // "2.0 credits in PHIL, which may include:"
  const merged = merge([...(isOpen ? [own] : []), ...parts.flatMap(slotsOf)], own);
  return {
    ...merged,
    ...(own.minimums && { minimums: own.minimums }),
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
