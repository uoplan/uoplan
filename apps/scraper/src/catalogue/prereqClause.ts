/** Reads a clause such as "(MAT 1341 or MAT 1741) and 24 units" into a tree of conditions. */

import { extractCourseCodes } from "../shared/text.ts";
import {
  classifyNonCourse,
  isGradeIndicator,
  tryMergeSharedCreditDisciplineOr,
} from "./prereqNonCourse.ts";
import {
  creditNode,
  hasTopLevelOr,
  joinsConditions,
  parseExplicitCreditPool,
} from "./prereqParts.ts";
import {
  extractDisciplines,
  hideJoints,
  parseCreditRequirement,
  splitTopLevel,
  stripOuterParensOnce,
} from "./prereqText.ts";
import type { CoursePrereqNode } from "./schema.ts";

function parseIncludingCreditGate(inner: string): CoursePrereqNode | undefined {
  const match = inner.match(
    /^(.+?\b(?:units?|credits?|cr[ée]dits?|unit[ée]s?)\b.*?)\s+(?:including|incluant|y\s+compris|dont)\s+(.+)$/i,
  );
  if (!match) return undefined;
  const gateText = match[1].replace(/,$/, "").trim();
  const includedText = match[2].trim();
  const credits = parseCreditRequirement(gateText);
  if (credits === undefined || !includedText) return undefined;
  const included = parsePrereqClause(includedText);
  if (!included) return undefined;
  return {
    type: "and_group",
    text: inner,
    // "ADM courses at the 4000 level … 33 units": only a level after the units limits them.
    children: [
      creditNode(gateText, credits, gateText.slice(gateText.search(/\d+\s+\D*?(?:units?|cr)/i))),
      included,
    ],
  };
}

