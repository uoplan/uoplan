/**
 * Puts the parts of one sentence together. English has no brackets, so these are the habits of
 * the Carleton calendar: a semicolon separates more than ", and", which separates more than
 * "and"; a comma alone means what the next ", and" or ", or" means; and "or permission" at the
 * end is another way around everything before it.
 */

import type { CoursePrereqNode } from "../../../catalogue/schema.ts";
import { tokenize } from "./prereqTokens.ts";
import type { Level, Token } from "./prereqTokens.ts";

type Join = Extract<Token, { type: "join" }>;
type Word = "and" | "or";
type GroupType = "and_group" | "or_group";

export function group(type: GroupType, parts: CoursePrereqNode[]): CoursePrereqNode {
  const flat = parts.flatMap((part) => (part.type === type ? part.children! : [part]));
  const children = flat.filter((a, i) => flat.findIndex((b) => b.text === a.text) === i);
  if (children.length === 1) return children[0];
  const word = type === "and_group" ? " and " : " or ";
  const text = children.map((c) => (c.children && !("credits" in c) ? `(${c.text})` : c.text));
  return { type, text: text.join(word), children };
}

const join = (word: Word, parts: CoursePrereqNode[]) =>
  group(word === "and" ? "and_group" : "or_group", parts);

const isJoin = (token: Token | undefined, word?: Word, level?: Level): token is Join =>
  token?.type === "join" &&
  (word === undefined || token.word === word) &&
  (level === undefined || token.level === level);

/** A comma without "and" or "or". */
const isBare = (token: Token | undefined) => isJoin(token, undefined, 1) && !token.word;

const nodeOf = (token: Token | undefined) => (token?.type === "node" ? token.node : undefined);

/** Courses only, however grouped. */
const isCourses = (node: CoursePrereqNode | undefined): boolean =>
  node !== undefined &&
  (node.type === "course" || (node.type !== "non_course" && node.children!.every(isCourses)));
const mentionsCourse = (node: CoursePrereqNode | undefined): boolean =>
  node?.type === "course" ||
  (node?.type !== "non_course" && !!node?.children?.some(mentionsCourse));

const subjectOf = (node: CoursePrereqNode | undefined) => node?.code?.split(" ")[0];

function split(tokens: Token[], level: Level, word?: Word) {
  const parts: Token[][] = [[]];
  const joins: Join[] = [];
  for (const token of tokens) {
    if (isJoin(token, word, level)) {
      joins.push(token);
      parts.push([]);
    } else parts.at(-1)!.push(token);
  }
  return { parts, joins };
}

// --- Lists after "one of" ----------------------------------------------------

/** How many tokens after `start` belong to "one of A, B or C". */
function listEnd(tokens: Token[], start: number, takesAnd: boolean): number {
  let end = start + 1;
  let sawOr = false;
  for (;;) {
    const [link, next, after] = tokens.slice(end, end + 3);
    if (!isJoin(link) || link.level > 1) return end;
    const node = nodeOf(next);
    if (!mentionsCourse(node) && !(link.word === "or" && node?.kind === "equivalent")) return end;
    if (link.word === "or") sawOr = true;
    else if (!link.word && sawOr) {
      if (!goesOn(tokens, end)) return end;
      sawOr = false;
    } else if (link.word === "and" && !takesAnd) {
      const subject = subjectOf(nodeOf(tokens[end - 1]));
      // "…, or PAPM 2001 and PAPM 2002": the last choice is two courses.
      if (sawOr) return link.level === 0 && subject && subject === subjectOf(node) ? end + 2 : end;
      return isJoin(after, "or") ? end : end + 2;
    }
    end += 2;
  }
}

/** "one of A or B, C, D or E" is one list: more commas and another "or" follow. */
function goesOn(tokens: Token[], start: number): boolean {
  let end = start;
  while (isBare(tokens[end]) && nodeOf(tokens[end + 1])?.type === "course") end += 2;
  return end - start > 2 && isJoin(tokens[end], "or") && nodeOf(tokens[end + 1])?.type === "course";
}

