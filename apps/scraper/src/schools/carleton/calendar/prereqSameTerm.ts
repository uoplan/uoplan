/**
 * Finds which courses of a Carleton prerequisite may also be taken in the same term. The calendar
 * says so in many ways, which are replaced by a sign beside the courses.
 */

import type { CoursePrereqNode } from "../../../catalogue/schema.ts";

/** Behind a course, and any it can be replaced by: "MATH 1004 or MATH 1052~". */
export const SAME_TERM = "~";
/** Before a list of courses, all of which it is about: "§ SYSC 4907 or ELEC 4907". */
export const SAME_TERM_LIST = "§";

const CODE = String.raw`[A-Z]{3,4}\s?\d{4}`;

const FORBIDDEN = /[^.;]*\bmay not be taken concurrently\b[^.;]*/gi;
/** Sentences and brackets that name the courses. */
const NAMED = [
  new RegExp(
    String.raw`(?:(?<=\. )|\()${CODE}(?:(?:,| or| and)+ ${CODE})* (?:may|can) be taken concurrently\b[^.()]*[.)]*`,
    "g",
  ),
  /(?:^|(?<=\.\s?))\(?(?:This course )?may be taken concurrently with [^.()]*[.)]*/gi,
];
const BEHIND = [
  /,? must have been taken,? or be taken concurrently/gi,
  /,?\s*which may be taken concurrently(?: with [^.;,]*?)?(?= or may be waived by )/gi,
  /\s*\([^()]*\b(?:may|can|must) be taken (?:concurrently|previously)[^();]*\)?/gi,
  /,?\s*(?:which|either of which)?\s*(?:may|can) be taken concurrently with \S+ \d{4}(?:\/\S+ \d{4})?/gi,
  /,?\s*(?:which )?(?:may|can) be taken concurrently/gi,
  /\s*\((?:or |taken )?(?:concurrent(?:ly)?|co-?req(?:uisite)?|allowed concurrently|concurrent [^()]*)\s*\)/gi,
  /,?\s*(?:either )?(?:previously|prior) or concurrently/gi,
];
const BEFORE: [RegExp, string][] = [
  [/(?:prior )?completion(?: of)?,? or concurrent (?:registration|enrol+ment) in,?/gi, ""],
  [/,?\s+and concurrent (?:registration|enrol+ment) in (?=[A-Z]{3,4} ?\d{4})/gi, ", and "],
  [/\bconcurrent (?:registration|enrol+ment) in (?=[A-Z]{3,4} ?\d{4})/gi, ""],
];

/** Who needs permission for it cannot count on it. */
const isAllowed = (remark: string) =>
  /concurrent|co-?req/i.test(remark) && !/permission/i.test(remark);

/** `named`: courses that a sentence apart allows, wherever the condition asks for them. */
export function readSameTerm(source: string): { text: string; named: Set<string> } {
  const named = new Set<string>();
  let text = source.replaceAll(FORBIDDEN, "");
  for (const pattern of NAMED) {
    text = text.replaceAll(pattern, (remark) => {
      const codes = isAllowed(remark) ? (remark.match(new RegExp(CODE, "g")) ?? []) : [];
      for (const code of codes) named.add(code.replace(/\s?(?=\d)/, " "));
      return "";
    });
  }
  for (const pattern of BEHIND)
    text = text.replaceAll(pattern, (remark) => (isAllowed(remark) ? SAME_TERM : ""));
  text = text.replaceAll(/ or may be waived by ([^.;,]*)/gi, " (or $1)");
  for (const [pattern, by] of BEFORE) text = text.replaceAll(pattern, `${by}${SAME_TERM_LIST} `);
  return { text, named };
}

/** Marks the courses in a condition: all of them, or those in `codes`. */
export function withSameTerm(node: CoursePrereqNode, codes?: Set<string>): CoursePrereqNode {
  if (node.type === "course")
    return !codes || codes.has(node.code!) ? { ...node, sameTerm: true } : node;
  if (!node.children) return node;
  return { ...node, children: node.children.map((child) => withSameTerm(child, codes)) };
}
