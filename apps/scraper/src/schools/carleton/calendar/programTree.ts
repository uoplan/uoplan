/**
 * Puts the rows of a program's table in each other, as a reader does: courses under
 * "1. 2.0 credits in:", what is under "a." and "b.", and the choices around an "or".
 */

import type { ProgramRequirement } from "../../../catalogue/schema.ts";
import { fillItems } from "./programItems.ts";
import { parseStatedCredits, readRule, subjectNamed } from "./parseRule.ts";
import type { Row, RowCourse } from "./programRows.ts";
import { ITEM } from "./programRows.ts";

type Rule = ProgramRequirement;

export interface TreeOptions {
  /** The program's title, to keep only the rows of its own policy stream. */
  title: string;
  knownSubjects?: ReadonlySet<string>;
  /** Called with rules that were kept only as text. */
  onUnread?: (text: string) => void;
}

/** "7.a.", which "b." follows at the same level. */
const LETTERED_ITEM = /^\d+\s*[.)]?\s*a[.)]\s/;
const MARKER = /^\(?([a-z]|[ivx]+)[.)]\s/;
const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"];
const OR = /^or\b\s*:?\s*(\(.*\))?$/i;
const AND = /^and:?$/i;
/** "and one from:", "0.5 credits in: Foundations", but not "0.5 credit in PSCI". */
const ASKS =
  /(?:\bcredits?\b|\bone\b).*(?:\b(?:from|in|of|or)\s*:?|:)$|\bcredits?\s+(?:from|in)\s*:/i;
export const NOTE = /^\W*(?:please note|notes?\b)/i;
const ADVICE = /\b(?:encouraged|recommended)\b/i;
/** Says more about the rows around it: "(See Note 1, below)", "Must include 0.5 credit in…" */
const REMARK = /^\*?\(?see note|^\((?!or\b)[^)]*\)$|^(?:must|at least|at most) /i;
const SECTION = /^[A-F]\.\s.*(?:credits?|requirements?)\b/i;
/** Also with a small letter, where only a heading can be meant. */
const ADDITIONAL = /^[a-f]\.\s+additional requirements$/i;
const PATH = /\b(?:pathway|focus|stream)\b/i;
const STREAM = /^for the policy stream in (.+?):?$/i;
/** "0.5 credit in COMP", "a. 1.0 credit in…" */
const OWN_CREDITS = /^(?:and\s+)?(?:[a-z][.)]\s+)?\d+(?:\.\d+)?\s+credits?\b/i;
/** "Requirements (4.0 credits):", "B. Non-Science Sequence (4.0 credits included in the Major)" */
const SIZED = /^[^\d]*\(\d+(?:\.\d+)?\s+credits?\b[^()]*\):?$/i;
/** "1) Transnationalism in the Arts", inside "3. 7.5 credits in the Specialization" */
const CATEGORY = /^\d+\)\s(?!.*\bcredits?\b)/i;
const CONCENTRATION = /^and for the concentration in\b/i;
const SUBSTITUTES = /\bmay be substituted\b/i;
const EXCLUDING = /^excluding\b/i;

export const note = (text: string): Rule => ({
  type: "elective",
  // The word tells who reads the rules that this is not a requirement.
  title: `Note: ${text.replace(/^\W*(?:notes?\s*:|(?:please )?note that)\s*/i, "")}`,
});

const codesOf = (row: Row) => row.courses.map((c) => c.map((x) => x.code).join("/")).join(" & ");

/** Rows in words, for tables that explain and do not ask. */
export const noteOf = (text: string, rows: Row[]): Rule => note(inWords(text, rows));

function inWords(text: string, rows: Row[]): string {
  let all = text || rows[0].prose;
  if (!text) rows = rows.slice(1);
  for (const row of rows) {
    if (row.prose) all += /[:.]$/.test(all) ? ` ${row.prose}` : `; ${row.prose}`;
    else all += /\d$/.test(all) ? `, ${codesOf(row)}` : ` ${codesOf(row)}`;
  }
  return all;
}