function readPicks(tokens: Token[]): Token[] {
  const result: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const pick = tokens[i];
    if (pick.type !== "pick") {
      result.push(pick);
      continue;
    }
    const end = listEnd(tokens, i + 1, pick.credits !== undefined);
    const list = tokens.slice(i + 1, end);
    const choices: CoursePrereqNode[] = [];
    // "one of (A, B, C)"
    if (list.length === 1) choices.push(...(nodeOf(list[0])?.children ?? []));
    for (const [k, token] of list.entries()) {
      if (token.type === "join" || (choices.length > 1 && list.length === 1)) continue;
      const node = nodeOf(token) ?? (token.type === "instead" ? token.node : undefined);
      if (!node) continue;
      const isPair = isJoin(list[k - 1], "and", 0) && list.some((t) => isJoin(t, "or"));
      if (isPair) choices.push(join("and", [choices.pop()!, node]));
      else choices.push(node);
    }
    i = end - 1;
    if (pick.credits === undefined && pick.courses === 1) {
      result.push({ type: "node", node: join("or", choices), choice: true });
      continue;
    }
    // "1.0 credit from A and B, or C and D": each pair is enough, one course of each is not.
    const isWhole = ({ type, children = [] }: CoursePrereqNode) =>
      type === "and_group" && children.length / 2 === pick.credits;
    if (choices.length > 1 && choices.every(isWhole)) {
      result.push({ type: "node", node: join("or", choices), choice: true });
      continue;
    }
    const courses = coursesIn(join("or", choices));
    const text = `${pick.text} ${courses.map((c) => c.code).join(", ")}`;
    const credits = pick.credits ?? pick.courses / 2;
    result.push({ type: "node", node: { type: "non_course", text, credits, children: courses } });
  }
  return result;
}

const coursesIn = (node: CoursePrereqNode): CoursePrereqNode[] =>
  node.type === "course" ? [node] : (node.children ?? []).flatMap(coursesIn);

// --- "(or …)" ----------------------------------------------------------------

const isNext = (a: CoursePrereqNode | undefined, b: CoursePrereqNode | undefined) =>
  subjectOf(a) !== undefined &&
  subjectOf(a) === subjectOf(b) &&
  Number(b!.code!.slice(-4)) - Number(a!.code!.slice(-4)) === 1;

/** Joins "(or X)" and "or equivalent" to what they replace. */
function readInsteads(tokens: Token[]): Token[] {
  const result: Token[] = [];
  for (const [i, token] of tokens.entries()) {
    const before = result.at(-1);
    const isEquivalent = nodeOf(token)?.kind === "equivalent" && isJoin(before, "or");
    if (token.type !== "instead" && !(isEquivalent && before.level < 2 && i > 1)) {
      result.push(token);
      continue;
    }
    const other = token.type === "instead" ? token.node : nodeOf(token)!;
    const comma = isJoin(before) && before.level === 1;
    if (isJoin(before)) result.pop();
    const last = result.pop();
    const old = nodeOf(last);
    if (!old) continue;
    const chain = [old];
    const previous = () => (isJoin(result.at(-1), "and", 0) ? nodeOf(result.at(-2)) : undefined);
    // "ECON 1001 and ECON 1002 (or ECON 1000)": one course instead of a course in two halves.
    const replacesAll =
      comma ||
      other.type === "and_group" ||
      /\bpair\b/.test(other.text ?? "") ||
      (other.type === "course" && isNext(previous(), old));
    while (replacesAll && previous()) {
      chain.unshift(previous()!);
      result.splice(-2);
    }
    const choice = last?.type === "node" && last.choice;
    result.push({ type: "node", node: join("or", [join("and", chain), other]), choice });
  }
  return result;
}

// --- Commas ------------------------------------------------------------------

