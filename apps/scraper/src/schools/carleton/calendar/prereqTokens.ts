/** Cuts a sentence about Carleton prerequisites into courses, phrases and the words that join them. */

import type { CoursePrereqNode } from "../../../catalogue/schema.ts";
import { anyCase } from "./anyCase.ts";
import { readPhrase } from "./prereqPhrase.ts";
import { SAME_TERM, SAME_TERM_LIST, withSameTerm } from "./prereqSameTerm.ts";

/** How loosely a word joins: "or" < ", or" < ", plus" < "; or". */
export type Level = 0 | 1 | 2 | 3;

export type Token =
  /** `choice`: "one of A and B" or "(A or B)", which "and" does not cut in two. */
  | { type: "node"; node: CoursePrereqNode; choice?: boolean }
  /** A comma or semicolon alone has no `word`; `numbered` when "ii)" follows. */
  | { type: "join"; word?: "and" | "or"; level: Level; numbered: boolean }
  /** "one of", "any two of" or "0.5 credit from", before a list of courses. */
  | { type: "pick"; courses: number; credits?: number; text: string }
  /** Brackets behind something: "(or ECON 1000)" is another way to meet it. */
  | { type: "instead"; node: CoursePrereqNode };

const CODE = String.raw`[A-Z]{3,4}(?:\s?/\s?[A-Z]{3,4})*\s?\d{4}(?!\d|[- ]level)`;
const COURSE = new RegExp(`^${CODE}`);
const NUMBER = String.raw`\(?(?:i{1,3}|iv|v|[1-9])\)|[1-9]\.(?=\s)`;
const AMOUNT = String.raw`(?:(?:an?|at least|minimum|minimum of|total of)\s+)*\d+(?:\.\d+)?\s+credits?`;
const YEAR = String.raw`(?:first|second|third|fourth|[1-4](?:st|nd|rd|th))\s*-?\s*`;

/**
 * What a condition can begin with. After "and", "or" or a comma, anything else is still part of
 * the phrase before: "third-year standing in Law or Philosophy".
 */
const BEGINNINGS = [
  AMOUNT,
  String.raw`(?:any|one|two|at least one)\s+(?:two\s+)?(?:of|from)\b`,
  String.raw`(?:${YEAR}(?:or|and)\s+)?${YEAR}year\s+(?:\S+\s+){0,3}(?:standing|status)`,
  String.raw`(?:an?|any|one|at least one)\s+(?:(?:\d000|${YEAR}year|introductory)\b.*?|[A-Z]{4}\s+)?courses?\b`,
  String.raw`(?:students\s+with|(?:at\s+least|good|honours)\s+(?:\S+\s+)?standing)\b`,
  String.raw`(?:an?\s+)?(?:Ontario\s+)?(?:grade[- ]1\d|4U)`,
  String.raw`(?:(?!and\b|or\b)[^\s,;.()]+\s+){0,3}(?:permission|approval)\b`,
  String.raw`(?:written\s+)?(?:acceptance|agreement)\b`,
  String.raw`(?:an?\s+|the\s+)?(?:[A-Z]{4}\s+)?equivalents?\b`,
  String.raw`(?:an?\s+)?(?:(?:minimum|overall|major|law|history|combined|cumulative|\d+\.\d+)\s+)*(?:C?GPA|grade point average)\b`,
  String.raw`(?:an?\s+)?minimum\s+(?:of\s+)?(?:\S+\s+){0,3}(?:C?GPA|average)\b`,
  String.raw`(?:an?\s+)?(?:overall\s+average|faculty supervisor|topic and mode|proposal|placement|audition|knowledge|ability|approved)\b`,
  String.raw`(?:(?:satisfactory|successful)\s+)?completion\b`,
  String.raw`(?:normally\s+)?(?:registration|registered|enrol\w*|admission|restricted|eligib\w*|selection|open\s+to|A- or higher)\b`,
]
  .map(anyCase)
  .join("|");
const START = new RegExp(
  String.raw`^\(*(?:${NUMBER})?\s*\(*(?:${SAME_TERM_LIST}\s*)?(?:(?:either|both)\s+)?(?:${CODE}|${BEGINNINGS})`,
);