/** A course that does not say so is worth half a credit. */
function creditsOf(rule: Rule): number {
  if (rule.credits !== undefined) return rule.credits;
  if (rule.type === "course") return 0.5;
  if (rule.type === "or_group") return creditsOf(rule.options![0]);
  if (rule.type === "and") return sum(rule.options ?? []);
  return Number.NaN;
}

const sum = (rules: Rule[]) => rules.reduce((total, rule) => total + creditsOf(rule), 0);

/** Never undefined, so that nothing has to take the fields out again. */
const group = (title: string, credits: number | undefined, options: Rule[]): Rule => ({
  type: "group",
  title,
  ...(credits !== undefined && { credits }),
  options,
});

const all = (options: Rule[]): Rule =>
  options.length === 1 ? options[0] : { type: "and", options };

function any(options: Rule[]): Rule {
  const flat = options.flatMap((o) => (o.type === "or_group" ? (o.options ?? []) : [o]));
  const credits = creditsOf(flat[0]);
  return { type: "or_group", title: "or", ...(credits > 0 && { credits }), options: flat };
}

const indent = (rule: Rule): Rule => ({ ...rule, indented: true });

class TreeReader {
  private readonly options: TreeOptions;

  constructor(options: TreeOptions) {
    this.options = options;
  }

  /** Sections, items and notes; the sections are still rows of their own. */
  rules(rows: Row[]): Rule[] {
    const rules: Rule[] = [];
    let rest = this.ownStream(rows);
    while (rest.length > 0) {
      const [row] = rest;
      let end = 1;
      if (CONCENTRATION.test(row.prose)) {
        while (rest[end] && !SECTION.test(rest[end].prose)) end++;
        const ways = split(rest.slice(0, end), ({ prose }) => CONCENTRATION.test(prose));
        rules.push(
          any(
            ways.map(([header, ...own]) => ({
              type: "and",
              title: header.prose.replace(/^and /i, ""),
              options: this.rules(own).map(indent),
            })),
          ),
        );
      } else if (isSection(row)) {
        const last = rules.at(-1);
        // "(9.0 credits included in the Major CGPA)" on its own row
        if (row.prose.startsWith("(") && last?.type === "section") last.title += ` ${row.prose}`;
        // "c. Additional Requirements" after "B." is no part of it.
        else
          rules.push({ type: "section", title: row.prose[0].toUpperCase() + row.prose.slice(1) });
      } else if (NOTE.test(row.prose)) {
        // "Note that the following courses have…" is followed by them.
        const isLabel = /^\W*notes?\W*$/i.test(row.prose);
        while (rest[end]?.prose && isLabel && !isSection(rest[end])) end++;
        if (/:$|\bfollowing\b/i.test(rest[end - 1].prose)) end = countCourses(rest, end);
        rules.push(noteOf(row.prose, rest.slice(1, end)));
      } else if (row.prose && (ITEM.test(row.prose) || asks(rest, 0) || MARKER.test(row.prose))) {
        end = this.endOfItem(rest);
        rules.push(...this.item(row, rest.slice(1, end)));
      } else {
        // Rows that belong to nothing: lists of courses at the end of a page.
        while (rest[end] && !ITEM.test(rest[end].prose) && !isSection(rest[end])) {
          if (asks(rest, end) || NOTE.test(rest[end].prose)) break;
          end++;
        }
        rules.push(...this.sequence(rest.slice(0, end), {}));
      }
      rest = rest.slice(end);
    }
    return rules;
  }

  /** Programs that share a table say which of its rows are whose. */
  private ownStream(rows: Row[]): Row[] {
    let isOwn = true;
    return rows.filter((row) => {
      const stream = STREAM.exec(row.prose)?.[1];
      if (stream) isOwn = this.options.title.includes(stream);
      else if (ITEM.test(row.prose) || SECTION.test(row.prose)) isOwn = true;
      // "Concentration in Computing Theory and Numerical Methods", in the program of that name
      const isName =
        /^concentration in\b/i.test(row.prose) && this.options.title.includes(row.prose);
      return isOwn && !stream && !isName;
    });
  }

