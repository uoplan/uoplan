/**
 * Turns Carleton's prerequisite sentences into a tree. What is not understood stays in it as
 * text, so that a student always sees the whole condition.
 */

import type { CoursePrereqNode } from "../../../catalogue/schema.ts";
import { cleanText, sentences, withoutGrades } from "./prereqClean.ts";
import { group, readClause } from "./prereqGrammar.ts";
import { readPhrase } from "./prereqPhrase.ts";
import { readSameTerm, withSameTerm } from "./prereqSameTerm.ts";

/** Advice and remarks: nobody is kept out of a course by them. */
const ADVICE =
  /\brecom+ended\b|\bhours a week$|\bstrongly encouraged\b|^(?:Note\b|This course is (?:an?|suitable) |Certain projects|A supplementary|Four-month|Instructions|Permission will|Not repeatable)|\bmay not be repeated\b|\brequired to repeat\b|\bfree elective\b|\bnormally may not offer\b|\bto repeat a particular\b|\bis not the equivalent of\b/i;
/** Sentences that say something about students or the course, rather than list conditions. */
const REMARK =
  /^(?:this course|these courses|students?|applicants|not open|no credit|all \w+ requirements|for .* only$|vary)\b|^[\w. ]+ students (?:require|should)\b|\bmay also be used\b/i;

/** Another way in, for those who miss something in the sentences before. */
const OTHERWISE = /^or\b|\bmay also be used\b|^students who (?:lack|do not meet)\b/i;

export function parseCarletonPrereqs(text: string): CoursePrereqNode | undefined {
  const { text: body, named } = readSameTerm(cleanText(text));
  if (/^none\.?$/i.test(body)) return undefined;

  let conditions: CoursePrereqNode | undefined;
  const advice: CoursePrereqNode[] = [];
  const and = (node: CoursePrereqNode | undefined) => {
    if (node) conditions = conditions ? group("and_group", [conditions, node]) : node;
  };
  const or = (node: CoursePrereqNode | undefined) => {
    if (node) conditions = conditions ? group("or_group", [conditions, node]) : node;
  };

  for (const sentence of sentences(body)) {
    if (ADVICE.test(sentence)) {
      advice.push({ type: "non_course", text: sentence, kind: "recommended" });
      continue;
    }
    const isOther = OTHERWISE.test(sentence);
    if (REMARK.test(sentence)) {
      (isOther ? or : and)(readPhrase(sentence));
      continue;
    }
    // "For students in Engineering: SYSC 2100. For students in Computer Science: COMP 2401."
    const who = sentence.match(/^(For students in [^:]*?)(?:: |, (?=\(?[A-Z]{4} \d))/i);
    const clause = withoutGrades(sentence.slice(who?.[0].length ?? 0).replace(/^or\s+/i, ""));
    const { node, permission } = readClause(clause);
    if (who) {
      const parts = [readPhrase(who[1]), ...(node ? [node] : [])];
      or(group("and_group", parts));
      or(permission);
    } else if (/^restricted to\b/i.test(sentence) && node && permission) {
      // The permission lifts the restriction, not the sentences before.
      and(group("or_group", [node, permission]));
    } else {
      (isOther ? or : and)(node);
      or(permission);
    }
  }
  if (conditions && named.size > 0) conditions = withSameTerm(conditions, named);
  if (advice.length === 0) return conditions;
  return group("and_group", [...(conditions ? [conditions] : []), ...advice]);
}