const JOIN = new RegExp(String.raw`^\s*([,;]?)\s*(?:(and|or|plus)\b(?!-))?\s*(${NUMBER})?\s*`, "i");
const PICK = new RegExp(
  anyCase(
    String.raw`^(?:(?:at least |any )?(one|two|three) (?:of|from)(?: the following)?(?: courses)?|(${AMOUNT}) (?:from|in|of))(?: either)?:?\s*`,
  ) + String.raw`(?=\(*${CODE})`,
);
const COUNTS: Record<string, number> = { one: 1, two: 2, three: 3 };
/** Words that change nothing. */
const FILLER = new RegExp(
  anyCase(
    `^either (?=${YEAR}year )|^(?:either|both(?: of)?|successful completion of|completion of|credit in|in) `,
  ) + String.raw`(?=\(*(?:${CODE}|(?:one of|either|both)\b))`,
);

/** Where the bracket that opens at `start` closes. */
function closing(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if ("([".includes(text[i])) depth++;
    if (")]".includes(text[i]) && --depth === 0) return i;
  }
  return text.length;
}

function phraseLength(text: string): number {
  for (let i = 1; i < text.length; i++) {
    if (text[i] === SAME_TERM) return i;
    if ("([".includes(text[i])) {
      if (new RegExp(String.raw`^\((?:or|and) ${CODE}`).test(text.slice(i))) return i;
      i = closing(text, i);
    } else if (/[\s,;]/.test(text[i])) {
      const [all, mark, word, number] = text.slice(i).match(JOIN)!;
      if (mark === ";") return i;
      if (!mark && !word) continue;
      const next = text.slice(i + all.length);
      // "an average in ECON 1401 and ECON 1402", "third- or fourth-year standing",
      // "approval of the Director and a faculty supervisor"
      const before = text.slice(0, i);
      const goesOn = COURSE.test(next)
        ? !mark && new RegExp(` in ${CODE}$`).test(before)
        : /\b(?:first|second|third|[1-3](?:st|nd|rd))(?:-|[- ]year)?$/i.test(before) ||
          (!mark && /^(?:an? )?faculty supervisor/i.test(next));
      if (number || (START.test(next) && !goesOn)) return i;
    }
  }
  return text.length;
}

interface CourseRead {
  nodes: CoursePrereqNode[];
  subject: string;
  length: number;
}

/** "PHIL/LING 2504" and "GEOG 2005/ENST 2005" are one course with several codes. */
function readCourse(text: string, subject: string): CourseRead | undefined {
  const codes: string[] = [];
  let rest = text;
  let last = subject;
  for (;;) {
    const found = rest.match(COURSE)?.[0] ?? (last && rest.match(/^\d{4}(?![-\d]| ?-?level)/)?.[0]);
    if (!found) break;
    const number = found.slice(-4);
    const subjects = found.match(/[A-Z]{3,4}/g) ?? [last];
    codes.push(...subjects.map((s) => `${s} ${number}`));
    last = subjects.at(-1)!;
    rest = rest.slice(found.length);
    const slash = rest.match(/^\s?\/\s?(?=[A-Z]{3,4}[ /\d]|\d{4})/)?.[0];
    if (!slash) break;
    rest = rest.slice(slash.length);
  }
  if (codes.length === 0) return undefined;
  const nodes = codes.map((code): CoursePrereqNode => ({ type: "course", code, text: code }));
  return { nodes, subject: last, length: text.length - rest.length };
}

/** Marks the last course and those it can be replaced by: "A or B", "A (or B)". */
function markSameTerm(tokens: Token[]): void {
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i];
    if (token.type === "node" || token.type === "instead") {
      tokens[i] = { ...token, node: withSameTerm(token.node) };
      if (token.type === "instead") continue;
      const link = tokens[i - 1];
      if (link?.type !== "join" || link.word !== "or" || link.level > 0) return;
    }
  }
}