  /** Everything up to the next number, section or note belongs to a numbered row. */
  private endOfItem(rows: Row[]): number {
    const [header] = rows;
    const isNumbered = ITEM.test(header.prose);
    const letters = LETTERED_ITEM.test(header.prose) || MARKER.test(header.prose);
    let end = 1;
    for (; end < rows.length; end++) {
      const row = rows[end];
      const { prose } = row;
      if (!prose) continue;
      const isCategory = /^\d+\./.test(header.prose) && CATEGORY.test(prose);
      if (isCategory) continue;
      if (ITEM.test(prose) || NOTE.test(prose)) break;
      if (isSection(row) && !(isNumbered && header.prose.includes(prose))) break;
      if (letters && MARKER.test(prose) && !/^\(?i[.)]/.test(prose)) break;
      if (isNumbered || row.isIndented) {
        // "2.0 credits in PSCI" and, without a number, "4.0 credits in electives"
        const isDone = !row.isIndented && end === 1 && !header.prose.endsWith(":");
        if (!(isDone && /^\d/.test(prose))) continue;
      }
      if (!OR.test(prose)) break;
    }
    return end;
  }

  private item(header: Row, rows: Row[]): Rule[] {
    const notes: Rule[] = [];
    const own: Row[] = [];
    let title = header.prose;
    for (let i = 0; i < rows.length; i++) {
      const { prose } = rows[i];
      if (REMARK.test(prose) && !asks(rows, i)) {
        title += ` ${prose}`;
      } else if (ADVICE.test(prose) && prose.endsWith(":")) {
        const end = countCourses(rows, i + 1);
        notes.push(noteOf(prose, rows.slice(i + 1, end)));
        i = end - 1;
      } else {
        own.push(rows[i]);
      }
    }
    if (SUBSTITUTES.test(title)) return [{ type: "elective", title: inWords(title, own) }];
    if (/\brecommended:$/i.test(title)) return [this.leaf(title, header), noteOf(title, own)];
    if (own.length === 0) return [this.leaf(title, header), ...notes];
    return [this.block({ ...header, prose: title }, own), ...notes];
  }

  /** A row with others under it. */
  private block(header: Row, rows: Row[], subject?: string): Rule {
    const { prose: title } = header;
    const stated = header.credits ?? parseStatedCredits(title);
    const context = {
      title,
      credits: stated,
      subject: subjectNamed(title, this.options.knownSubjects) ?? subject,
    };
    const options = [...this.choiceInHeader(title), ...this.body(rows, context)].map(indent);
    const credits = stated ?? (options.every((o) => creditsOf(o) >= 0) ? sum(options) : undefined);
    const [only] = options;
    const isOneChoice = options.length === 1 && only.type === "or_group" && stated !== undefined;
    // "2.0 credits from:" and then only a choice between a pathway and another
    if (isOneChoice && only.options!.every((o) => creditsOf(o) === stated)) {
      return group(title, stated, only.options!);
    }
    const isWhole = (o: Rule) => o.type === "and" && creditsOf(o) === stated;
    const others = options.filter((o) => !isWhole(o));
    if (others.length < options.length && stated !== undefined && sum(others) > stated) {
      // "1.5 credits from:" a list, or three courses that go together
      const list = indent(
        group(`${stated.toFixed(1)} ${stated > 1 ? "credits" : "credit"} from:`, stated, others),
      );
      return group(title, stated, [list, ...options.filter(isWhole)]);
    }
    // "2. Music Theory:" and "a. Thesis pathway:" only say what is under them.
    if (stated === undefined && (ITEM.test(title) || PATH.test(title)) && options.length > 1) {
      return { type: "and", title, options };
    }
    return group(title, credits, options);
  }

  /** "1.5 credits from 4000-level MAAE, AERO or MECH, or" is followed by more choices. */
  private choiceInHeader(title: string): Rule[] {
    const choice = /\b(?:from|in):?\s+(\S.*?),?\s+or:?$/i.exec(title)?.[1];
    return choice ? [this.leaf(choice)] : [];
  }

