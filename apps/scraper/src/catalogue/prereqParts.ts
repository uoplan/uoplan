/** The rules of the clause parser that look at one piece of text and no further. */

import { extractCourseCodes } from "../shared/text.ts";
import { enrichNonCourseWithLevels } from "./prereqNonCourse.ts";
import {
  creditDisciplines,
  extractDisciplines,
  parseCreditRequirement,
  splitTopLevel,
} from "./prereqText.ts";
import type { CoursePrereqNode } from "./schema.ts";

const PERMISSION =
  /^(?:the |la |l['’]|written |obtain |obtenir )*(?:permission|approval|approbation|autorisation|consent)\b(?!.* (?:or|ou) )/i;

/** Something else to have or to have done: "and have a CGPA of 4.5", "et deux cours 4U". */
const OTHER_CONDITION =
  /^(?:have|having|avoir|ayant|completion of|la réalisation de|(?:one|two|un|une|deux) )/i;

export function hasTopLevelOr(text: string): boolean {
  return splitTopLevel(text, /\s+(?:or|ou)\s+/i).length > 1;
}

/** Whether the "and" between these two joins conditions, not words of one: "genetics and evolution". */
export function joinsConditions(left: string, right: string): boolean {
  if (left.endsWith(")") || PERMISSION.test(right) || OTHER_CONDITION.test(right)) return true;
  // Four digits are a level or a course, fewer a number of units.
  if (/^\d{1,3}(?:\.\d{1,2})?\s(?!or\b)/.test(right)) return true;
  // "A and B or C" is "(A and B) or C": there the "or" is split first.
  return /^(?:\(|[A-Z]{3,4}\s*\d{4})/.test(right) && !hasTopLevelOr(right);
}

export function parseExplicitCreditPool(inner: string): CoursePrereqNode | undefined {
  const credits = parseCreditRequirement(inner);
  if (credits === undefined) return undefined;
  if (
    !/\b(?:from|among|parmi|parmis|of the following|de la liste suivante|des cours suivants)\b/i.test(
      inner,
    )
  ) {
    return undefined;
  }
  const codes = extractCourseCodes(inner);
  if (codes.length === 0) return undefined;
  const firstCode = inner.search(/\b[A-Z]{3,4}\s*\d{4}\b/);
  const preCode = firstCode >= 0 ? inner.slice(0, firstCode) : inner;
  if (
    !/\b(?:from|among|parmi|parmis|of the following|de la liste suivante|des cours suivants)\b/i.test(
      preCode,
    )
  ) {
    return undefined;
  }
  return {
    type: "non_course",
    text: inner,
    credits,
    children: codes.map((code) => ({ type: "course", code })),
  };
}

/** A `non_course` credit pool with whatever discipline/level limits its text states. */
export function creditNode(
  text: string,
  credits: number | undefined,
  levelText = text,
): CoursePrereqNode {
  const disciplines = credits === undefined ? extractDisciplines(text) : creditDisciplines(text);
  return enrichNonCourseWithLevels(
    {
      type: "non_course",
      text,
      credits,
      ...(disciplines.length > 0 ? { disciplines } : {}),
    },
    levelText,
  );
}