export function tokenize(
  source: string,
  /** Reads what is in brackets. */
  parse: (text: string) => CoursePrereqNode | undefined,
  group: (type: "and_group" | "or_group", children: CoursePrereqNode[]) => CoursePrereqNode,
): Token[] {
  const tokens: Token[] = [];
  let subject = "";
  let inSameTermList = false;
  let text = source.trim().replace(new RegExp(`^(?:either\\s+)?(?:${NUMBER})\\s*`, "i"), "");
  const skip = (length: number) => {
    text = text.slice(length);
  };
  while (text.trim()) {
    const last = tokens.at(-1);
    const [all, mark, word, number] = text.match(JOIN)!;
    if (last && (mark || word)) {
      skip(all.length);
      if (!text) break;
      const plus = word?.toLowerCase() === "plus";
      const level = number || mark === ";" ? 3 : plus ? 2 : mark ? 1 : 0;
      const join = plus ? "and" : (word?.toLowerCase() as "and" | "or" | undefined);
      // ", or; and": the first one joins nothing.
      if (last.type === "join") tokens.pop();
      if (join === "and" || level > 1) inSameTermList = false;
      tokens.push({ type: "join", word: join, level, numbered: number !== undefined });
      continue;
    }
    skip(text.length - text.trimStart().length);
    if (text.startsWith(SAME_TERM)) {
      markSameTerm(tokens);
      skip(1);
      continue;
    }
    if (text.startsWith(SAME_TERM_LIST)) {
      inSameTermList = true;
      skip(2);
      if (!PICK.test(text)) tokens.push({ type: "pick", courses: 1, text: "" });
      continue;
    }
    if (/^[,;:.)\]]/.test(text)) {
      skip(1);
      continue;
    }
    const before = last?.type === "node" ? last.node : undefined;
    const isOr = /^\(+or\b/i.test(text);
    if (text.startsWith("(") && (!before || START.test(text) || /^\(+(?:or|and)\b/i.test(text))) {
      const end = closing(text, 0);
      const inside = text.slice(1, end).trim();
      const node = parse(inside.replace(/^(?:or|and) /i, ""));
      skip(end + 1);
      if (!node) continue;
      // "CLCV 2902 (HIST 2902)" is one course under two codes.
      const instead = before ? !/^and /i.test(inside) : isOr && tokens.length > 1;
      const choice = node.type === "or_group";
      tokens.push(instead ? { type: "instead", node } : { type: "node", node, choice });
      continue;
    }
    const filler = text.match(FILLER)?.[0];
    if (filler) {
      skip(filler.length);
      continue;
    }
    const pick = text.match(PICK);
    if (pick) {
      const credits = pick[2]?.match(/\d+(?:\.\d+)?/)?.[0];
      tokens.push({
        type: "pick",
        courses: COUNTS[pick[1]?.toLowerCase()] ?? 0,
        ...(credits ? { credits: Number(credits) } : {}),
        text: pick[0].trim(),
      });
      skip(pick[0].length);
      continue;
    }
    const course = readCourse(text, last?.type === "join" ? subject : "");
    if (course) {
      ({ subject } = course);
      // The calendar forgot a comma: "LAWS 2005 LAWS 2201".
      if (before) tokens.push({ type: "join", level: 1, numbered: false });
      const { nodes } = course;
      const node = nodes.length > 1 ? group("or_group", nodes) : nodes[0];
      tokens.push({ type: "node", node: inSameTermList ? withSameTerm(node) : node });
      skip(course.length);
      continue;
    }
    const length = phraseLength(text);
    const phrase = text
      .slice(0, length)
      .replace(/^\((.*)\)$/, "$1")
      .replace(/^by (?=permission|approval)/i, "")
      .replace(`${SAME_TERM_LIST} `, "")
      .trim();
    skip(length);
    const node = readPhrase(phrase);
    // "MATH 1004 for students in Geomatics": a condition on what is before it.
    if (before)
      tokens[tokens.length - 1] = { type: "node", node: group("and_group", [before, node]) };
    else tokens.push({ type: "node", node });
  }
  while (tokens.at(-1)?.type === "join") tokens.pop();
  return tokens;
}