/** "A or B and third-year standing" asks for the standing in both cases: as if ", and". */
function loosen(tokens: Token[]): Token[] {
  return tokens.map((token, i) => {
    if (!isJoin(token, undefined, 0)) return token;
    const loose: Token = { ...token, level: 1 };
    const [left, right] = [nodeOf(tokens[i - 1]), nodeOf(tokens[i + 1])];
    const isFirst = (from: number) => !tokens.slice(0, from).some((t) => isJoin(t, "or", 0));
    if (token.word === "or") {
      // "A, B or C and D": two pairs.
      const pairs =
        isBare(tokens[i - 2]) && !isJoin(tokens[i - 4], "or") && isJoin(tokens[i + 2], "and", 0);
      return pairs && [left, right, nodeOf(tokens[i + 3])].every(isCourses) ? loose : token;
    }
    if (areTwoChoices(tokens, i)) return loose;
    // "LAWS 2908, CRCJ 3001, or CRCJ 3002 and LAWS 2301": the list ends before the "and".
    const list = [5, 3, 1, -1].map((back) => nodeOf(tokens[i - back]));
    const isList = isBare(tokens[i - 4]) && !isJoin(tokens[i - 6]) && isJoin(tokens[i - 2], "or");
    if (isList && list.every((n) => n?.type === "course")) {
      const [, before, last, next] = list.map(subjectOf);
      if (before === last && last !== next) return loose;
    }
    // "A or B, C or D and E": three conditions.
    const third =
      [2, 6].every((back) => isJoin(tokens[i - back], "or", 0)) && isBare(tokens[i - 4]);
    if (third && isCourses(right)) return loose;
    let inItem = true;
    let choice: "here" | "earlier" | undefined;
    let ofPhrases = false;
    for (let k = i - 1; k > 0 && !choice; k -= 2) {
      const link = tokens[k - 1];
      if (!isJoin(link) || (link.level > 0 && link.word === "and")) break;
      if (link.level > 0) inItem = false;
      if (link.word !== "or") continue;
      if (!mentionsCourse(nodeOf(tokens[k])) || !mentionsCourse(nodeOf(tokens[k - 2]))) {
        ofPhrases = inItem;
        break;
      }
      choice = inItem ? "here" : "earlier";
    }
    const next = tokens[i + 1];
    if (next.type === "node" && next.choice && (choice === "here" || ofPhrases)) return loose;
    if (right?.type === "non_course" && choice) {
      const isStanding = right.credits !== undefined || /standing/i.test(right.text ?? "");
      if (choice === "here" || isStanding) return loose;
    }
    // "third-year standing and A or B".
    const isChoice =
      isJoin(tokens[i + 2], "or", 0) && isCourses(right) && isCourses(nodeOf(tokens[i + 3]));
    const beginsList = isBare(tokens[i + 2]) && left?.kind === "standing";
    return left?.type === "non_course" && (isChoice || beginsList) && isFirst(i) ? loose : token;
  });
}

/**
 * "GEOG 2006 or STAT 2507 and GEOG 2013 or GEOG 2014": two choices. But "LAWS 2005 or LAWS 2501
 * and LAWS 2502 or LAWS 3005" has a course in two halves.
 */
function areTwoChoices(tokens: Token[], at: number): boolean {
  const isChoice = (step: 1 | -1) => {
    let end = at + step;
    while (isJoin(tokens[end + step], "or", 0)) end += 2 * step;
    const nodes = tokens
      .slice(Math.min(at, end), Math.max(at, end) + 1)
      .flatMap((t) => nodeOf(t) ?? []);
    return nodes.length > 1 && nodes.every(isCourses) && !isJoin(tokens[end + step], undefined, 0);
  };
  const areHalves = isNext(nodeOf(tokens[at - 1]), nodeOf(tokens[at + 1]));
  return !areHalves && isChoice(-1) && isChoice(1);
}

const has = (tokens: Token[], word: Word) => tokens.some((t) => isJoin(t, word));
const isSingle = (tokens: Token[]) => tokens.length === 1 && nodeOf(tokens[0])?.type === "course";

/** "A, B or permission": are A and B two ways, or are both needed? Two ways if they are alike. */
function areAlike(items: Token[][]): boolean {
  const last = items.map((item) => nodeOf(item.at(-1)));
  if (items.every(isSingle)) return new Set(last.map(subjectOf)).size === 1;
  return last.every((node) => node?.kind === "standing" && /standing|enrol/i.test(node.text!));
}

function readTight(tokens: Token[]): CoursePrereqNode {
  const choices = split(tokens, 0, "or").parts.map((choice) =>
    join(
      "and",
      split(choice, 0, "and").parts.flatMap((part) => nodeOf(part[0]) ?? []),
    ),
  );
  return join("or", choices);
}

/** "A, B or C" is a choice; "PHYS 1001, MATH 1004 or MATH 1007" is not. */
function endsInOneSubject(items: Token[][]): boolean {
  const last = items.at(-1)!;
  const nodes = items.flat().flatMap((token) => nodeOf(token) ?? []);
  return has(last, "or") && !has(last, "and") && new Set(nodes.map(subjectOf)).size === 1;
}

/** "…, and A, B, or C": where the choice that begins at `start` ends. */
function choiceEnd(parts: Token[][], joins: Join[], start: number): number {
  let end = start;
  while (end < joins.length && !joins[end].word) end++;
  if (end === start) return start;
  if (joins[end]?.word === "or" && parts.slice(start, end + 2).every(isSingle)) return end + 1;
  const isShort =
    parts.slice(start, end).every(isSingle) && endsInOneSubject(parts.slice(start, end + 1));
  return isShort ? end : start;
}