  private body(rows: Row[], context: Context): Rule[] {
    return this.paths(rows) ?? this.marked(rows, context) ?? this.sequence(rows, context);
  }

  /** "Ecology focus:" … "or" "Microbiology focus:" … */
  private paths(rows: Row[]): Rule[] | undefined {
    const isPath = (row: Row) => /\bfocus:?$/i.test(row.prose) && !MARKER.test(row.prose);
    if (!rows[0] || !isPath(rows[0])) return undefined;
    return [any(split(rows, isPath).map(([header, ...own]) => this.path(header, own)))];
  }

  private path(header: Row, rows: Row[]): Rule {
    const own = OR.test(rows.at(-1)?.prose ?? "") ? rows.slice(0, -1) : rows;
    const options = this.body(own, {}).map(indent);
    return { type: "and", title: header.prose, options };
  }

  /** "a." … "b." …, which are all needed unless it says that they are choices. */
  private marked(rows: Row[], context: Context): Rule[] | undefined {
    const first = rows.findIndex((row) => /^\(?[ai][.)]\s/.test(row.prose));
    if (first < 0 || rows.slice(0, first).some((row) => row.prose && !REMARK.test(row.prose))) {
      return undefined;
    }
    const letter = markerOf(rows[first])!;
    let expected = letter;
    // "or" and a new "a." start another way to do the whole.
    const ways: { title?: string; blocks: { rows: Row[]; isOr: boolean }[] }[] = [{ blocks: [] }];
    for (const row of rows.slice(first)) {
      const blocks = ways.at(-1)!.blocks;
      const before = blocks.at(-1)?.rows;
      const isOr = !!before && before.length > 0 && OR_ROW(before.at(-1)!);
      const marker = markerOf(row);
      if (marker && marker === letter && isOr) {
        ways.push({ title: before.pop()!.prose, blocks: [{ rows: [row], isOr: false }] });
        expected = next(letter);
      } else if (marker && isExpected(marker, expected, letter)) {
        if (isOr) before.pop();
        blocks.push({ rows: [row], isOr });
        expected = next(marker);
      } else {
        before!.push(row);
      }
    }
    const subject = context.subject;
    const lead = rows.slice(0, first).flatMap((row) => this.courses(row, true));
    const [one, ...others] = ways.map((way) => {
      const rules = way.blocks.map(({ rows: [header, ...own] }) =>
        own.length > 0
          ? this.block(header, own, subject)
          : (this.compound(header.prose.replace(MARKER, "")) ??
            this.leaf(header.prose, header, subject)),
      );
      const isChoice =
        way.blocks.some((block) => block.isOr) ||
        (rules.length > 1 && rules.every((rule) => PATH.test(rule.title ?? ""))) ||
        this.areChoices(rules, context);
      return isChoice ? [any(rules)] : rules;
    });
    // "a. Foundations", "b. Globalization" with courses that anyone can choose from
    const areLists = one.every((rule) => rule.type === "group" && statesNone(rule));
    if (areLists && context.credits !== undefined && sum(one) !== context.credits) {
      return one.flatMap((rule) => rule.options ?? []);
    }
    if (others.length === 0) return [...lead, ...one];
    return [any([one, ...others].map((rules) => all(rules.map(indent))))];
  }

  /** "2.0 credits satisfied by either:" and rows worth 2.0 credits each. */
  private areChoices(rules: Rule[], { title = "", credits }: Context): boolean {
    if (rules.length < 2 || credits === undefined) return false;
    return (
      /\beither\b|\bfrom:?$/i.test(title) && rules.every((rule) => creditsOf(rule) === credits)
    );
  }