function parseLeadingOneOf(inner: string): CoursePrereqNode | undefined {
  const match = inner.match(
    /^(?:one\s+of|at\s+least\s+one\s+of|l['’]un(?:e)?\s+des|au\s+moins\s+un(?:e)?\s+(?:des?|de)|un(?:e)?\s+des?|un(?:e)?\s+de)\s+(.+)$/i,
  );
  if (!match) return undefined;
  const listText = match[1].trim();
  const commaParts = splitTopLevel(listText, /,/);
  const rawParts = commaParts.length > 1 ? commaParts : splitTopLevel(listText, /\s+(?:or|ou)\s+/i);
  if (rawParts.length < 2) return undefined;

  const children: CoursePrereqNode[] = [];
  for (const rawPart of rawParts) {
    const node = parsePrereqClause(rawPart.trim().replace(/^(?:or|ou)\s+/i, ""));
    if (!node) continue;
    if (node.type === "or_group") children.push(...(node.children ?? []));
    else children.push(node);
  }
  if (children.length === 0) return undefined;
  if (children.length === 1) return children[0];
  return { type: "or_group", text: inner, children };
}

/** "X and one of A, B or C[, or permission …]": everything before is required too. */
function parseAndOneOf(inner: string): CoursePrereqNode | undefined {
  const match = inner.match(/^(.+?)[,;]?\s+and\s+(?:one|1)\s+of:?\s+(.+)$/i);
  if (!match) return undefined;
  const [, head, rest] = match;

  const permission = rest.match(/^(.+?)[,;]?\s+(or|and)\s+((?:the\s+)?permission\b.*)$/i);
  let list = (permission ? permission[1] : rest)
    .replace(/\s*\([^()]*grade[^()]*\)/i, "")
    .replace(/[,;.]$/, "");
  list = stripOuterParensOnce(list) ?? list;
  // Only a plain list of courses is safe to read this way.
  if (!/^(?:(?:or\s+)?[A-Z]{3,4} \d{4}(?:\s*[,/]\s*|\s+or\s+|$))+$/.test(list)) return undefined;

  const codes = extractCourseCodes(list);
  const choice: CoursePrereqNode =
    codes.length === 1
      ? { type: "course", code: codes[0] }
      : {
          type: "or_group",
          text: list,
          children: codes.map((code) => ({ type: "course", code })),
        };
  const headParts = hasTopLevelOr(head) ? [head] : splitTopLevel(head, /,/);
  const required = parsePrereqPartsAsGroup(headParts, "and_group", head);
  if (!required) return undefined;

  const all: CoursePrereqNode = { type: "and_group", text: inner, children: [required, choice] };
  const escape = permission && parsePrereqClause(permission[3]);
  if (!escape) return all;
  const type = permission[2].toLowerCase() === "or" ? "or_group" : "and_group";
  return { type, text: inner, children: [all, escape] };
}

/** "ADM 1100 or ADM 1300, ADM 1101 or ADM 1301, ECO 1102": every comma item is required. */
function parseListOfAlternatives(inner: string): CoursePrereqNode | undefined {
  const item = /^(?:(?:and|et)\s+)?[A-Z]{3,4} \d{4,5}(?:\s+(?:or|ou)\s+[A-Z]{3,4} \d{4,5})*$/;
  const parts = splitTopLevel(inner, /,/);
  if (!parts.every((part) => item.test(part))) return undefined;
  // "A, B or C" alone stays ambiguous: the "or" must sit before the last item.
  if (!parts.slice(0, -1).some(hasTopLevelOr)) return undefined;
  return parsePrereqPartsAsGroup(parts, "and_group", inner);
}

/** "3 units in (FEM) and 51 university units": two separate credit rules. */
function parseTwoCreditRules(inner: string): CoursePrereqNode | undefined {
  if (hasTopLevelOr(inner)) return undefined;
  const parts = splitTopLevel(
    inner,
    /\s+(?:and|et)\s+(?=\d{1,3}(?:\.\d+)?\s+(?:(?:university|course)\s+)*(?:units?|cr[ée]dits?|unit[ée]s?)\b)/i,
  );
  if (parts.length < 2 || parts.some((p) => parseCreditRequirement(p) === undefined)) {
    return undefined;
  }
  return parsePrereqPartsAsGroup(parts, "and_group", inner);
}

/** "((X) or Y) and 12 units in …": only an "and" between two conditions counts. */
function parseConjunction(inner: string): CoursePrereqNode | undefined {
  const word = /\set\s/i.test(inner) ? "et" : "and";
  const parts: string[] = [];
  for (const part of splitTopLevel(inner, /\s+(?:and|et)\s+/i)) {
    const last = parts.at(-1);
    if (last === undefined || joinsConditions(last, part)) parts.push(part);
    // "A and B or C": the "or" comes first.
    else if (/\d{4}$/.test(last) && hasTopLevelOr(part)) return undefined;
    else parts[parts.length - 1] = `${last} ${hideJoints(word)} ${part}`;
  }
  return parts.length > 1 ? parsePrereqPartsAsGroup(parts, "and_group", inner) : undefined;
}

/** "a course in physiology or biochemistry": the second half says nothing by itself. */
function continues(before: string, part: string): boolean {
  if ([before, part].some((p) => extractCourseCodes(p).length > 0)) return false;
  if (parseCreditRequirement(part) !== undefined || extractDisciplines(part).length > 0)
    return false;
  if (/^(?:in|at|of|en|de|du|des|dans)\s|^d['’]/i.test(part)) return true;
  return parseCreditRequirement(before) === undefined && classifyNonCourse(part) === undefined;
}

/** The alternatives of an "or", without cutting a phrase in two at an "or" of its own. */
function splitAlternatives(text: string): string[] {
  const word = /\sou\s/i.test(text) ? "ou" : "or";
  const parts: string[] = [];
  for (const piece of splitTopLevel(text, /\s+(?:or|ou)\s+/i)) {
    const part = piece.replace(/^,+\s*/, "").replace(/\s*,+$/, "");
    const last = parts.at(-1);
    if (last && continues(last, part))
      parts[parts.length - 1] = `${last} ${hideJoints(word)} ${part}`;
    else if (part) parts.push(part);
  }
  return parts;
}

function parsePrereqPartsAsGroup(
  parts: string[],
  type: "and_group" | "or_group",
  text: string,
): CoursePrereqNode | undefined {
  const children: CoursePrereqNode[] = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const node = parsePrereqClause(trimmed);
    if (node) children.push(node);
  }
  if (children.length === 0) return undefined;
  if (children.length === 1) return children[0];
  return { type, text, children };
}

/** "ECO 1502, ECO 1504, (ADM 1740 ou ADM 2740)": every comma asks for one more. */
function parseCommaList(inner: string): CoursePrereqNode | undefined {
  const parts = splitTopLevel(inner, /,/);
  const isList =
    inner.includes("(") ||
    // "CHM 4120, CHM 4125, equivalent. or A basic knowledge …"
    /,\s*equivalent\.?\s+or\s+/i.test(inner) ||
    // "ORA 5529, 33 crédits … ou 36 crédits …" has its choice after the comma.
    /, \d+ crédits .* ou \d+ crédits /.test(inner);
  if (parts.length < 2 || !isList) return undefined;
  // "(A, B), or an equivalent"
  const instead = parts.at(-1)!.match(/^(?:or|ou)\s+(.+)$/i)?.[1];
  const before = instead && parsePrereqPartsAsGroup(parts.slice(0, -1), "and_group", inner);
  const other = instead && parsePrereqClause(instead);
  if (before && other) return { type: "or_group", text: inner, children: [before, other] };
  return parsePrereqPartsAsGroup(parts, "and_group", inner);
}

/** "X or Y for students enrolled in A (P1) or B (P2) programs or Z for all other students" */
function parseByEnrolment(inner: string): CoursePrereqNode | undefined {
  const [, forSome, programsText, forOthers] =
    inner.match(
      /^(.*?) (?:for students enrolled in|pour les étudiants inscrits au programme de) (.*) (?:or|ou) (.*?) (?:for all other students|pour tous les autres étudiants)$/i,
    ) ?? [];
  const some = forSome && parsePrereqClause(forSome);
  const others = forOthers && parsePrereqClause(forOthers);
  if (!some || !others) return undefined;
  const programs = extractDisciplines(programsText);
  return { type: "or_group", text: inner, children: [{ ...some, programs }, others] };
}

function parseAlternatives(inner: string): CoursePrereqNode | undefined {
  if (!hasTopLevelOr(inner)) return undefined;
  const orParts = splitAlternatives(inner);
  const merged = tryMergeSharedCreditDisciplineOr(orParts, inner);
  if (merged) return merged;

  const children: CoursePrereqNode[] = [];
  for (const partTrim of orParts) {
    // "(A or B) for X students", or a part with its own nested grouping: recurse.
    const qualified = partTrim.match(/^(\(.*\))\s+(?:for|pour)\s/)?.[1];
    const nested =
      orParts.length > 1 && partTrim.includes("(") && extractCourseCodes(partTrim).length > 1;
    const group = qualified ?? stripOuterParensOnce(partTrim) ?? (nested ? partTrim : undefined);
    if (group) {
      const node = parsePrereqClause(group);
      if (node?.type === "or_group") children.push(...(node.children ?? []));
      else if (node) children.push(node);
      continue;
    }
    const codes = extractCourseCodes(partTrim);
    const credits = parseCreditRequirement(partTrim);
    const last = children.at(-1);
    const subjects = extractDisciplines(partTrim);
    if (codes.length === 0 && credits === undefined && subjects.length > 0 && last?.credits) {
      // "6 units in (EAS) or in Indigenous Languages (ILA)"
      last.disciplines = [...(last.disciplines ?? []), ...subjects];
      last.text += /\sou\s/.test(inner) ? ` ou ${partTrim}` : ` or ${partTrim}`;
    } else if (codes.length === 0) {
      children.push(creditNode(partTrim, credits));
    } else if (codes.length === 1 && credits === undefined) {
      children.push({ type: "course", code: codes[0], text: partTrim });
    } else {
      const childNodes: CoursePrereqNode[] = codes.map((code) => ({ type: "course", code }));
      if (credits !== undefined) childNodes.push(creditNode(partTrim, credits));
      children.push({ type: "and_group", text: partTrim, children: childNodes });
    }
  }
  if (children.length === 0) return undefined;
  if (children.length === 1) return children[0];
  return {
    type: "or_group",
    text: inner,
    children,
  };
}

export function parsePrereqClause(clause: string): CoursePrereqNode | undefined {
  let inner = clause.replaceAll(/\s+/g, " ").trim();
  if (!inner) return undefined;
  inner = inner.replace(/^(?:and|et)\s+/i, "").trim();
  if (!inner) return undefined;

  // Skip standalone grade indicators like (M), (B+), (A-)
  if (isGradeIndicator(inner)) return undefined;

  const includingCreditGate = parseIncludingCreditGate(inner);
  if (includingCreditGate) return includingCreditGate;

  const explicitCreditPool = parseExplicitCreditPool(inner);
  if (explicitCreditPool) return explicitCreditPool;

  const leadingOneOf = parseLeadingOneOf(inner);
  if (leadingOneOf) return leadingOneOf;

  const combined =
    parseAndOneOf(inner) ?? parseListOfAlternatives(inner) ?? parseTwoCreditRules(inner);
  if (combined) return combined;

  const list = parseCommaList(inner) ?? parseConjunction(inner);
  if (list) return list;

  // Strip redundant outer parentheses (e.g. `((MAT 2371, STA 2100) or STA 2391)` → inner OR at depth 0).
  const peeled = stripOuterParensOnce(inner);
  if (peeled) return parsePrereqClause(peeled);

  const choice = parseByEnrolment(inner) ?? parseAlternatives(inner);
  if (choice) return choice;

  const codes = extractCourseCodes(inner);
  const credits = parseCreditRequirement(inner);
  if (codes.length === 0) return creditNode(inner, credits);
  if (codes.length === 1 && credits === undefined) {
    // "SEG 4910, taken the previous semester": something besides the course.
    const parts = splitTopLevel(inner, /,/);
    const at = parts.findIndex((part) => /^[A-Z]{3,4} ?\d{4,5}$/.test(part));
    if (at !== -1 && parts.length > 1) {
      const text = parts.toSpliced(at, 1).join(", ");
      const besides = creditNode(text, parseCreditRequirement(text));
      return {
        type: "and_group",
        text: inner,
        children: [{ type: "course", code: codes[0] }, besides],
      };
    }
    return {
      type: "course",
      code: codes[0],
      text: inner,
    };
  }

  const children: CoursePrereqNode[] = codes.map((code) => ({ type: "course", code }));
  if (credits !== undefined) {
    children.push(creditNode(inner, credits));
  }
  if (children.length === 1) return children[0];
  return {
    type: "and_group",
    text: inner,
    children,
  };
}