/** `endsInOr`: what follows is ", or permission" or "or equivalent". */
function readCommas(source: Token[], endsInOr: boolean): CoursePrereqNode {
  const { parts, joins } = split(loosen(source), 1);
  let result = readTight(parts[0]);
  let start = 0;
  while (start < joins.length) {
    // A run of commas alone, up to the next ", and" or ", or".
    let end = start;
    while (end < joins.length && !joins[end].word) end++;
    const word = joins[end]?.word;
    if (end === start) {
      const listEnd = word === "and" ? choiceEnd(parts, joins, start + 1) : start + 1;
      const list = parts.slice(start + 1, listEnd + 1).map(readTight);
      result = join(word!, [result, join("or", list)]);
      start = listEnd;
      continue;
    }
    const run = parts.slice(start, end + 1);
    const next = parts[end + 1];
    // "third-year standing, A, or B": nobody may choose the standing instead.
    const [first] = run[0];
    const choices = [...run.slice(1), next ?? []].flat();
    const areCourses = choices.every((t) => isJoin(t) || isCourses(nodeOf(t)));
    if (word === "or" && nodeOf(first)?.kind === "standing" && areCourses) {
      joins[start] = { ...joins[start], word: "and" };
      continue;
    }
    const last = run.at(-1)!;
    const nextIsPair =
      next && has(next, "and") && next.every((t) => isJoin(t) || isCourses(nodeOf(t)));
    let meaning: Word = word ?? "and";
    if (has(last, "and") && !has(last, "or")) meaning = "and";
    else if (word === "or" && nextIsPair && run.every(isSingle)) meaning = "and";
    else if (!word && endsInOr && areAlike(run)) meaning = "or";
    else if (!word && run.slice(0, -1).every(isSingle) && endsInOneSubject(run)) meaning = "or";
    const rest = run.slice(1).map(readTight);
    result = join(meaning, [result, ...rest]);
    start = end;
  }
  return result;
}

// --- The whole ---------------------------------------------------------------

function readSemicolons(tokens: Token[], endsInOr: boolean): CoursePrereqNode {
  const { parts, joins } = split(tokens, 3);
  const nodes = parts.map((part) => {
    const plus = split(part, 2).parts.map((p) => readCommas(p, endsInOr && parts.length === 1));
    return join("and", plus);
  });
  const numbered = joins.some((j) => j.numbered && j.word !== "or");
  const words = joins.map(
    (j, i) =>
      j.word ?? (j.numbered ? joins.slice(i).find((k) => k.word)?.word : undefined) ?? "and",
  );
  const results = [nodes[0]];
  const between: Word[] = [];
  for (const [i, { numbered: isItem }] of joins.entries()) {
    const node = nodes[i + 1];
    const isPermission = node.kind === "permission";
    const hasPermission = isPermission || node.children?.some((c) => c.kind === "permission");
    // "i) A; and ii) B; or C": C is another way to meet ii).
    if (numbered && !isItem && words[i] === "or" && !hasPermission) {
      results.push(join("or", [results.pop()!, node]));
    } else {
      between.push(words[i]);
      results.push(node);
    }
  }
  return results.slice(1).reduce((all, node, i) => join(between[i], [all, node]), results[0]);
}

interface Clause {
  node?: CoursePrereqNode;
  /** What stands behind "or permission of…" at the end. */
  permission?: CoursePrereqNode;
}

export function readClause(text: string): Clause {
  let tokens = tokenize(text, parseClause, group);
  const [link, last] = [tokens.at(-2), nodeOf(tokens.at(-1))];
  const permission = isJoin(link, "or") && last?.kind === "permission" ? last : undefined;
  if (permission) tokens = tokens.slice(0, -2);
  const endsInEquivalent =
    isJoin(tokens.at(-2), "or", 0) && nodeOf(tokens.at(-1))?.kind === "equivalent";
  const isPlainList = (list: Token[]) =>
    list.every((t) => isBare(t) || nodeOf(t)?.type === "course");
  const equivalent = endsInEquivalent && isPlainList(tokens.slice(0, -2));
  const equal = equivalent && tokens.length > 3 ? nodeOf(tokens.at(-1)) : undefined;
  if (equal) tokens = tokens.slice(0, -2);
  tokens = readInsteads(readPicks(tokens));
  if (tokens.length === 0) return { permission };
  const endsInOr = equal !== undefined || (permission !== undefined && (link as Join).level < 2);
  const node = readSemicolons(tokens, endsInOr);
  return { node: equal ? join("or", [node, equal]) : node, permission };
}

function parseClause(text: string): CoursePrereqNode | undefined {
  const { node, permission } = readClause(text);
  return node && permission ? join("or", [node, permission]) : (node ?? permission);
}