  /** Courses and rules one after the other, with "or" and "and" between them. */
  private sequence(rows: Row[], context: Context): Rule[] {
    const ways: Way[] = [{ rules: [] }];
    /** The list that is open: "and 0.5 credit from:" */
    let open: Rule[] | undefined;
    /** How many rules the row above gave. */
    let last = 0;
    const isFrom = !/\bin\s*:|\bin$/i.test(context.title ?? "in:");
    for (const [i, row] of rows.entries()) {
      const { prose } = row;
      const way = ways.at(-1)!;
      const target = open ?? way.rules;
      const before = target.length;
      if (/^(?:and\b|&)/i.test(prose)) way.isTied = true;
      if (!prose) {
        const found = this.courses(row, isFrom);
        const isStart =
          row.isOr &&
          !open &&
          /^and\b/i.test(rows[i + 1]?.prose ?? "") &&
          sum(way.rules) === context.credits;
        if (isStart) {
          // "MATH 2100", "or MATH 3107", "and 0.5 credit from:"
          ways.push({ rules: found });
        } else if (row.isAnd && isFrom && before > 0) {
          target.push(...this.pair([target.pop()!, ...found], row));
        } else if (row.isOr && before > 0) {
          const count = replacedBy(target, sum(found), last, isFrom ? context.credits : undefined);
          target.push(any([all(target.splice(-count).map(indent)), all(found)]));
          last = 1;
          continue;
        } else {
          target.push(...found);
        }
      } else if (OR.test(prose)) {
        if (way.rules.length > 0) ways.push({ rules: [] });
        open = undefined;
      } else if (AND.test(prose)) {
        open = undefined;
      } else if (EXCLUDING.test(prose)) {
        open = [];
        way.rules.push(group(prose, undefined, open));
      } else if (asks(rows, i) || (isLabel(prose) && isCourses(rows[i + 1]))) {
        open = [...this.choiceInHeader(prose)];
        const credits = row.credits ?? parseStatedCredits(prose.replace(/^(?:and|or)\s+/i, ""));
        way.rules.push(group(prose, credits, open));
      } else {
        // "4000-level COMP" is one more choice of an open list, "0.5 credit in COMP" is not.
        if (OWN_CREDITS.test(prose)) open = undefined;
        (open ?? way.rules).push(this.compound(prose) ?? this.leaf(prose, row, context.subject));
      }
      last = Math.max(target.length - before, 1);
    }
    const known = ways
      .filter((way) => way.rules.length > 0)
      .map((way) => ({ ...way, rules: way.rules.map(withCredits).map(indent) }));
    return joinWays(known, context.credits, isFrom);
  }

  private courses(row: Row, isFrom: boolean): Rule[] {
    const rules = row.courses.map((alternatives): Rule => {
      const options = alternatives.map((course) => courseRule(course, row));
      return options.length === 1 ? options[0] : any(options);
    });
    const [, word, more] = ASIDE.exec(row.title ?? "") ?? [];
    if (more && rules.length === 1) {
      const leaf = withDefault(this.leaf(more), creditsOf(rules[0]));
      if (/or$/i.test(word)) return [any([rules[0], leaf])];
      rules.push(leaf);
    }
    // Two halves that go together count as one choice of a list.
    return isFrom && rules.length > 1 ? this.pair(rules, row) : rules;
  }

  private pair(rules: Rule[], { title = "" }: Row): Rule[] {
    const grade = /\((with an average grade of [^)]+)\)/i.exec(title)?.[1];
    return [{ ...all(rules), ...(grade && { title: grade }) }];
  }

  /** "PHYS 4907 plus 0.5 credit 4000-level PHYS", "BUSI 1003 [0.5] & 0.5 credit in BUSI" */
  private compound(prose: string): Rule | undefined {
    const text = prose
      .replace(/^or\s+/i, "")
      .replace(/[,;]?\s+or$|,$/i, "")
      // "Methods: SOCI 2000 plus one of SOCI 2001 or SOCI 2004"
      .replace(/^[A-Z][a-z]+: (?=[A-Z]{3,4} \d{4})/, "");
    const [, one, other] = /^\(([^()]+)\) or \(([^()]+)\)$/.exec(text) ?? [];
    if (one)
      return any([this.compound(one) ?? this.leaf(one), this.compound(other) ?? this.leaf(other)]);
    if (!/^\(?[A-Z]{3,4} \d{4}\b/.test(text)) return undefined;
    const parts = text.split(
      /\s+(?:plus|and|&)\s+(?=(?:an? )?(?:additional )?\[?\d|one of\b|\(?[A-Z]{3,4} \d{4})/,
    );
    if (parts.length < 2 && !/^[A-Z]{3,4} \d{4} \[[\d.]+\]$/.test(text)) return undefined;
    const options = parts.map((part) => {
      const courses = [
        ...part.matchAll(/\b([A-Z]{3,4} \d{4}[A-Z]?)\b(?:[^[\]]{0,60}?\[(\d\.\d+)\])?/g),
      ];
      if (/^(?:an? )?(?:additional )?\[?\d/.test(part) || courses.length === 0)
        return this.leaf(part);
      const rules = courses.map((m) =>
        courseRule({ code: m[1], credits: m[2] ? Number(m[2]) : undefined }),
      );
      return rules.length === 1 ? rules[0] : any(rules);
    });
    return all(options.map(indent));
  }

  private leaf(prose: string, row?: Row, subject?: string): Rule {
    const { requirement, parsed } = readRule(
      prose,
      row?.credits,
      this.options.knownSubjects,
      subject,
    );
    if (!parsed) this.options.onUnread?.(prose);
    return requirement;
  }
}

interface Context {
  title?: string;
  credits?: number;
  /** What "1.0 credit at the 3000-level" is about, from the row above it. */
  subject?: string;
}

/** What is between two rows that say "or". */
interface Way {
  rules: Rule[];
  /** Has an "and", so that its rules are all needed. */
  isTied?: true;
}

const statesNone = (rule: Rule) => parseStatedCredits(rule.title ?? "") === undefined;

/** "ECON 1001", "ECON 1002", "or FYSM 1003 [1.0]": the course is instead of the two before it. */
function replacedBy(rules: Rule[], credits: number, last: number, total?: number): number {
  let count = Math.min(last, rules.length);
  const isPool = total !== undefined && sum(rules) !== total;
  while (!isPool && count < rules.length && sum(rules.slice(-count)) < credits) count++;
  return sum(rules.slice(-count)) === credits ? count : last;
}

/** What a course's title says after it: "Seminar in Science (or approved courses outside…)" */
const ASIDE =
  /\((and\/or|or|and) ((?!equivalent|higher|approved substitute|.*\b[A-Z]{3,4} \d{4}|.*\bonly applicable\b)[^()]+)\)$/i;

const withDefault = (rule: Rule, credits: number): Rule => ({ credits, ...rule });

const OR_ROW = (row: Row) => OR.test(row.prose);

const markerOf = (row: Row) => MARKER.exec(row.prose)?.[1];

function next(marker: string): string {
  const roman = ROMAN.indexOf(marker);
  if (roman >= 0 && marker !== "i") return ROMAN[roman + 1];
  return marker === "i" ? "ii" : String.fromCodePoint(marker.codePointAt(0)! + 1);
}

/** Letters are sometimes skipped or printed twice. An "i." under "a." is not one. */
function isExpected(marker: string, expected: string, first: string): boolean {
  if (marker === expected) return true;
  if (first === "i") return false;
  if (expected === "ii") return marker === "j";
  return marker.length === 1 && !ROMAN.includes(marker) && marker >= expected;
}

function isSection({ prose, isHeading, isIndented, credits }: Row): boolean {
  if (isIndented || !prose || OR.test(prose) || AND.test(prose)) return false;
  if ((SECTION.test(prose) && !MARKER.test(prose)) || ADDITIONAL.test(prose)) return true;
  if (SIZED.test(prose) && !MARKER.test(prose)) return true;
  // "4) International Migration" is a heading, "4. 0.5 credit in History" is a rule.
  const isRule =
    (credits !== undefined || /credit|must|requirement/i.test(prose)) &&
    (ITEM.test(prose) || MARKER.test(prose));
  return isHeading && !isRule && !NOTE.test(prose) && !ASKS.test(prose);
}

const isCourses = (row: Row | undefined) => !!row && row.courses.length > 0;

function countCourses(rows: Row[], from: number): number {
  let end = from;
  while (isCourses(rows[end])) end++;
  return end;
}

/** Whether a row in words is about the courses under it. */
function asks(rows: Row[], at: number): boolean {
  const { prose } = rows[at];
  if (!ASKS.test(prose)) return /\bcompletion of:?$/i.test(prose) && isCourses(rows[at + 1]);
  const isChoice = !!rows[at + 1]?.prose && !/^\d(?!000)|^and\b/i.test(rows[at + 1].prose);
  return (
    isCourses(rows[at + 1]) || (isChoice && isCourses(rows[at + 2]) && !OR.test(rows[at + 1].prose))
  );
}

/** "Journalism Publications", not "MATH at the 2000-level". */
const isLabel = (prose: string) =>
  !/level|^or\b|\b[A-Z]{3,4}\b(?! \d)/.test(prose) || prose.endsWith("list below:");

function split(rows: Row[], isStart: (row: Row) => boolean): Row[][] {
  const parts: Row[][] = [];
  for (const row of rows) {
    if (isStart(row) || parts.length === 0) parts.push([row]);
    else parts.at(-1)!.push(row);
  }
  return parts;
}

const courseRule = ({ code, credits }: RowCourse, row?: Row): Rule => ({
  ...((credits ?? row?.credits) !== undefined && { credits: credits ?? row?.credits }),
  type: "course",
  code,
});

function withCredits(rule: Rule): Rule {
  const isOne = rule.type === "group" && /\bone (?:from|of)\b/i.test(rule.title ?? "");
  if (!isOne || rule.credits !== undefined || !rule.options?.length) return rule;
  return { ...rule, credits: creditsOf(rule.options[0]), options: rule.options.map(indent) };
}

/** Whether an "or" divides everything around it depends on what the sides are worth. */
function joinWays(ways: Way[], credits: number | undefined, isFrom: boolean): Rule[] {
  // "ENSC 4901", "or", "GEOM 4005", "and 0.5 credit…": the first is instead of the second only.
  const at = ways.findIndex(({ rules }, i) => {
    const after = ways[i + 1];
    const isShort = credits !== undefined && sum(rules) < credits;
    return isShort && after?.isTied && sum(after.rules) === credits && rules.length === 1;
  });
  if (at >= 0) {
    const [{ rules }] = ways.splice(at, 1);
    ways[at].rules[0] = indent(any([...rules, ways[at].rules[0]]));
  }
  if (ways.length < 2) return ways.flatMap((way) => way.rules);
  const total = credits ?? sum(ways[0].rules);
  // "1.5 credits in:" "Free electives", "or" …, and "MATH 1007", "& MATH at the 2000-level"
  for (const { rules, isTied } of ways) {
    const at = rules.findIndex((rule) => Number.isNaN(creditsOf(rule)));
    const missing = total - sum(rules.toSpliced(at, 1));
    if (at >= 0 && missing > 0 && (isTied || rules.length === 1)) {
      rules[at] = { ...rules[at], credits: missing };
    }
  }
  const isWhole = ways.every(({ rules }) => sum(rules) === total);
  const alternatives = ways.map(({ rules }) => all(rules));
  if (isWhole) return credits === undefined ? [any(alternatives)] : alternatives;
  if (isFrom) return ways.flatMap(({ rules, isTied }) => (isTied ? all(rules) : rules));
  // "A, B, C or D": only C and D are alternatives.
  return ways
    .map(({ rules }) => rules)
    .reduce((joined, [first, ...rest]) => [
      ...joined.slice(0, -1),
      any([joined.at(-1)!, first]),
      ...rest,
    ]);
}

export const readTree = (rows: Row[], options: TreeOptions): Rule[] =>
  fillItems(new TreeReader(options).rules(rows));
